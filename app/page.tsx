import { unstable_cache } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import Storefront from "@/components/Storefront";
import { Product, StoreSettings } from "@/lib/types";

const DEFAULT_SETTINGS: StoreSettings = {
  id: 1,
  shop_name: "Prepit",
  freshness_stamp: "Fresh Mandi Stock Arrived: Today, 6:15 AM",
  shop_lat: 17.4482,
  shop_lng: 78.5015,
  delivery_radius_km: 3,
  free_delivery_min: 149,
  delivery_fee: 20,
};

const getCachedStoreData = unstable_cache(
  async () => {
    const admin = createAdminClient();
    const [{ data: products }, { data: settings }] = await Promise.all([
      admin
        .from("products")
        .select("*")
        .eq("is_in_stock", true)
        .order("created_at", { ascending: true }),
      admin.from("store_settings").select("*").eq("id", 1).single(),
    ]);

    return {
      products: (products || []) as Product[],
      settings: (settings || DEFAULT_SETTINGS) as StoreSettings,
    };
  },
  ["prepit-storefront-catalog"],
  { revalidate: 60 }
);

export default async function HomePage() {
  const { products, settings } = await getCachedStoreData();
  return <Storefront products={products} settings={settings} />;
}