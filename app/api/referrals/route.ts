import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

function buildReferralCode(seedName: string): string {
  const cleanPrefix = seedName
    .replace(/[^a-zA-Z]/g, "")
    .toUpperCase()
    .slice(0, 4)
    .padEnd(4, "P");
  const randomDigits = Math.floor(1000 + Math.random() * 9000);
  return `${cleanPrefix}${randomDigits}`;
}

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Not logged in" }, { status: 401 });
    }

    const admin = createAdminClient();

    const [{ data: profile }, { data: settings }] = await Promise.all([
      admin.from("profiles").select("*").eq("id", user.id).single(),
      admin.from("store_settings").select("referral_discount_percent").eq("id", 1).single(),
    ]);

    const rawPercent = Number(settings?.referral_discount_percent ?? 20);
    const discountPercent = Math.min(50, Math.max(5, Number.isFinite(rawPercent) ? rawPercent : 20));

    let referralCode = profile?.referral_code || "";

    if (!referralCode) {
      const nameSeed =
        profile?.full_name ||
        user.user_metadata?.full_name ||
        user.email?.split("@")[0] ||
        "PREP";

      for (let attempt = 0; attempt < 5; attempt++) {
        const candidate = buildReferralCode(nameSeed);
        const { data: existing } = await admin
          .from("profiles")
          .select("id")
          .eq("referral_code", candidate)
          .maybeSingle();

        if (!existing) {
          referralCode = candidate;
          break;
        }
      }

      if (!referralCode) {
        referralCode = `PREP${Date.now().toString().slice(-5)}`;
      }

      await admin.from("profiles").upsert(
        {
          id: user.id,
          referral_code: referralCode,
        },
        { onConflict: "id" }
      );
    }

    return NextResponse.json({
      referral_code: referralCode,
      available_referral_discounts: Number(profile?.available_referral_discounts ?? 0),
      total_referrals_count: Number(profile?.total_referrals_count ?? 0),
      discount_percent: discountPercent,
      already_referred: Boolean(profile?.referred_by_user_id),
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Could not load referral details.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Please log in first to apply a referral code." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const cleanCode = String(body?.referral_code || "")
      .trim()
      .toUpperCase();

    if (!cleanCode) {
      return NextResponse.json(
        { error: "Please enter a valid referral code." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();

    const [{ data: myProfile }, { count: previousOrdersCount }, { data: referrerProfile }] =
      await Promise.all([
        admin.from("profiles").select("*").eq("id", user.id).single(),
        admin
          .from("orders")
          .select("id", { count: "exact", head: true })
          .eq("user_id", user.id),
        admin
          .from("profiles")
          .select("id, full_name, referral_code")
          .eq("referral_code", cleanCode)
          .maybeSingle(),
      ]);

    if (myProfile?.referred_by_user_id) {
      return NextResponse.json(
        { error: "You have already linked a referral code to your account." },
        { status: 400 }
      );
    }

    if ((previousOrdersCount ?? 0) > 0) {
      return NextResponse.json(
        { error: "Referral codes can only be applied before your first order." },
        { status: 400 }
      );
    }

    if (!referrerProfile) {
      return NextResponse.json(
        { error: "Referral code not found. Please check the spelling." },
        { status: 404 }
      );
    }

    if (referrerProfile.id === user.id) {
      return NextResponse.json(
        { error: "You cannot apply your own referral code." },
        { status: 400 }
      );
    }

    const { error: updateErr } = await admin.from("profiles").upsert(
      {
        id: user.id,
        referred_by_user_id: referrerProfile.id,
      },
      { onConflict: "id" }
    );

    if (updateErr) {
      throw new Error(updateErr.message);
    }

    return NextResponse.json({
      success: true,
      referrer_name: referrerProfile.full_name || "your friend",
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Could not apply referral code.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}