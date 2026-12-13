import { NextResponse } from "next/server";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";

function getAdminSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  return createSupabaseAdmin(url, serviceKey, {
    auth: { persistSession: false },
  });
}

function isValidRiderPin(pin: string | null): boolean {
  const expected = process.env.RIDER_PIN || "2580";
  return Boolean(pin && pin.trim() === expected);
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const pin = searchParams.get("pin");

  if (!isValidRiderPin(pin)) {
    return NextResponse.json({ error: "Invalid Rider PIN" }, { status: 401 });
  }

  const supabase = getAdminSupabase();
  const { data, error } = await supabase
    .from("orders")
    .select(
      "id, customer_name, customer_phone, flat_address, landmark, delivery_slot, total_amount, status, gps_lat, gps_lng, rider_lat, rider_lng, delivery_mode, distance_km, created_at"
    )
    .neq("status", "Delivered")
    .order("created_at", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ orders: data || [] });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { pin, orderId, lat, lng, riderName, riderPhone, markDelivered } = body;

    if (!isValidRiderPin(pin)) {
      return NextResponse.json({ error: "Invalid Rider PIN" }, { status: 401 });
    }
    if (!orderId) {
      return NextResponse.json({ error: "Missing orderId" }, { status: 400 });
    }

    const supabase = getAdminSupabase();

    if (markDelivered) {
      const { error } = await supabase
        .from("orders")
        .update({
          status: "Delivered",
          rider_updated_at: new Date().toISOString(),
        })
        .eq("id", orderId);

      if (error) throw error;
      return NextResponse.json({ ok: true, status: "Delivered" });
    }

    const updatePayload: Record<string, unknown> = {
      status: "Out for Delivery",
      rider_updated_at: new Date().toISOString(),
    };

    if (typeof lat === "number" && typeof lng === "number") {
      updatePayload.rider_lat = lat;
      updatePayload.rider_lng = lng;
    }
    if (typeof riderName === "string" && riderName.trim()) {
      updatePayload.rider_name = riderName.trim();
    }
    if (typeof riderPhone === "string" && riderPhone.trim()) {
      updatePayload.rider_phone = riderPhone.trim();
    }

    const { error } = await supabase
      .from("orders")
      .update(updatePayload)
      .eq("id", orderId);

    if (error) throw error;
    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Rider update failed" },
      { status: 500 }
    );
  }
}