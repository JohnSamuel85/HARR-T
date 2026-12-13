export type PrepitAdminStage =
  | "Received"
  | "Cutting"
  | "Out for Delivery"
  | "Delivered";

export interface PrepitWhatsAppItem {
  product_name: string;
  cut_style?: string;
  weight_grams?: number;
  quantity: number;
  item_total?: number;
}

export interface PrepitWhatsAppOrder {
  id: string;
  customer_name: string;
  customer_phone: string;
  status: string;
  total_amount: number;
  delivery_slot?: string;
  flat_address?: string;
  landmark?: string | null;
  complimentary_item?: string | null;
  parcel_tracking_url?: string | null;
  rider_name?: string | null;
  rider_phone?: string | null;
  order_items?: PrepitWhatsAppItem[];
}

function formatIndianPhone(rawPhone: string): string {
  const digits = (rawPhone || "").replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`;
  if (digits.startsWith("91") && digits.length === 12) return digits;
  return digits;
}

function formatFirstName(rawName: string): string {
  const first = (rawName || "there").trim().split(/\s+/)[0];
  if (!first) return "there";
  return first.charAt(0).toUpperCase() + first.slice(1);
}

export function getOrderShortCode(orderId: string): string {
  return orderId.replace(/[^a-zA-Z0-9]/g, "").slice(0, 8).toUpperCase();
}

export function getOrderHandoverPin(orderId: string): string {
  const digits = orderId.replace(/\D/g, "");
  return (digits.slice(-4) || "4829").padStart(4, "0");
}

export function getStageActionLabel(status: string): string {
  switch (status) {
    case "Received":
      return "Send Order Confirmation";
    case "Cutting":
      return "Send Chopping Update";
    case "Out for Delivery":
      return "Send Dispatch + PIN";
    case "Delivered":
      return "Send Delivery Receipt";
    default:
      return "Send WhatsApp Update";
  }
}

export function buildPrepitOrderWhatsAppUrl(
  order: PrepitWhatsAppOrder,
  overrideStage?: string
): string {
  const phone = formatIndianPhone(order.customer_phone);
  const code = getOrderShortCode(order.id);
  const pin = getOrderHandoverPin(order.id);
  const firstName = formatFirstName(order.customer_name);
  const stage = overrideStage || order.status || "Received";

  const envUrl = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "");
  const baseUrl =
    envUrl ||
    (typeof window !== "undefined"
      ? window.location.origin
      : "https://prepit.in");
  const trackUrl = `${baseUrl}/orders/${order.id}`;

  const itemLines =
    order.order_items && order.order_items.length > 0
      ? order.order_items
          .map((item) => {
            const wt =
              typeof item.weight_grams === "number"
                ? item.weight_grams >= 1000
                  ? ` · ${item.weight_grams / 1000}kg`
                  : ` · ${item.weight_grams}g`
                : "";
            const cut = item.cut_style ? ` _(${item.cut_style})_` : "";
            return `• *${item.quantity}× ${item.product_name}*${wt}${cut}`;
          })
          .join("\n")
      : "• Fresh RO-Washed Veggie Box";

  const giftLine = order.complimentary_item
    ? `\n• *Free Kitchen Gift:* ${order.complimentary_item}`
    : "";

  let message = "";

  switch (stage) {
    case "Received":
      message = [
        `*PREP!T KITCHEN — ORDER CONFIRMED*`,
        `Order ID: \`#${code}\``,
        ``,
        `Hi *${firstName}*, your fresh veggie order is confirmed! Our kitchen team is picking your produce right now.`,
        ``,
        `*YOUR PREP LIST*`,
        itemLines + giftLine,
        ``,
        `*ORDER SUMMARY*`,
        `• *Bill Total:* ₹${order.total_amount}`,
        order.delivery_slot ? `• *Delivery Slot:* ${order.delivery_slot}` : "",
        `• *Hygiene:* 100% RO-Washed & Sealed Fresh ✓`,
        ``,
        `*Track Live Kitchen Progress →*`,
        trackUrl,
        ``,
        `_Need custom cutting or cooking instructions? Just reply to this message anytime._`,
      ]
        .filter(Boolean)
        .join("\n");
      break;

    case "Cutting":
      message = [
        `*CHOPPING STARTED — ORDER #${code}*`,
        ``,
        `Hi *${firstName}*, your veggies have just been RO-washed and are on our clean prep board right now.`,
        ``,
        `*PREPPING FRESH*`,
        itemLines,
        ``,
        `• *Next Step:* Freshly sealed & dispatched shortly`,
        `• *Watch Live Status →* ${trackUrl}`,
      ].join("\n");
      break;

    case "Out for Delivery": {
      const riderLine = order.rider_name
        ? `• *Delivery Partner:* ${order.rider_name}${
            order.rider_phone ? ` (${order.rider_phone})` : ""
          }`
        : `• *Delivery Partner:* Assigned & heading to your doorstep`;

      const liveLink = order.parcel_tracking_url || trackUrl;

      message = [
        `*OUT FOR DELIVERY — ORDER #${code}*`,
        ``,
        `Hi *${firstName}*, your freshly sealed Prepit box has left our kitchen and is on the way!`,
        ``,
        riderLine,
        `• *Delivery Handover PIN:* \`${pin}\``,
        `_(Share this 4-digit code at doorstep handover)_`,
        ``,
        `*Track Live Delivery →*`,
        liveLink,
      ].join("\n");
      break;
    }

    case "Delivered":
      message = [
        `*DELIVERED FRESH — ORDER #${code}*`,
        ``,
        `Hi *${firstName}*, your Prepit box has been delivered! Straight from our chopping board to your pan — zero peeling, zero waste.`,
        ``,
        `*HOW WERE TODAY'S CUTS?*`,
        `_Loved the freshness or want something adjusted next time? Simply reply here — our kitchen team reads every message._`,
        ``,
        `*Reorder in 10 Seconds →*`,
        baseUrl,
      ].join("\n");
      break;

    default:
      message = [
        `*PREP!T ORDER UPDATE — #${code}*`,
        ``,
        `Hi *${firstName}*, your Prepit order of ₹${order.total_amount} is now *${stage}*.`,
        ``,
        `*Live Status →* ${trackUrl}`,
      ].join("\n");
      break;
  }

  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}