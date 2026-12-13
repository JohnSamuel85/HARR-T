"use client";

import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { User } from "@supabase/supabase-js";
import {
  ChevronDown,
  ArrowUpRight,
  Clock,
  Scissors,
  Bike,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Order } from "@/lib/types";
import { IOS_SPRING } from "@/lib/motion";
import OrderReviewSheet from "./OrderReviewSheet";

type LiveTrackableOrder = Order & {
  prep_code?: string | null;
  delivered_at?: string | null;
};

type ActiveOrderLookup = Record<string, LiveTrackableOrder>;
type StringFlagMap = Record<string, boolean>;

const DISMISSED_REVIEWS_KEY = "prepit_dismissed_reviews_v1";
const REVIEW_SYNC_EVENT = "prepit-order-reviewed";

const STAGE_INFO: Record<
  string,
  {
    title: string;
    subtitle: string;
    step: 1 | 2 | 3;
    icon: "clock" | "scissors" | "bike";
  }
> = {
  Received: {
    title: "Order confirmed",
    subtitle: "Queued at prep kitchen",
    step: 1,
    icon: "clock",
  },
  Cutting: {
    title: "Washing & chopping",
    subtitle: "RO-washed & freshly cut",
    step: 2,
    icon: "scissors",
  },
  "Out for Delivery": {
    title: "On the way",
    subtitle: "Heading to your doorstep",
    step: 3,
    icon: "bike",
  },
};

function readDismissedMap(): StringFlagMap {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(DISMISSED_REVIEWS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    const map: StringFlagMap = {};
    if (Array.isArray(parsed)) {
      parsed.forEach((id) => {
        if (typeof id === "string") map[id] = true;
      });
    }
    return map;
  } catch {
    return {};
  }
}

function saveDismissedId(orderId: string) {
  try {
    const current = readDismissedMap();
    current[orderId] = true;
    localStorage.setItem(
      DISMISSED_REVIEWS_KEY,
      JSON.stringify(Object.keys(current).slice(-60))
    );
  } catch {}
}

export default function ActiveOrdersDock({
  user,
  onOpenOrdersTab,
  hasCartBarAbove = false,
  hideDock = false,
}: {
  user: User | null;
  onOpenOrdersTab: () => void;
  hasCartBarAbove?: boolean;
  hideDock?: boolean;
}) {
  const supabase = useMemo(() => createClient(), []);
  const prevActiveRef = useRef<ActiveOrderLookup>({});
  const reviewedRef = useRef<StringFlagMap>({});
  const initialReviewCheckedRef = useRef(false);

  const [activeOrders, setActiveOrders] = useState<LiveTrackableOrder[]>([]);
  const [expanded, setExpanded] = useState(false);
  const [reviewOrder, setReviewOrder] = useState<LiveTrackableOrder | null>(null);

  const syncOrdersAndReviews = useCallback(async () => {
    if (!user) {
      setActiveOrders([]);
      setReviewOrder(null);
      return;
    }

    const [{ data: recentOrders }, { data: existingReviews }] = await Promise.all([
      supabase
        .from("orders")
        .select("*, order_items(*)")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(15),
      supabase
        .from("order_reviews")
        .select("order_id")
        .eq("user_id", user.id),
    ]);

    if (Array.isArray(existingReviews)) {
      const nextReviewed: StringFlagMap = {};
      existingReviews.forEach((r: { order_id: string }) => {
        if (r?.order_id) nextReviewed[r.order_id] = true;
      });
      reviewedRef.current = nextReviewed;
    }

    if (!Array.isArray(recentOrders)) return;

    const typed = recentOrders as LiveTrackableOrder[];
    const nextActive = typed.filter((o) => o.status !== "Delivered");
    const dismissed = readDismissedMap();

    // 1. Catch an order that just changed from active -> Delivered
    let newlyDelivered: LiveTrackableOrder | null = null;
    if (Object.keys(prevActiveRef.current).length > 0) {
      for (const ord of typed) {
        if (
          ord.status === "Delivered" &&
          Boolean(prevActiveRef.current[ord.id]) &&
          !reviewedRef.current[ord.id] &&
          !dismissed[ord.id]
        ) {
          newlyDelivered = ord;
          break;
        }
      }
    }

    // 2. On first open, catch a recently delivered order (within 12 hrs) not yet reviewed/ignored
    if (!newlyDelivered && !initialReviewCheckedRef.current) {
      initialReviewCheckedRef.current = true;
      const twelveHoursAgo = Date.now() - 12 * 60 * 60 * 1000;
      const candidate = typed.find((ord) => {
        if (ord.status !== "Delivered") return false;
        if (reviewedRef.current[ord.id] || dismissed[ord.id]) return false;
        const ts = new Date(ord.delivered_at || ord.created_at).getTime();
        return ts >= twelveHoursAgo;
      });
      if (candidate) {
        newlyDelivered = candidate;
      }
    }

    const nextLookup: ActiveOrderLookup = {};
    nextActive.forEach((o) => {
      nextLookup[o.id] = o;
    });
    prevActiveRef.current = nextLookup;

    setActiveOrders(nextActive);
    if (nextActive.length <= 1) {
      setExpanded(false);
    }

    if (newlyDelivered) {
      setReviewOrder((current) => current || newlyDelivered);
    }
  }, [supabase, user]);

  useEffect(() => {
    if (!user) {
      setActiveOrders([]);
      setReviewOrder(null);
      prevActiveRef.current = {};
      initialReviewCheckedRef.current = false;
      return;
    }

    syncOrdersAndReviews();

    const onExternalReviewed = (ev: Event) => {
      const orderId = (ev as CustomEvent<{ orderId?: string }>).detail?.orderId;
      if (orderId) {
        reviewedRef.current[orderId] = true;
        saveDismissedId(orderId);
        setReviewOrder((curr) => (curr?.id === orderId ? null : curr));
      }
    };
    window.addEventListener(REVIEW_SYNC_EVENT, onExternalReviewed);

    const channel = supabase
      .channel(`storefront-active-dock-${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "orders",
          filter: `user_id=eq.${user.id}`,
        },
        () => {
          syncOrdersAndReviews();
        }
      )
      .subscribe();

    const timer = setInterval(() => {
      syncOrdersAndReviews();
    }, 4000);

    return () => {
      window.removeEventListener(REVIEW_SYNC_EVENT, onExternalReviewed);
      clearInterval(timer);
      supabase.removeChannel(channel);
    };
  }, [user, supabase, syncOrdersAndReviews]);

  const primaryOrder = activeOrders[0] || null;
  const secondaryOrders = activeOrders.slice(1);
  const hasMultiple = activeOrders.length > 1;

  const renderStageIcon = (icon: "clock" | "scissors" | "bike") => {
    if (icon === "bike") return <Bike className="w-4 h-4" />;
    if (icon === "scissors") return <Scissors className="w-4 h-4" />;
    return <Clock className="w-4 h-4" />;
  };

  const renderProgressSegments = (step: 1 | 2 | 3) => (
    <div className="grid grid-cols-3 gap-1.5 mt-2">
      {[1, 2, 3].map((idx) => (
        <div
          key={idx}
          className="h-[3px] rounded-full bg-white/15 overflow-hidden"
        >
          {idx <= step && (
            <motion.div
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.4, ease: "easeOut" }}
              style={{ transformOrigin: "left" }}
              className={`h-full w-full rounded-full ${
                idx === step ? "bg-[#D9F99D]" : "bg-[#7EE8B8]"
              }`}
            />
          )}
        </div>
      ))}
    </div>
  );

  return (
    <>
      <AnimatePresence>
        {!hideDock && primaryOrder && (
          <motion.div
            initial={{ y: 36, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 36, opacity: 0 }}
            transition={IOS_SPRING}
            className={`fixed inset-x-0 z-[42] px-3.5 pointer-events-none transition-[bottom] duration-200 ${
              hasCartBarAbove
                ? "bottom-[calc(11.25rem+env(safe-area-inset-bottom))]"
                : "bottom-[calc(5rem+env(safe-area-inset-bottom))]"
            }`}
          >
            <div className="w-full max-w-[440px] mx-auto pointer-events-auto">
              <div className="rounded-[24px] bg-[#0D4F3C]/95 backdrop-blur-xl text-white border border-[#D9F99D]/25 shadow-[0_18px_40px_-10px_rgba(7,42,32,0.62)] overflow-hidden">
                {/* Primary Active Order Row */}
                {(() => {
                  const stage =
                    STAGE_INFO[primaryOrder.status] || STAGE_INFO.Received;
                  const prepCode =
                    primaryOrder.status === "Out for Delivery" &&
                    primaryOrder.prep_code
                      ? primaryOrder.prep_code.trim()
                      : null;

                  return (
                    <div className="px-3.5 py-3">
                      <div className="flex items-center justify-between gap-2.5">
                        <button
                          type="button"
                          onClick={onOpenOrdersTab}
                          className="flex items-center gap-3 min-w-0 flex-1 text-left"
                        >
                          <div className="w-9 h-9 rounded-full bg-[#13664E] border border-[#248569] text-[#D9F99D] flex items-center justify-center shrink-0">
                            {renderStageIcon(stage.icon)}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#D9F99D] animate-pulse shrink-0" />
                              <p className="font-extrabold text-[13px] tracking-tight text-white truncate">
                                {stage.title}
                              </p>
                              <span className="text-[10px] font-mono font-bold text-[#A7E3C7] shrink-0">
                                #{primaryOrder.id.slice(0, 6).toUpperCase()}
                              </span>
                            </div>

                            <p className="text-[11px] font-medium text-[#D1FAE5]/90 truncate">
                              {prepCode
                                ? `Prep Code ${prepCode} • Share at gate`
                                : stage.subtitle}
                            </p>
                          </div>
                        </button>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {hasMultiple && (
                            <button
                              type="button"
                              onClick={() => setExpanded((prev) => !prev)}
                              aria-expanded={expanded}
                              aria-label="List other active orders"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#13664E] hover:bg-[#1A7A5E] border border-[#248569] text-[11px] font-extrabold text-[#D9F99D] transition-colors tabular-nums"
                            >
                              <span>+{secondaryOrders.length}</span>
                              <ChevronDown
                                className={`w-3.5 h-3.5 transition-transform duration-200 ${
                                  expanded ? "rotate-180" : ""
                                }`}
                              />
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={onOpenOrdersTab}
                            aria-label="Track order"
                            className="w-8 h-8 rounded-full bg-[#D9F99D] text-[#0D4F3C] flex items-center justify-center hover:bg-[#ECFCCB] transition-colors"
                          >
                            <ArrowUpRight className="w-4 h-4" strokeWidth={2.4} />
                          </button>
                        </div>
                      </div>

                      {renderProgressSegments(stage.step)}
                    </div>
                  );
                })()}

                {/* Extra Active Orders List (shown only when >1 order is active) */}
                <AnimatePresence initial={false}>
                  {hasMultiple && expanded && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.22, ease: "easeInOut" }}
                      className="overflow-hidden border-t border-white/10 bg-[#0A3E2F]"
                    >
                      <div className="divide-y divide-white/10">
                        {secondaryOrders.map((ord) => {
                          const stage =
                            STAGE_INFO[ord.status] || STAGE_INFO.Received;
                          const prepCode =
                            ord.status === "Out for Delivery" && ord.prep_code
                              ? ord.prep_code.trim()
                              : null;

                          return (
                            <button
                              key={ord.id}
                              type="button"
                              onClick={onOpenOrdersTab}
                              className="w-full px-3.5 py-2.5 text-left hover:bg-white/5 transition-colors"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <span className="text-[#D9F99D] shrink-0">
                                    {renderStageIcon(stage.icon)}
                                  </span>
                                  <div className="min-w-0">
                                    <p className="text-xs font-extrabold text-white truncate">
                                      {stage.title}
                                      <span className="font-mono font-semibold text-[#A7E3C7] ml-1.5">
                                        #{ord.id.slice(0, 6).toUpperCase()}
                                      </span>
                                    </p>
                                    <p className="text-[10px] text-[#D1FAE5]/85 truncate">
                                      {prepCode
                                        ? `Prep Code ${prepCode}`
                                        : `${(ord.order_items || []).length} items • ₹${ord.total_amount}`}
                                    </p>
                                  </div>
                                </div>

                                <ArrowUpRight className="w-3.5 h-3.5 text-[#D9F99D] shrink-0" />
                              </div>

                              {renderProgressSegments(stage.step)}
                            </button>
                          );
                        })}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Post-Delivery Review Sheet */}
      <OrderReviewSheet
        order={reviewOrder}
        userId={user?.id || null}
        onDismiss={(orderId) => {
          saveDismissedId(orderId);
          setReviewOrder(null);
        }}
        onSubmitted={(orderId) => {
          reviewedRef.current[orderId] = true;
          saveDismissedId(orderId);
          window.dispatchEvent(
            new CustomEvent(REVIEW_SYNC_EVENT, { detail: { orderId } })
          );
          setReviewOrder(null);
        }}
      />
    </>
  );
}