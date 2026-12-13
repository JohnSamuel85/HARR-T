"use client";

import { useState, useMemo, useEffect, useCallback, useRef, useSyncExternalStore, memo } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import type { User } from "@supabase/supabase-js";
import { Star, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Order, Product } from "@/lib/types";
import {
  IOS_SPRING,
  IOS_PAGE_TRANSITION,
} from "@/lib/motion";
import { VeggieIllustration } from "./VeggieArt";
import VeggieLoader from "./VeggieLoader";
import LiveOrderMap from "./LiveOrderMap";
import {
  IconChevronLeft,
  IconChevronRight,
  IconRefreshSync,
  IconSearchProduce,
  IconClose,
  IconCheck,
  IconCheckCircle,
  IconExpressTimer,
  IconSupportHeadset,
  IconGiftPack,
  IconSignIn,
  IconMandiBasket,
  IconDeliveryVan,
  IconArrowRight,
  IconCopyDoc,
} from "./PrepitIcons";

type TrackableOrder = Order & {
  gps_lat?: number | null;
  gps_lng?: number | null;
  rider_lat?: number | null;
  rider_lng?: number | null;
  rider_name?: string | null;
  rider_phone?: string | null;
  delivery_mode?: string | null;
  parcel_tracking_url?: string | null;
  prep_code?: string | null;
};

interface SavedOrderReview {
  order_id: string;
  rating: number;
  tags: string[];
  comment: string | null;
  created_at?: string;
}

type ReviewsByOrderMap = Record<string, SavedOrderReview>;

const REVIEW_SYNC_EVENT = "prepit-order-reviewed";
const ORDER_STEPS = ["Received", "Cutting", "Out for Delivery", "Delivered"];

const RATING_LABELS: Record<number, string> = {
  1: "Needs attention",
  2: "Below expectations",
  3: "Decent",
  4: "Fresh & clean",
  5: "Spotless",
};

const POSITIVE_TAGS = [
  "Clean cuts",
  "RO fresh",
  "On-time drop",
  "Neat pouch",
  "Polite partner",
];

const IMPROVEMENT_TAGS = [
  "Uneven cuts",
  "Freshness off",
  "Late arrival",
  "Weight issue",
  "Pouch seal",
];

const LIVE_STAGE_MESSAGE: Record<string, string> = {
  Received: "Order received by kitchen. Lining up fresh produce...",
  Cutting: "Triple-washing in RO water & precision chopping now...",
  "Out for Delivery": "Sealed fresh & heading to your doorstep...",
  Delivered: "Delivered fresh! Happy cooking.",
};

function formatOrderTimestamp(isoDate: string): string {
  const date = new Date(isoDate);
  const dayPart = date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  const timePart = date
    .toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    })
    .toLowerCase();
  return `${dayPart}, ${timePart}`;
}

const subscribeNoop = () => () => {};
const getIsClient = () => true;
const getIsServer = () => false;

function OrdersHistory({
  isActive = true,
  user,
  orders,
  products,
  loadingOrders,
  onRefreshOrders,
  onNavigateHome,
  onReorderOrder,
  onOpenSupportForOrder,
}: {
  isActive?: boolean;
  user: User | null;
  orders: Order[];
  products: Product[];
  loadingOrders: boolean;
  onRefreshOrders: () => void;
  onNavigateHome: () => void;
  onReorderOrder: (order: Order) => void;
  onOpenSupportForOrder: (orderId: string) => void;
}) {
  const supabase = useMemo(() => createClient(), []);
  const isClient = useSyncExternalStore(subscribeNoop, getIsClient, getIsServer);
  const [liveOrders, setLiveOrders] = useState<Order[]>(orders);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [invoiceDownloaded, setInvoiceDownloaded] = useState(false);
  const [copiedTrackingLink, setCopiedTrackingLink] = useState(false);

  // Order reviews state
  const [reviewsByOrder, setReviewsByOrder] = useState<ReviewsByOrderMap>({});
  const [draftRating, setDraftRating] = useState<number>(0);
  const [draftTags, setDraftTags] = useState<string[]>([]);
  const [draftComment, setDraftComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);

  useEffect(() => {
    setLiveOrders(orders);
  }, [orders]);

  // Reset inline review form when switching orders
  useEffect(() => {
    setDraftRating(0);
    setDraftTags([]);
    setDraftComment("");
    setReviewError(null);
  }, [selectedOrderId]);

  const reviewsLoadedUserIdRef = useRef<string | null>(null);
  const fetchUserReviews = useCallback(
    async (force = false) => {
      const userId = user?.id ?? null;
      if (!userId) {
        reviewsLoadedUserIdRef.current = null;
        queueMicrotask(() => setReviewsByOrder({}));
        return;
      }
      if (!force && reviewsLoadedUserIdRef.current === userId) {
        return;
      }
      const { data } = await supabase
        .from("order_reviews")
        .select("order_id, rating, tags, comment, created_at")
        .eq("user_id", userId);

      if (Array.isArray(data)) {
        const map: ReviewsByOrderMap = {};
        (data as SavedOrderReview[]).forEach((rev) => {
          if (rev?.order_id) map[rev.order_id] = rev;
        });
        reviewsLoadedUserIdRef.current = userId;
        setReviewsByOrder(map);
      }
    },
    [supabase, user?.id]
  );

  useEffect(() => {
    fetchUserReviews();

    const onSync = () => fetchUserReviews(true);
    window.addEventListener(REVIEW_SYNC_EVENT, onSync);
    return () => window.removeEventListener(REVIEW_SYNC_EVENT, onSync);
  }, [fetchUserReviews]);

  const silentSyncUserOrders = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from("orders")
      .select("*, order_items(*)")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(100);

    if (Array.isArray(data)) {
      setLiveOrders(data as Order[]);
    }
  }, [supabase, user]);

  const hasActiveOrder = useMemo(
    () => liveOrders.some((o) => o.status !== "Delivered"),
    [liveOrders]
  );

  // Live Realtime + 3.5s sync whenever an order is active and tab is visible
  useEffect(() => {
    if (!isActive || !user || !hasActiveOrder) return;

    const channel = supabase
      .channel(`customer-live-orders-${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "orders",
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          const updated = payload.new as TrackableOrder;
          setLiveOrders((prev) =>
            prev.map((o) => (o.id === updated.id ? { ...o, ...updated } : o))
          );
        }
      )
      .subscribe();

    const interval = setInterval(() => {
      silentSyncUserOrders();
    }, 3500);

    return () => {
      clearInterval(interval);
      supabase.removeChannel(channel);
    };
  }, [isActive, user, hasActiveOrder, supabase, silentSyncUserOrders]);

  const liveSelectedOrder = useMemo(() => {
    if (!selectedOrderId) return null;
    return liveOrders.find((o) => o.id === selectedOrderId) || null;
  }, [liveOrders, selectedOrderId]);

  const productLookup = useMemo(() => {
    const byId = new Map<string, Product>();
    const byName = new Map<string, Product>();
    for (const p of products) {
      byId.set(p.id, p);
      byName.set(p.name_en.toLowerCase(), p);
    }
    return { byId, byName };
  }, [products]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase().replace(/^#/, "");
    if (!q) return liveOrders;

    return liveOrders.filter((ord) => {
      const shortId = ord.id.slice(0, 8).toLowerCase();
      if (shortId.includes(q) || ord.id.toLowerCase().includes(q)) return true;
      return (ord.order_items || []).some(
        (it) =>
          it.product_name.toLowerCase().includes(q) ||
          it.cut_style.toLowerCase().includes(q)
      );
    });
  }, [liveOrders, searchQuery]);

  const ongoingOrders = useMemo(
    () => filteredOrders.filter((o) => o.status !== "Delivered"),
    [filteredOrders]
  );

  const deliveredOrders = useMemo(
    () => filteredOrders.filter((o) => o.status === "Delivered"),
    [filteredOrders]
  );

  const resolveProductImage = (
    productId: string | null | undefined,
    productName: string
  ) => {
    const found =
      (productId ? productLookup.byId.get(productId) : undefined) ||
      productLookup.byName.get(productName.toLowerCase());
    return found?.image_url || null;
  };

  const handleCopyTrackingUrl = (url: string) => {
    navigator.clipboard?.writeText(url);
    setCopiedTrackingLink(true);
    setTimeout(() => setCopiedTrackingLink(false), 2000);
  };

  const handleSelectInlineRating = (nextRating: number) => {
    const wasLow = draftRating > 0 && draftRating <= 3;
    const isLow = nextRating <= 3;
    if (draftRating > 0 && wasLow !== isLow) {
      setDraftTags([]);
    }
    setDraftRating(nextRating);
    setReviewError(null);
  };

  const handleToggleInlineTag = (tag: string) => {
    setDraftTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleSubmitInlineReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !liveSelectedOrder || draftRating < 1) return;

    setSubmittingReview(true);
    setReviewError(null);

    try {
      const cleanComment = draftComment.trim().slice(0, 300) || null;
      const { error } = await supabase.from("order_reviews").insert({
        order_id: liveSelectedOrder.id,
        user_id: user.id,
        rating: draftRating,
        tags: draftTags,
        comment: cleanComment,
      });

      if (error && error.code !== "23505") {
        throw error;
      }

      const saved: SavedOrderReview = {
        order_id: liveSelectedOrder.id,
        rating: draftRating,
        tags: draftTags,
        comment: cleanComment,
        created_at: new Date().toISOString(),
      };

      setReviewsByOrder((prev) => ({ ...prev, [liveSelectedOrder.id]: saved }));
      window.dispatchEvent(
        new CustomEvent(REVIEW_SYNC_EVENT, {
          detail: { orderId: liveSelectedOrder.id },
        })
      );
    } catch (err: unknown) {
      setReviewError(
        err instanceof Error ? err.message : "Could not save your review."
      );
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleDownloadInvoice = (order: Order) => {
    const items = order.order_items || [];
    const itemBill = items.reduce((sum, it) => sum + Number(it.item_total || 0), 0);
    const discount = Number(order.discount_amount ?? 0);
    const deliveryFee = Math.max(0, Number(order.total_amount) - (itemBill - discount));
    const shortId = order.id.slice(0, 8).toUpperCase();

    const rowsHtml = items
      .map(
        (it) => `
        <tr>
          <td style="padding:8px 0;border-bottom:1px solid #eee;">${it.quantity} x ${it.product_name} (${it.weight_grams >= 1000 ? `${it.weight_grams / 1000}kg` : `${it.weight_grams}g`}, ${it.cut_style})</td>
          <td style="padding:8px 0;border-bottom:1px solid #eee;text-align:right;">₹${Number(it.item_total).toFixed(2)}</td>
        </tr>`
      )
      .join("");

    const html = `<!doctype html>
<html>
<head><meta charset="utf-8"><title>Prepit Invoice #${shortId}</title></head>
<body style="font-family:system-ui,-apple-system,sans-serif;max-width:480px;margin:32px auto;padding:24px;color:#141C18;border:1px solid #e5e5e5;border-radius:16px;">
  <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #0D4F3C;padding-bottom:12px;">
    <div>
      <strong style="font-size:20px;color:#0D4F3C;">Prepit</strong>
      <div style="font-size:12px;color:#5C6B63;">RO-Washed &amp; Freshly Chopped Produce</div>
    </div>
    <div style="text-align:right;font-size:12px;">
      <strong>ORDER #${shortId}</strong><br/>
      ${formatOrderTimestamp(order.created_at)}
    </div>
  </div>
  <p style="font-size:12px;margin:14px 0;color:#444;">
    <strong>Delivered To:</strong> ${order.customer_name || "Customer"}<br/>
    ${order.flat_address || ""}${order.landmark ? `, ${order.landmark}` : ""}<br/>
    <strong>Slot:</strong> ${order.delivery_slot}
  </p>
  <table style="width:100%;border-collapse:collapse;font-size:13px;margin-top:12px;">
    <tbody>${rowsHtml}</tbody>
  </table>
  <div style="margin-top:14px;font-size:13px;line-height:1.8;">
    <div style="display:flex;justify-content:space-between;"><span>Item Bill</span><span>₹${itemBill.toFixed(2)}</span></div>
    <div style="display:flex;justify-content:space-between;"><span>Delivery Fee</span><span>${deliveryFee === 0 ? "FREE" : `₹${deliveryFee.toFixed(2)}`}</span></div>
    <div style="display:flex;justify-content:space-between;"><span>Handling Fee</span><span>₹0.00</span></div>
    ${discount > 0 ? `<div style="display:flex;justify-content:space-between;color:#0D4F3C;"><span>Offer Discount</span><span>-₹${discount.toFixed(2)}</span></div>` : ""}
    <div style="display:flex;justify-content:space-between;font-weight:800;font-size:15px;border-top:1px solid #ddd;padding-top:8px;margin-top:6px;">
      <span>Grand Total</span><span>₹${Number(order.total_amount).toFixed(2)}</span>
    </div>
  </div>
</body>
</html>`;

    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Prepit-Invoice-${shortId}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    setInvoiceDownloaded(true);
    setTimeout(() => setInvoiceDownloaded(false), 2200);
  };

  if (!user) {
    return (
      <main className="max-w-2xl mx-auto px-4 pt-4">
        <div className="flex items-center justify-between mb-4">
          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            onClick={onNavigateHome}
            aria-label="Back to Home"
            className="w-9 h-9 rounded-full bg-white border border-[#E6E2D8] flex items-center justify-center text-[#141C18] shadow-2xs"
          >
            <IconChevronLeft className="w-5 h-5" />
          </motion.button>
          <h1 className="font-extrabold text-base text-[#141C18] tracking-tight">
            Your Orders
          </h1>
          <div className="w-9" />
        </div>

        <div className="bg-white rounded-[28px] border border-[#E6E2D8] p-8 text-center shadow-[0_12px_30px_-14px_rgba(20,28,24,0.12)]">
          <div className="w-14 h-14 rounded-full bg-[#F1F7F4] text-[#0D4F3C] flex items-center justify-center mx-auto mb-3 border border-[#D4E7DD]">
            <IconMandiBasket className="w-6 h-6" />
          </div>
          <h2 className="font-extrabold text-base text-[#141C18]">
            Sign in to view your orders
          </h2>
          <p className="text-xs text-[#5C6B63] mt-1 max-w-xs mx-auto leading-relaxed">
            Track live kitchen washing and chopping or reorder your favourite pre-cut baskets in one tap.
          </p>
          <Link
            href="/login"
            className="mt-5 inline-flex items-center gap-1.5 bg-[#0D4F3C] text-[#D9F99D] font-extrabold text-xs px-6 py-3 rounded-full shadow-xs"
          >
            <IconSignIn className="w-4 h-4" />
            <span>Login / Sign Up</span>
          </Link>
        </div>
      </main>
    );
  }

  const trackableSelected = liveSelectedOrder as TrackableOrder | null;
  const selectedParcelUrl = trackableSelected?.parcel_tracking_url || null;
  const selectedPrepCode =
    liveSelectedOrder?.status === "Out for Delivery" && trackableSelected?.prep_code
      ? trackableSelected.prep_code.trim()
      : null;

  const selectedOrderReview = liveSelectedOrder
    ? reviewsByOrder[liveSelectedOrder.id] || null
    : null;
  const inlineTags =
    draftRating > 0 && draftRating <= 3 ? IMPROVEMENT_TAGS : POSITIVE_TAGS;

  const selectedItems = liveSelectedOrder?.order_items || [];
  const selectedTotalQty = selectedItems.reduce(
    (sum, it) => sum + Number(it.quantity || 1),
    0
  );
  const selectedItemBill = selectedItems.reduce(
    (sum, it) => sum + Number(it.item_total || 0),
    0
  );
  const selectedDiscount = Number(liveSelectedOrder?.discount_amount ?? 0);
  const selectedDeliveryFee = liveSelectedOrder
    ? Math.max(
        0,
        Number(liveSelectedOrder.total_amount) - (selectedItemBill - selectedDiscount)
      )
    : 0;

  return (
    <main className="max-w-3xl mx-auto px-4 pt-4 pb-12 space-y-4">
      {/* Frosted Top Navigation Header */}
      <div className="flex items-center justify-between">
        <motion.button
          type="button"
          whileTap={{ scale: 0.9 }}
          onClick={onNavigateHome}
          aria-label="Back to Home"
          className="prepit-glass-pill w-9 h-9 rounded-full flex items-center justify-center text-[#141C18]"
        >
          <IconChevronLeft className="w-5 h-5" />
        </motion.button>

        <h1 className="font-display font-extrabold text-lg text-[#141C18] tracking-tight">
          Your Orders
        </h1>

        <motion.button
          type="button"
          whileTap={{ scale: 0.9 }}
          onClick={() => {
            onRefreshOrders();
            fetchUserReviews();
          }}
          aria-label="Refresh orders"
          title="Refresh orders"
          className="prepit-glass-pill w-9 h-9 rounded-full flex items-center justify-center text-[#0D4F3C]"
        >
          <IconRefreshSync
            className={`w-4 h-4 ${loadingOrders ? "animate-spin" : ""}`}
          />
        </motion.button>
      </div>

      {/* Rounded Search Pill */}
      {liveOrders.length > 0 && (
        <div className="relative">
          <IconSearchProduce className="w-4 h-4 text-[#5C6B63] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search your veggie orders or #ID..."
            className="w-full bg-white text-[#141C18] border border-[#E6E2D8] rounded-2xl pl-10 pr-9 py-2.5 text-xs sm:text-sm font-medium placeholder:text-[#7D8C84] focus:outline-none focus:border-[#0D4F3C] shadow-[0_4px_14px_-8px_rgba(20,28,24,0.12)] transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5C6B63] hover:text-[#141C18]"
            >
              <IconClose className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {loadingOrders && liveOrders.length === 0 ? (
        <VeggieLoader label="Fetching your kitchen orders..." />
      ) : liveOrders.length === 0 ? (
        <div className="prepit-glass-card rounded-[28px] p-10 text-center">
          <div className="w-14 h-14 rounded-full bg-[#F1F7F4] text-[#0D4F3C] flex items-center justify-center mx-auto mb-3 border border-[#D4E7DD]">
            <IconMandiBasket className="w-6 h-6" />
          </div>
          <p className="font-extrabold text-base text-[#141C18]">
            No orders placed yet
          </p>
          <p className="text-xs text-[#5C6B63] mt-1 max-w-xs mx-auto leading-relaxed">
            Pick your vegetables and cut styles to watch live kitchen prep here.
          </p>
          <motion.button
            type="button"
            whileTap={{ scale: 0.95 }}
            onClick={onNavigateHome}
            className="mt-5 bg-[#0D4F3C] text-[#D9F99D] font-extrabold text-xs px-6 py-3 rounded-full shadow-xs"
          >
            Browse Fresh Cuts
          </motion.button>
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="bg-white rounded-3xl border border-[#E6E2D8] p-8 text-center">
          <p className="font-extrabold text-sm text-[#141C18]">
            No orders matched &ldquo;{searchQuery.trim()}&rdquo;
          </p>
          <button
            type="button"
            onClick={() => setSearchQuery("")}
            className="mt-2 text-xs font-extrabold text-[#0D4F3C] underline"
          >
            Reset search
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {/* LIVE ONGOING ORDERS */}
          {ongoingOrders.map((ord) => {
            const trackOrd = ord as TrackableOrder;
            const currentStepIdx = Math.max(0, ORDER_STEPS.indexOf(ord.status));
            const liveHint =
              LIVE_STAGE_MESSAGE[ord.status] || "Preparing your fresh produce...";
            const items = ord.order_items || [];
            const cardPrepCode =
              ord.status === "Out for Delivery" && trackOrd.prep_code
                ? trackOrd.prep_code.trim()
                : null;

            return (
              <article
                key={ord.id}
                className="prepit-glass-card rounded-[26px] border-2 border-[#0D4F3C]/30 overflow-hidden shadow-[0_14px_32px_-14px_rgba(13,79,60,0.2)]"
              >
                <div className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div
                      onClick={() => setSelectedOrderId(ord.id)}
                      className="flex items-start gap-3 min-w-0 cursor-pointer"
                    >
                      <div className="w-10 h-10 rounded-2xl bg-[#ECFCCB] border border-[#BEF264] text-[#0D4F3C] flex items-center justify-center shrink-0 mt-0.5">
                        <IconExpressTimer className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="font-extrabold text-[15px] text-[#141C18] tracking-tight">
                            {ord.status === "Cutting"
                              ? "Washing & Chopping"
                              : ord.status === "Out for Delivery"
                              ? "Out for Delivery"
                              : "Kitchen Prep Queued"}
                          </h2>
                          <span className="inline-flex items-center gap-1 text-[10px] font-extrabold bg-[#ECFCCB] text-[#0D4F3C] px-2 py-0.5 rounded-full">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#0D4F3C] animate-ping" />
                            LIVE
                          </span>
                        </div>
                        <p className="text-[11px] font-medium text-[#5C6B63] mt-0.5 tabular-nums">
                          #{ord.id.slice(0, 8).toUpperCase()} •{" "}
                          {formatOrderTimestamp(ord.created_at)}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setSelectedOrderId(ord.id)}
                      className="inline-flex items-center gap-1.5 shrink-0 tabular-nums"
                    >
                      <span className="font-extrabold text-base text-[#141C18]">
                        ₹{ord.total_amount}
                      </span>
                      <span className="w-7 h-7 rounded-full bg-[#F7F5EF] border border-[#E6E2D8] flex items-center justify-center text-[#141C18]">
                        <IconChevronRight className="w-3.5 h-3.5" />
                      </span>
                    </button>
                  </div>

                  {/* 4-Step Live Kitchen Tracker */}
                  <div className="mt-4">
                    <div className="grid grid-cols-4 gap-2">
                      {ORDER_STEPS.map((step, idx) => {
                        const isCompleted = idx < currentStepIdx;
                        const isCurrent = idx === currentStepIdx;

                        return (
                          <div key={step} className="text-center">
                            <div className="relative h-2 rounded-full bg-[#E6E2D8] overflow-hidden">
                              {(isCompleted || isCurrent) && (
                                <motion.div
                                  initial={{ scaleX: 0 }}
                                  animate={{ scaleX: 1 }}
                                  transition={{ duration: 0.45, ease: "easeOut" }}
                                  style={{ transformOrigin: "left" }}
                                  className="h-full w-full bg-[#0D4F3C] rounded-full"
                                />
                              )}
                              {isCurrent && (
                                <motion.div
                                  animate={{ x: ["-100%", "200%"] }}
                                  transition={{
                                    duration: 1.4,
                                    repeat: Infinity,
                                    ease: "easeInOut",
                                  }}
                                  className="absolute inset-y-0 left-0 w-1/2 bg-[#D9F99D]/80 rounded-full"
                                />
                              )}
                            </div>
                            <p
                              className={`mt-1.5 text-[10px] font-extrabold truncate ${
                                isCurrent
                                  ? "text-[#141C18]"
                                  : isCompleted
                                  ? "text-[#0D4F3C]"
                                  : "text-[#8A9990]"
                              }`}
                            >
                              {step === "Cutting" ? "Chopping" : step}
                            </p>
                          </div>
                        );
                      })}
                    </div>

                    <div className="mt-2.5 px-3 py-2 rounded-xl bg-[#F1F7F4] border border-[#CFE3D8] text-[#0D4F3C] flex items-center justify-between gap-2 text-[11px] font-bold">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-2 h-2 rounded-full bg-[#0D4F3C] animate-pulse shrink-0" />
                        <span className="truncate">{liveHint}</span>
                      </div>
                      {trackOrd.parcel_tracking_url ? (
                        <a
                          href={trackOrd.parcel_tracking_url}
                          target="_blank"
                          rel="noreferrer"
                          className="shrink-0 inline-flex items-center gap-1 bg-[#0D4F3C] text-[#D9F99D] px-2.5 py-1 rounded-full text-[10px] font-extrabold"
                        >
                          <span>Track Live</span>
                          <IconArrowRight className="w-3 h-3" />
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setSelectedOrderId(ord.id)}
                          className="shrink-0 inline-flex items-center gap-1 bg-[#0D4F3C] text-[#D9F99D] px-2.5 py-1 rounded-full text-[10px] font-extrabold"
                        >
                          <span>Live Map</span>
                          <IconArrowRight className="w-3 h-3" />
                        </button>
                      )}
                    </div>

                    {/* 4-Digit Prep Code Strip (Visible once Out for Delivery) */}
                    {cardPrepCode && (
                      <div className="mt-2.5 px-3.5 py-2.5 rounded-2xl bg-[#0D4F3C] text-white flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#D9F99D]">
                            Delivery Prep Code
                          </p>
                          <p className="text-[11px] text-[#D1FAE5] truncate">
                            Share this PIN with your partner at delivery
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0 tabular-nums">
                          {cardPrepCode.split("").map((digit, i) => (
                            <span
                              key={i}
                              className="w-7 h-8 rounded-lg bg-[#D9F99D] text-[#0D4F3C] font-mono font-extrabold text-sm flex items-center justify-center shadow-xs"
                            >
                              {digit}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Produce Thumbnails Strip */}
                  <button
                    type="button"
                    onClick={() => setSelectedOrderId(ord.id)}
                    className="mt-3.5 w-full flex items-center gap-2 overflow-x-auto pb-0.5 text-left"
                  >
                    {items.slice(0, 4).map((it, idx) => {
                      const imgUrl = resolveProductImage(
                        it.product_id,
                        it.product_name
                      );
                      return (
                        <div
                          key={idx}
                          className="relative w-14 h-14 rounded-2xl bg-[#F1F7F4] border border-[#DCE8E2] flex items-center justify-center overflow-hidden shrink-0"
                        >
                          {imgUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={imgUrl}
                              alt={it.product_name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <VeggieIllustration
                              name={it.product_name}
                              className="w-10 h-10"
                            />
                          )}
                          {it.quantity > 1 && (
                            <span className="absolute bottom-1 right-1 bg-[#0D4F3C] text-[#D9F99D] text-[9px] font-extrabold px-1.5 rounded-md tabular-nums">
                              ×{it.quantity}
                            </span>
                          )}
                        </div>
                      );
                    })}
                    {items.length > 4 && (
                      <div className="w-14 h-14 rounded-2xl bg-[#F7F5EF] border border-[#E6E2D8] flex items-center justify-center shrink-0 text-xs font-extrabold text-[#5C6B63] tabular-nums">
                        +{items.length - 4}
                      </div>
                    )}
                  </button>
                </div>

                {/* Split Bottom Action Bar */}
                <div className="grid grid-cols-2 divide-x divide-[#F0ECE3] border-t border-[#F0ECE3] bg-[#FBF9F5]/70">
                  <button
                    type="button"
                    onClick={() => setSelectedOrderId(ord.id)}
                    className="py-3 text-xs font-extrabold text-[#0D4F3C] hover:bg-[#F1F7F4] transition-colors"
                  >
                    Track &amp; Details ({items.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenSupportForOrder(ord.id)}
                    className="py-3 text-xs font-extrabold text-[#5C6B63] hover:text-[#141C18] hover:bg-[#F1F7F4] transition-colors inline-flex items-center justify-center gap-1.5"
                  >
                    <IconSupportHeadset className="w-3.5 h-3.5" />
                    <span>Help</span>
                  </button>
                </div>
              </article>
            );
          })}

          {/* PAST DELIVERED ORDERS */}
          {deliveredOrders.map((ord) => {
            const items = ord.order_items || [];
            const savedReview = reviewsByOrder[ord.id];

            return (
              <motion.article
                key={ord.id}
                layout
                transition={IOS_SPRING}
                className="prepit-glass-card rounded-[24px] overflow-hidden hover:border-[#0D4F3C]/35 transition-colors"
              >
                <div className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div
                      onClick={() => setSelectedOrderId(ord.id)}
                      className="cursor-pointer min-w-0"
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h2 className="font-extrabold text-[15px] text-[#141C18] tracking-tight">
                          Order delivered
                        </h2>
                        <IconCheckCircle className="w-4 h-4 shrink-0" />
                        {savedReview && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-extrabold bg-[#F1F7F4] text-[#0D4F3C] border border-[#D4E7DD] px-2 py-0.5 rounded-full tabular-nums">
                            <Star className="w-2.5 h-2.5 fill-current" />
                            <span>{savedReview.rating}/5</span>
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] font-medium text-[#5C6B63] mt-0.5 tabular-nums">
                        Placed at {formatOrderTimestamp(ord.created_at)}
                      </p>
                    </div>

                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.92 }}
                      onClick={() => setSelectedOrderId(ord.id)}
                      aria-label="Open order details"
                      className="inline-flex items-center gap-1.5 shrink-0 tabular-nums"
                    >
                      <span className="font-extrabold text-base text-[#141C18]">
                        ₹{ord.total_amount}
                      </span>
                      <span className="w-7 h-7 rounded-full bg-[#F7F5EF] border border-[#E6E2D8] flex items-center justify-center text-[#141C18]">
                        <IconChevronRight className="w-3.5 h-3.5" />
                      </span>
                    </motion.button>
                  </div>

                  <div
                    onClick={() => setSelectedOrderId(ord.id)}
                    className="mt-3.5 flex items-center gap-2.5 overflow-x-auto pb-0.5 cursor-pointer"
                  >
                    {items.slice(0, 4).map((it, idx) => {
                      const imgUrl = resolveProductImage(
                        it.product_id,
                        it.product_name
                      );
                      return (
                        <div
                          key={idx}
                          className="relative w-14 h-14 rounded-2xl bg-[#F1F7F4] border border-[#DCE8E2] flex items-center justify-center overflow-hidden shrink-0"
                        >
                          {imgUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={imgUrl}
                              alt={it.product_name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <VeggieIllustration
                              name={it.product_name}
                              className="w-10 h-10"
                            />
                          )}
                          {it.quantity > 1 && (
                            <span className="absolute bottom-1 right-1 bg-[#0D4F3C] text-[#D9F99D] text-[9px] font-extrabold px-1.5 rounded-md tabular-nums">
                              ×{it.quantity}
                            </span>
                          )}
                        </div>
                      );
                    })}

                    {items.length > 4 && (
                      <div className="w-14 h-14 rounded-2xl bg-[#F7F5EF] border border-[#E6E2D8] flex items-center justify-center shrink-0 text-xs font-extrabold text-[#5C6B63] tabular-nums">
                        +{items.length - 4}
                      </div>
                    )}
                  </div>
                </div>

                <div
                  className={`grid ${
                    savedReview ? "grid-cols-2" : "grid-cols-3"
                  } divide-x divide-[#F0ECE3] border-t border-[#F0ECE3]`}
                >
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    onClick={() => onReorderOrder(ord)}
                    className="py-3 text-xs font-extrabold text-[#0D4F3C] hover:bg-[#ECFCCB]/60 transition-colors"
                  >
                    Order Again
                  </motion.button>

                  {!savedReview && (
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.97 }}
                      onClick={() => setSelectedOrderId(ord.id)}
                      className="py-3 text-xs font-extrabold text-[#141C18] hover:bg-[#F7F5EF] transition-colors inline-flex items-center justify-center gap-1"
                    >
                      <Star className="w-3.5 h-3.5 text-[#0D4F3C]" />
                      <span>Review</span>
                    </motion.button>
                  )}

                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    onClick={() => onOpenSupportForOrder(ord.id)}
                    className="py-3 text-xs font-extrabold text-[#5C6B63] hover:text-[#141C18] hover:bg-[#F7F5EF] transition-colors"
                  >
                    Help
                  </motion.button>
                </div>
              </motion.article>
            );
          })}
        </div>
      )}

      {/* FULL-SCREEN ORDER DETAILS VIEW rendered via Portal to stay viewport-anchored */}
      {isClient &&
        createPortal(
          <AnimatePresence>
            {liveSelectedOrder && (
          <motion.div
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 24 }}
            transition={IOS_PAGE_TRANSITION}
            className="fixed inset-0 z-50 bg-[#F4F5F2] overflow-y-auto pb-24"
          >
            <div className="max-w-2xl mx-auto">
              {/* Top Header */}
              <header className="sticky top-0 z-10 bg-white border-b border-[#E8E6DF] px-4 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.9 }}
                    onClick={() => setSelectedOrderId(null)}
                    aria-label="Back to Your Orders"
                    className="p-1.5 -ml-1.5 rounded-full hover:bg-[#F7F5EF] text-[#141C18] shrink-0"
                  >
                    <IconChevronLeft className="w-5 h-5" />
                  </motion.button>

                  <div className="min-w-0 tabular-nums">
                    <h2 className="font-extrabold text-sm text-[#141C18] tracking-tight truncate">
                      ORDER #{liveSelectedOrder.id.slice(0, 8).toUpperCase()}
                    </h2>
                    <p className="text-xs font-medium text-[#5C6B63] truncate">
                      {liveSelectedOrder.status === "Delivered"
                        ? "Completed"
                        : liveSelectedOrder.status === "Cutting"
                        ? "Chopping"
                        : liveSelectedOrder.status}{" "}
                      | {selectedTotalQty}{" "}
                      {selectedTotalQty === 1 ? "item" : "items"}, ₹
                      {liveSelectedOrder.total_amount}
                    </p>
                  </div>
                </div>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  onClick={() => {
                    const ordId = liveSelectedOrder.id;
                    setSelectedOrderId(null);
                    onOpenSupportForOrder(ordId);
                  }}
                  className="text-xs font-extrabold text-[#0D4F3C] hover:bg-[#F1F7F4] px-2.5 py-1.5 rounded-lg tracking-wide uppercase shrink-0"
                >
                  HELP
                </motion.button>
              </header>

              {/* Live Tracking Section */}
              {liveSelectedOrder.status !== "Delivered" &&
                (selectedParcelUrl ? (
                  <section className="bg-[#0D4F3C] text-white px-4 py-4 border-b border-[#1E7E62]">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-2xl bg-[#13664E] border border-[#1E7E62] text-[#D9F99D] flex items-center justify-center shrink-0 mt-0.5">
                          <IconDeliveryVan className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider bg-[#D9F99D] text-[#0D4F3C] px-2 py-0.5 rounded-md">
                            Express Delivery Partner Assigned
                          </span>
                          <h3 className="font-extrabold text-sm text-white mt-1.5">
                            Your Fresh Pack Is on the Way
                          </h3>
                          <p className="text-xs text-[#D1FAE5] mt-0.5 leading-relaxed">
                            Sealed after RO washing &amp; chopping. Open the live rider map below to watch arrival at your doorstep.
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="mt-3.5 flex items-center gap-2.5">
                      <a
                        href={selectedParcelUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="flex-1 bg-[#D9F99D] hover:bg-[#BEF264] text-[#0D4F3C] font-extrabold text-xs py-3 px-4 rounded-xl inline-flex items-center justify-center gap-1.5 shadow-xs transition-colors"
                      >
                        <span>Track Live Delivery</span>
                        <IconArrowRight className="w-3.5 h-3.5" />
                      </a>

                      <button
                        type="button"
                        onClick={() => handleCopyTrackingUrl(selectedParcelUrl)}
                        className="bg-[#13664E] hover:bg-[#1E7E62] border border-[#1E7E62] text-white font-extrabold text-xs py-3 px-3.5 rounded-xl inline-flex items-center gap-1.5 shrink-0 transition-colors"
                      >
                        {copiedTrackingLink ? (
                          <>
                            <IconCheck className="w-3.5 h-3.5 text-[#D9F99D]" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <IconCopyDoc className="w-3.5 h-3.5" />
                            <span>Copy Link</span>
                          </>
                        )}
                      </button>
                    </div>
                  </section>
                ) : (
                  <LiveOrderMap
                    riderLat={trackableSelected?.rider_lat ?? null}
                    riderLng={trackableSelected?.rider_lng ?? null}
                    customerLat={trackableSelected?.gps_lat ?? null}
                    customerLng={trackableSelected?.gps_lng ?? null}
                    riderName={trackableSelected?.rider_name ?? null}
                    riderPhone={trackableSelected?.rider_phone ?? null}
                    status={liveSelectedOrder.status}
                  />
                ))}

              {/* 4-Digit Prep Code Card (Only when Out for Delivery) */}
              {selectedPrepCode && (
                <section className="mx-4 mt-4 bg-[#0D4F3C] text-white rounded-2xl p-4 shadow-md border border-[#1E7E62] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="inline-block text-[10px] font-extrabold uppercase tracking-wider bg-[#D9F99D] text-[#0D4F3C] px-2 py-0.5 rounded-md">
                      Prep Code • Delivery PIN
                    </span>
                    <h3 className="font-extrabold text-sm text-white mt-1.5">
                      Share this 4-digit code at delivery
                    </h3>
                    <p className="text-[11px] text-[#D1FAE5] mt-0.5">
                      Give this PIN to your delivery partner only after receiving your pack.
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 tabular-nums">
                    {selectedPrepCode.split("").map((digit, i) => (
                      <span
                        key={i}
                        className="w-10 h-11 rounded-xl bg-[#D9F99D] text-[#0D4F3C] font-mono font-extrabold text-xl flex items-center justify-center shadow-sm"
                      >
                        {digit}
                      </span>
                    ))}
                  </div>
                </section>
              )}

              {/* Kitchen-to-Doorstep Vertical Route Card */}
              <section className="mt-4 bg-white px-4 py-4 border-y border-[#E8E6DF]">
                <div className="flex items-stretch gap-3.5">
                  <div className="flex flex-col items-center py-1 shrink-0">
                    <span className="w-3.5 h-3.5 rounded-full border-[2.5px] border-[#0D4F3C] bg-white" />
                    <span className="w-[2px] flex-1 min-h-[24px] bg-[#0D4F3C]" />
                    <span className="w-3.5 h-3.5 rounded-full border-[2.5px] border-[#0D4F3C] bg-white" />
                  </div>

                  <div className="flex-1 min-w-0 flex flex-col justify-between gap-4">
                    <div className="text-xs sm:text-sm truncate">
                      <span className="font-extrabold text-[#141C18]">
                        Prepit Kitchen
                      </span>
                      <span className="text-[#8A9990] mx-1.5">|</span>
                      <span className="font-medium text-[#5C6B63]">
                        RO Washed &amp; Freshly Chopped
                      </span>
                    </div>

                    <div className="text-xs sm:text-sm truncate">
                      <span className="font-extrabold text-[#141C18]">
                        {liveSelectedOrder.customer_name || "Doorstep"}
                      </span>
                      <span className="text-[#8A9990] mx-1.5">|</span>
                      <span className="font-medium text-[#5C6B63]">
                        {liveSelectedOrder.flat_address || "Saved Doorstep Address"}
                        {liveSelectedOrder.landmark
                          ? `, ${liveSelectedOrder.landmark}`
                          : ""}
                      </span>
                    </div>
                  </div>
                </div>
              </section>

              {/* Section Label: ITEM DETAILS */}
              <p className="px-4 pt-5 pb-2 text-[11px] font-extrabold uppercase tracking-wider text-[#5C6B63]">
                ITEM DETAILS
              </p>

              {/* Item Details Card */}
              <section className="mx-4 bg-white rounded-2xl border border-[#E6E2D8] overflow-hidden shadow-[0_4px_16px_-10px_rgba(20,28,24,0.1)]">
                <div className="relative px-4 py-3.5 flex items-center justify-between gap-3">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 right-0 w-40 bg-[#ECFCCB]/55"
                  />
                  <div className="relative z-10">
                    <h3 className="font-extrabold text-sm text-[#141C18]">
                      Delivery
                    </h3>
                    <p className="text-xs font-medium text-[#5C6B63] mt-0.5 tabular-nums">
                      {selectedTotalQty}{" "}
                      {selectedTotalQty === 1 ? "item" : "items"} •{" "}
                      {liveSelectedOrder.delivery_slot}
                    </p>
                  </div>

                  <div className="relative z-10 inline-flex items-center gap-1.5">
                    <IconCheckCircle className="w-4 h-4 shrink-0" />
                    <span className="font-extrabold text-xs text-[#0D4F3C]">
                      {liveSelectedOrder.status === "Cutting"
                        ? "Chopping"
                        : liveSelectedOrder.status}
                    </span>
                  </div>
                </div>

                {/* Dotted Divider */}
                <div className="mx-4 border-t border-dashed border-[#DCD8CE]" />

                {/* Itemized Checkmark Rows */}
                <div className="px-4 py-3.5 space-y-2.5 tabular-nums">
                  {selectedItems.map((it, idx) => {
                    const weightLabel =
                      it.weight_grams >= 1000
                        ? `${it.weight_grams / 1000}kg`
                        : `${it.weight_grams}g`;
                    return (
                      <div
                        key={idx}
                        className="flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <IconCheck className="w-3.5 h-3.5 text-[#0D4F3C] shrink-0" />
                          <span className="font-semibold text-[#141C18] truncate">
                            {it.quantity} x {it.product_name} ({weightLabel},{" "}
                            {it.cut_style})
                          </span>
                        </div>
                        <span className="font-bold text-[#141C18] shrink-0">
                          ₹{Number(it.item_total).toFixed(2)}
                        </span>
                      </div>
                    );
                  })}

                  {liveSelectedOrder.complimentary_item && (
                    <div className="flex items-center justify-between gap-3 text-xs pt-0.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <IconGiftPack className="w-3.5 h-3.5 text-[#0D4F3C] shrink-0" />
                        <span className="font-semibold text-[#0D4F3C] truncate">
                          {liveSelectedOrder.complimentary_item}
                        </span>
                      </div>
                      <span className="font-extrabold text-[#0D4F3C] shrink-0">
                        FREE
                      </span>
                    </div>
                  )}
                </div>
              </section>

              {/* Section Header: TOTAL ORDER BILL DETAILS + Download Invoice */}
              <div className="px-4 pt-5 pb-2 flex items-center justify-between">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#5C6B63]">
                  TOTAL ORDER BILL DETAILS
                </span>
                <button
                  type="button"
                  onClick={() => handleDownloadInvoice(liveSelectedOrder)}
                  className="text-xs font-extrabold text-[#0D4F3C] hover:underline"
                >
                  {invoiceDownloaded ? "Invoice Saved ✓" : "Download Invoice"}
                </button>
              </div>

              {/* Total Order Bill Details Card */}
              <section className="mx-4 bg-white rounded-2xl border border-[#E6E2D8] p-4 space-y-3 text-xs tabular-nums shadow-[0_4px_16px_-10px_rgba(20,28,24,0.1)]">
                <div className="flex items-center justify-between text-[#2D3B34] font-medium">
                  <span>Item Bill</span>
                  <span className="font-semibold text-[#141C18]">
                    ₹{selectedItemBill.toFixed(2)}
                  </span>
                </div>

                <div className="flex items-center justify-between text-[#2D3B34] font-medium">
                  <span>Delivery Fee</span>
                  <span className="font-semibold text-[#141C18]">
                    {selectedDeliveryFee === 0
                      ? "FREE"
                      : `₹${selectedDeliveryFee.toFixed(2)}`}
                  </span>
                </div>

                <div className="flex items-center justify-between text-[#2D3B34] font-medium">
                  <span>Handling Fee</span>
                  <span className="font-semibold text-[#141C18]">₹0.00</span>
                </div>

                {selectedDiscount > 0 && (
                  <div className="flex items-center justify-between text-[#0D4F3C] font-bold">
                    <span>Offer Discount</span>
                    <span>-₹{selectedDiscount.toFixed(2)}</span>
                  </div>
                )}

                <div className="pt-3 border-t border-[#F0ECE3] flex items-center justify-between text-sm font-extrabold text-[#141C18]">
                  <span>Grand Total</span>
                  <span>₹{Number(liveSelectedOrder.total_amount).toFixed(2)}</span>
                </div>
              </section>

              {/* Section Header: ORDER REVIEW */}
              <p className="px-4 pt-5 pb-2 text-[11px] font-extrabold uppercase tracking-wider text-[#5C6B63]">
                ORDER REVIEW
              </p>

              {/* Inline Review Card (So customer can always rate if they missed the popup) */}
              <section className="mx-4 bg-white rounded-2xl border border-[#E6E2D8] p-4 shadow-[0_4px_16px_-10px_rgba(20,28,24,0.1)]">
                {liveSelectedOrder.status !== "Delivered" ? (
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-extrabold text-[#141C18]">
                        Rate your fresh pack
                      </p>
                      <p className="text-[11px] font-medium text-[#5C6B63] mt-0.5">
                        Available once your order is delivered at your doorstep.
                      </p>
                    </div>
                    <Star className="w-4 h-4 text-[#8A9990] shrink-0" />
                  </div>
                ) : selectedOrderReview ? (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-extrabold text-[#141C18]">
                          Your feedback
                        </p>
                        <p className="text-[11px] font-semibold text-[#5C6B63] mt-0.5">
                          {RATING_LABELS[selectedOrderReview.rating] || "Submitted"}
                        </p>
                      </div>

                      <div className="flex items-center gap-0.5 text-[#0D4F3C]">
                        {[1, 2, 3, 4, 5].map((num) => (
                          <Star
                            key={num}
                            className={`w-4 h-4 ${
                              num <= selectedOrderReview.rating
                                ? "fill-current text-[#0D4F3C]"
                                : "fill-transparent text-[#8A9990]"
                            }`}
                            strokeWidth={1.7}
                          />
                        ))}
                      </div>
                    </div>

                    {selectedOrderReview.tags &&
                      selectedOrderReview.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          {selectedOrderReview.tags.map((tag) => (
                            <span
                              key={tag}
                              className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#F1F7F4] text-[#0D4F3C] border border-[#D4E7DD]"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}

                    {selectedOrderReview.comment && (
                      <p className="text-xs font-medium text-[#2D3B34] bg-[#F7F5EF] border border-[#ECE8DD] rounded-xl px-3 py-2 leading-relaxed">
                        &ldquo;{selectedOrderReview.comment}&rdquo;
                      </p>
                    )}
                  </div>
                ) : (
                  <form onSubmit={handleSubmitInlineReview} className="space-y-3.5">
                    <div>
                      <p className="text-xs font-extrabold text-[#141C18]">
                        How was your fresh pack?
                      </p>
                      <p className="text-[11px] font-medium text-[#5C6B63] mt-0.5">
                        Tap a star to share feedback with our prep kitchen.
                      </p>
                    </div>

                    <div className="flex items-center justify-between bg-[#F7F5EF] border border-[#ECE8DD] rounded-xl px-3.5 py-2.5">
                      <div className="flex items-center gap-1.5">
                        {[1, 2, 3, 4, 5].map((num) => {
                          const active = num <= draftRating;
                          return (
                            <motion.button
                              key={num}
                              type="button"
                              whileTap={{ scale: 0.85 }}
                              onClick={() => handleSelectInlineRating(num)}
                              aria-label={`Rate ${num} out of 5`}
                              className="p-0.5 focus:outline-none"
                            >
                              <Star
                                className={`w-6 h-6 transition-colors ${
                                  active
                                    ? "fill-current text-[#0D4F3C]"
                                    : "fill-transparent text-[#8A9990]"
                                }`}
                                strokeWidth={1.6}
                              />
                            </motion.button>
                          );
                        })}
                      </div>
                      <span className="text-[11px] font-bold text-[#5C6B63]">
                        {draftRating > 0 ? RATING_LABELS[draftRating] : "Select rating"}
                      </span>
                    </div>

                    {draftRating > 0 && (
                      <div className="space-y-3">
                        <div className="flex flex-wrap gap-1.5">
                          {inlineTags.map((tag) => {
                            const picked = draftTags.includes(tag);
                            return (
                              <button
                                key={tag}
                                type="button"
                                onClick={() => handleToggleInlineTag(tag)}
                                className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-colors ${
                                  picked
                                    ? "bg-[#0D4F3C] text-[#D9F99D] border-[#0D4F3C]"
                                    : "bg-[#F7F5EF] text-[#2D3B34] border-[#DCE3DD]"
                                }`}
                              >
                                {tag}
                              </button>
                            );
                          })}
                        </div>

                        <textarea
                          rows={2}
                          value={draftComment}
                          onChange={(e) => setDraftComment(e.target.value)}
                          maxLength={300}
                          placeholder="Add a short note for the kitchen (optional)"
                          className="w-full bg-[#F7F5EF] border border-[#E6E2D8] rounded-xl px-3 py-2 text-xs font-medium text-[#141C18] placeholder:text-[#7D8C84] resize-none focus:outline-none focus:border-[#0D4F3C]"
                        />

                        {reviewError && (
                          <p className="text-[11px] font-bold text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-1.5">
                            {reviewError}
                          </p>
                        )}

                        <motion.button
                          type="submit"
                          whileTap={{ scale: 0.97 }}
                          disabled={submittingReview}
                          className="w-full bg-[#0D4F3C] hover:bg-[#093B2C] disabled:bg-zinc-300 text-[#D9F99D] font-extrabold text-xs py-2.5 rounded-xl inline-flex items-center justify-center gap-1.5 transition-colors"
                        >
                          {submittingReview ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <span>Submit Review</span>
                          )}
                        </motion.button>
                      </div>
                    )}
                  </form>
                )}
              </section>

              {/* Bottom 1-Tap Reorder Action */}
              <div className="mx-4 mt-5">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={() => {
                    const ord = liveSelectedOrder;
                    setSelectedOrderId(null);
                    onReorderOrder(ord);
                  }}
                  className="w-full bg-[#0D4F3C] hover:bg-[#093B2C] text-[#D9F99D] font-extrabold text-xs py-3.5 rounded-2xl shadow-xs transition-colors"
                >
                  Order Again
                </motion.button>
              </div>
            </div>
          </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </main>
  );
}

export default memo(OrdersHistory);