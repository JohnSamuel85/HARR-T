export interface Product {
  id: string;
  name_en: string;
  name_local: string;
  category: string;
  image_url: string | null;
  base_price_250g: number;
  cutting_charge: number;
  cut_styles: string[];
  is_in_stock: boolean;
  stock_kg?: number;
  low_stock_threshold_kg?: number;
  created_at?: string;
}

export interface StoreSettings {
  id: number;
  shop_name: string;
  freshness_stamp: string;
  shop_lat: number;
  shop_lng: number;
  delivery_radius_km: number;
  free_delivery_min: number;
  delivery_fee: number;
  free_gift_enabled?: boolean;
  free_gift_min_amount?: number;
  free_gift_item_name?: string;
  referral_discount_percent?: number;
}

export interface CartItem {
  key: string;
  product: Product;
  weight_grams: number;
  cut_style: string;
  quantity: number;
  unit_price: number;
}

export interface Order {
  id: string;
  customer_name: string;
  customer_phone: string;
  flat_address: string;
  landmark: string | null;
  gps_lat: number | null;
  gps_lng: number | null;
  maps_link: string | null;
  delivery_slot: string;
  cooking_notes: string | null;
  payment_mode: string;
  total_amount: number;
  complimentary_item?: string | null;
  referral_code_used?: string | null;
  discount_percent?: number;
  discount_amount?: number;
  status: string;
  created_at: string;
  order_items?: OrderItem[];
}

export interface OrderItem {
  id?: string;
  order_id: string;
  product_id: string | null;
  product_name: string;
  weight_grams: number;
  cut_style: string;
  quantity: number;
  item_total: number;
}

export interface SupportTicket {
  id: string;
  complaint_code: string;
  user_id: string;
  order_id: string | null;
  customer_name: string;
  customer_phone: string | null;
  issue_type: string;
  status: "Open" | "In Progress" | "Resolved" | string;
  created_at: string;
  updated_at: string;
}

export interface SupportMessage {
  id: string;
  ticket_id: string;
  sender_role: "customer" | "admin";
  sender_name: string;
  message: string;
  created_at: string;
}

export interface ReferralSummary {
  referral_code: string;
  available_referral_discounts: number;
  total_referrals_count: number;
  discount_percent: number;
  already_referred: boolean;
}