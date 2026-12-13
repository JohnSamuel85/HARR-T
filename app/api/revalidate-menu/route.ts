import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function POST() {
  try {
    const supabase = await createClient();
    const { data: isAdmin } = await supabase.rpc("is_admin");

    if (!isAdmin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    revalidatePath("/");
    return NextResponse.json({ revalidated: true });
  } catch {
    return NextResponse.json({ error: "Failed to refresh menu cache" }, { status: 500 });
  }
}