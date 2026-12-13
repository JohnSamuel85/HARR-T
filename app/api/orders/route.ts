import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchDrivingRoute, calculateDeliveryQuote } from "@/lib/delivery";

interface IncomingCartItem {
  product_id: string;
  weight_grams: number;
  cut_style: string;
  quantity: number;
}

const MAX_ACTIVE_ORDERS_PER_USER = 2;
const ORDER_COOLDOWN_SECONDS = 30;
const MAX_ITEMS_PER_ORDER = 30;
const MAX_QTY_PER_ITEM = 20;

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Please log in to place your order." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const {
      customer_name,
      customer_phone,
      flat_address,
      landmark,
      gps_lat,
      gps_lng,
      distance_km,
      delivery_slot,
      cooking_notes,
      referral_code,
      items,
    } = body as {
      customer_name: string;
      customer_phone: string;
      flat_address: string;
      landmark?: string;
      gps_lat?: number | null;
      gps_lng?: number | null;
      distance_km?: number | null;
      delivery_slot: string;
      cooking_notes?: string | null;
      referral_code?: string | null;
      items: IncomingCartItem[];
    };

    const cleanName = String(customer_name || "").trim().slice(0, 100);
    const cleanPhone = String(customer_phone || "").trim().slice(0, 20);
    const cleanAddress = String(flat_address || "").trim().slice(0, 300);
    const cleanLandmark = landmark ? String(landmark).trim().slice(0, 150) : null;
    const cleanNotes = cooking_notes ? String(cooking_notes).trim().slice(0, 300) : null;
    const cleanSlot = String(delivery_slot || "Morning 7–9 AM").trim().slice(0, 60);
    const cleanReferralInput = referral_code
      ? String(referral_code).trim().toUpperCase().slice(0, 20)
      : null;

    if (!cleanName || !cleanPhone || !cleanAddress) {
      return NextResponse.json(
        { error: "Name, phone number, and flat address are required." },
        { status: 400 }
      );
    }

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: "Your basket is empty." }, { status: 400 });
    }

    if (items.length > MAX_ITEMS_PER_ORDER) {
      return NextResponse.json(
        { error: `Maximum ${MAX_ITEMS_PER_ORDER} items allowed per order.` },
        { status: 400 }
      );
    }

    const admin = createAdminClient();

    // 1. Spam Protection: Check active ongoing orders & recent order cooldown
    const { data: activeOrders, error: activeErr } = await admin
      .from("orders")
      .select("id, created_at, status")
      .eq("user_id", user.id)
      .neq("status", "Delivered")
      .order("created_at", { ascending: false });

    if (activeErr) {
      return NextResponse.json(
        { error: "Could not verify active orders. Please try again." },
        { status: 500 }
      );
    }

    if (activeOrders && activeOrders.length > 0) {
      const latestOrderTime = new Date(activeOrders[0].created_at).getTime();
      const secondsSinceLast = (Date.now() - latestOrderTime) / 1000;

      if (secondsSinceLast < ORDER_COOLDOWN_SECONDS) {
        return NextResponse.json(
          { error: "Please wait 30 seconds before placing another order." },
          { status: 429 }
        );
      }

      if (activeOrders.length >= MAX_ACTIVE_ORDERS_PER_USER) {
        return NextResponse.json(
          {
            error: `You already have ${activeOrders.length} active orders in progress. Please wait until one is delivered before placing a new order.`,
          },
          { status: 429 }
        );
      }
    }

    // 2. Verify real vegetable prices, KG stock, store rules & customer profile
    const productIds = Array.from(new Set(items.map((i) => String(i.product_id))));
    const [{ data: dbProducts, error: prodErr }, { data: settings }, { data: customerProfile }] =
      await Promise.all([
        admin.from("products").select("*").in("id", productIds),
        admin.from("store_settings").select("*").eq("id", 1).single(),
        admin.from("profiles").select("*").eq("id", user.id).maybeSingle(),
      ]);

    if (prodErr || !dbProducts) {
      return NextResponse.json({ error: "Could not verify product prices." }, { status: 500 });
    }

    const productMap = new Map(dbProducts.map((p) => [p.id, p]));
    const requestedKgMap = new Map<string, number>();
    let serverSubtotal = 0;

    const verifiedItems = items.map((item) => {
      const prod = productMap.get(item.product_id);
      if (!prod || !prod.is_in_stock) {
        throw new Error("One or more items in your basket are currently out of stock.");
      }

      const rawQty = Number(item.quantity);
      if (!Number.isInteger(rawQty) || rawQty < 1 || rawQty > MAX_QTY_PER_ITEM) {
        throw new Error(`Invalid item quantity. Must be between 1 and ${MAX_QTY_PER_ITEM}.`);
      }

      const validWeights = [250, 500, 1000];
      const grams = validWeights.includes(Number(item.weight_grams))
        ? Number(item.weight_grams)
        : 250;
      const cut = prod.cut_styles.includes(item.cut_style) ? item.cut_style : "Whole";

      const itemKg = (grams * rawQty) / 1000;
      requestedKgMap.set(prod.id, (requestedKgMap.get(prod.id) || 0) + itemKg);

      const mult = grams / 250;
      const base = Number(prod.base_price_250g) * mult;
      const cutCost = cut !== "Whole" ? Number(prod.cutting_charge) * mult : 0;
      const unitPrice = Math.round(base + cutCost);
      const itemTotal = unitPrice * rawQty;

      serverSubtotal += itemTotal;

      return {
        product_id: prod.id,
        product_name: prod.name_en,
        weight_grams: grams,
        cut_style: cut,
        quantity: rawQty,
        item_total: itemTotal,
      };
    });

    // Verify total requested KG per vegetable against available stock_kg
    for (const [prodId, reqKg] of requestedKgMap.entries()) {
      const prod = productMap.get(prodId);
      if (prod && prod.stock_kg !== null && prod.stock_kg !== undefined) {
        const availableKg = Number(prod.stock_kg);
        if (availableKg < reqKg) {
          throw new Error(
            availableKg <= 0
              ? `${prod.name_en} just went out of stock.`
              : `Only ${availableKg.toFixed(2)} kg of ${prod.name_en} is available right now.`
          );
        }
      }
    }

    const validLat =
      typeof gps_lat === "number" && Number.isFinite(gps_lat) && gps_lat >= -90 && gps_lat <= 90
        ? gps_lat
        : null;
    const validLng =
      typeof gps_lng === "number" && Number.isFinite(gps_lng) && gps_lng >= -180 && gps_lng <= 180
        ? gps_lng
        : null;

    // 3. Calculate verified road distance, travel time & zone-based delivery fee
    const shopLat = Number(settings?.shop_lat);
    const shopLng = Number(settings?.shop_lng);
    let resolvedDistanceKm: number | null = null;
    let resolvedDurationMinutes: number | null = null;

    if (
      validLat !== null &&
      validLng !== null &&
      Number.isFinite(shopLat) &&
      Number.isFinite(shopLng) &&
      shopLat !== 0 &&
      shopLng !== 0
    ) {
      const route = await fetchDrivingRoute(shopLat, shopLng, validLat, validLng);
      resolvedDistanceKm = route.distanceKm;
      resolvedDurationMinutes = route.durationMinutes;
    } else if (typeof distance_km === "number" && Number.isFinite(distance_km) && distance_km >= 0) {
      resolvedDistanceKm = Number(distance_km.toFixed(2));
      resolvedDurationMinutes = Number((resolvedDistanceKm * 2.6).toFixed(1));
    }

    const freeMin = Number(settings?.free_delivery_min ?? 149);
    const fee = Number(settings?.delivery_fee ?? 20);
    const rawReferralPercent = Number(settings?.referral_discount_percent ?? 20);
    const referralPercent = Math.min(
      50,
      Math.max(5, Number.isFinite(rawReferralPercent) ? rawReferralPercent : 20)
    );

    const deliveryQuote = calculateDeliveryQuote({
      subtotal: serverSubtotal,
      distanceKm: resolvedDistanceKm,
      durationMinutes: resolvedDurationMinutes,
      deliverySlot: cleanSlot,
      freeDeliveryMin: freeMin,
      baseLocalFee: fee,
      selfDeliveryMaxKm: Number(settings?.self_delivery_radius_km ?? 5),
      maxAllowedKm: Number(settings?.max_extended_radius_km ?? 15),
      parcelBaseFare: Number(settings?.parcel_base_fare ?? 30),
      parcelPerKmRate: Number(settings?.parcel_per_km_rate ?? 10),
    });

    if (!deliveryQuote.inRange) {
      return NextResponse.json(
        { error: "Sorry, delivery is currently unavailable at this location." },
        { status: 400 }
      );
    }

    // 4. Apply unlocked referral discount automatically if customer has available credits
    const availableCredits = Number(customerProfile?.available_referral_discounts ?? 0);
    const appliedDiscountPercent = availableCredits > 0 ? referralPercent : 0;
    const discountAmount =
      appliedDiscountPercent > 0
        ? Math.round((serverSubtotal * appliedDiscountPercent) / 100)
        : 0;
    const discountedSubtotal = Math.max(0, serverSubtotal - discountAmount);

    const deliveryFee = deliveryQuote.deliveryFee;
    const deliveryMode = deliveryQuote.isExtendedZone ? "extended" : "self";
    const grandTotal = discountedSubtotal + deliveryFee;

    // 5. Check if complimentary free item rule applies
    const freeGiftEnabled = Boolean(settings?.free_gift_enabled);
    const freeGiftMin = Number(settings?.free_gift_min_amount ?? 500);
    const freeGiftName = String(settings?.free_gift_item_name || "").trim();
    const complimentaryItem =
      freeGiftEnabled && freeGiftName && serverSubtotal >= freeGiftMin ? freeGiftName : null;

    // 6. Resolve referral link if customer entered a code at checkout or linked earlier
    let effectiveReferrerId: string | null = customerProfile?.referred_by_user_id || null;
    let appliedReferralCode: string | null = null;

    if (!effectiveReferrerId && cleanReferralInput) {
      const { data: referrerRow } = await admin
        .from("profiles")
        .select("id, referral_code")
        .eq("referral_code", cleanReferralInput)
        .maybeSingle();

      if (referrerRow && referrerRow.id !== user.id) {
        effectiveReferrerId = referrerRow.id;
        appliedReferralCode = referrerRow.referral_code;
      }
    }

    const orderId = crypto.randomUUID();
    const mapsLink =
      validLat !== null && validLng !== null
        ? `https://www.google.com/maps?q=${validLat},${validLng}`
        : null;

    const { error: orderErr } = await admin.from("orders").insert({
      id: orderId,
      user_id: user.id,
      customer_name: cleanName,
      customer_phone: cleanPhone,
      flat_address: cleanAddress,
      landmark: cleanLandmark,
      gps_lat: validLat,
      gps_lng: validLng,
      distance_km: resolvedDistanceKm,
      delivery_mode: deliveryMode,
      maps_link: mapsLink,
      delivery_slot: cleanSlot,
      cooking_notes: cleanNotes,
      payment_mode: "Cash / UPI at Door",
      total_amount: grandTotal,
      complimentary_item: complimentaryItem,
      referral_code_used: appliedReferralCode,
      discount_percent: appliedDiscountPercent,
      discount_amount: discountAmount,
      status: "Received",
    });

    if (orderErr) {
      throw new Error(orderErr.message || "Failed to save order.");
    }

    const itemsWithOrderId = verifiedItems.map((it) => ({
      id: crypto.randomUUID(),
      ...it,
      order_id: orderId,
    }));

    const nextCredits = availableCredits > 0 ? availableCredits - 1 : 0;

    const profileUpsertPayload: Record<string, unknown> = {
      id: user.id,
      full_name: cleanName,
      phone: cleanPhone,
      flat_address: cleanAddress,
      landmark: cleanLandmark,
      referred_by_user_id: effectiveReferrerId,
      available_referral_discounts: nextCredits,
    };

    if (validLat !== null && validLng !== null) {
      profileUpsertPayload.gps_lat = validLat;
      profileUpsertPayload.gps_lng = validLng;
    }

    // Stock deduction is handled strictly by the database trigger when Admin clicks "Start Chopping"
    const [{ error: itemsErr }] = await Promise.all([
      admin.from("order_items").insert(itemsWithOrderId),
      admin.from("profiles").upsert(profileUpsertPayload, { onConflict: "id" }),
    ]);

    if (itemsErr) {
      throw new Error(itemsErr.message);
    }

    if (effectiveReferrerId && effectiveReferrerId !== user.id && serverSubtotal >= freeMin) {
      const { data: existingReferral } = await admin
        .from("referrals")
        .select("id")
        .eq("referred_user_id", user.id)
        .maybeSingle();

      if (!existingReferral) {
        const { error: refInsertErr } = await admin.from("referrals").insert({
          referrer_user_id: effectiveReferrerId,
          referred_user_id: user.id,
          referee_name: cleanName,
          order_id: orderId,
          discount_percent: referralPercent,
          status: "rewarded",
        });

        if (!refInsertErr) {
          const { data: referrerData } = await admin
            .from("profiles")
            .select("available_referral_discounts, total_referrals_count")
            .eq("id", effectiveReferrerId)
            .single();

          if (referrerData) {
            await admin
              .from("profiles")
              .update({
                available_referral_discounts:
                  Number(referrerData.available_referral_discounts ?? 0) + 1,
                total_referrals_count: Number(referrerData.total_referrals_count ?? 0) + 1,
              })
              .eq("id", effectiveReferrerId);
          }
        }
      }
    }

    try {
      revalidatePath("/");
    } catch {}

    return NextResponse.json({
      orderId,
      total: grandTotal,
      deliveryFee,
      discountApplied: discountAmount,
      complimentaryItem,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Could not place order.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}