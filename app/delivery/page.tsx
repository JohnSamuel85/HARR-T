"use client";

import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { playAdminNewOrderBeep, unlockAudio } from "@/lib/sound";
import {
  Bike,
  Phone,
  Navigation,
  CheckCircle2,
  MapPin,
  Clock,
  Scissors,
  RefreshCw,
  LogOut,
  Lock,
  Radio,
  AlertCircle,
  Loader2,
  PackageCheck,
  Power,
  BellRing,
  KeyRound,
  ShieldAlert,
  ShieldCheck,
  X,
  Check,
  Layers,
  History,
  Search,
  IndianRupee,
  Calendar,
} from "lucide-react";

interface PartnerSession {
  id: string;
  partner_code: string;
  name: string;
  phone: string;
  vehicle_no?: string | null;
  is_online: boolean;
  session_token: string;
}

interface DeliveryItem {
  product_name: string;
  weight_grams: number;
  cut_style: string;
  quantity: number;
  item_total?: number;
}

interface DeliveryOrder {
  id: string;
  created_at: string;
  delivered_at?: string | null;
  status: string;
  customer_name: string;
  customer_phone: string;
  flat_address: string;
  landmark?: string | null;
  delivery_slot: string;
  total_amount: number;
  distance_km?: number | null;
  is_same_area_addon?: boolean;
  drop_gap_km?: number | null;
  cooking_notes?: string | null;
  complimentary_item?: string | null;
  gps_lat?: number | null;
  gps_lng?: number | null;
  rider_id?: string | null;
  order_items?: DeliveryItem[];
}

interface DeliveredSummary {
  total_count: number;
  today_count: number;
  total_value: number;
  today_value: number;
}

const RIDER_SESSION_KEY = "prepit_partner_auth_session_v1";

function formatDeliveredDateTime(iso: string): string {
  const dt = new Date(iso);
  const datePart = dt.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  const timePart = dt
    .toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    })
    .toLowerCase();
  return `${datePart}, ${timePart}`;
}

export default function DeliveryPartnerPage() {
  const supabase = useMemo(() => createClient(), []);

  const [checkingRole, setCheckingRole] = useState(true);
  const [isAdminBlocked, setIsAdminBlocked] = useState(false);

  const [partnerCodeInput, setPartnerCodeInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  const [session, setSession] = useState<PartnerSession | null>(null);
  const [shopName, setShopName] = useState("Prepit Dark Store");
  const [togglingOnline, setTogglingOnline] = useState(false);

  const [activeTab, setActiveTab] = useState<"active" | "history">("active");

  const [myOrders, setMyOrders] = useState<DeliveryOrder[]>([]);
  const [openOrders, setOpenOrders] = useState<DeliveryOrder[]>([]);
  const [dismissedPopupIds, setDismissedPopupIds] = useState<Set<string>>(
    () => new Set()
  );
  const [loadingFeed, setLoadingFeed] = useState(false);
  const [claimNotice, setClaimNotice] = useState<string | null>(null);

  // Delivered History state
  const [deliveredOrders, setDeliveredOrders] = useState<DeliveryOrder[]>([]);
  const [deliveredSummary, setDeliveredSummary] = useState<DeliveredSummary>({
    total_count: 0,
    today_count: 0,
    total_value: 0,
    today_value: 0,
  });
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [historyFilter, setHistoryFilter] = useState<"all" | "today" | "7days">(
    "all"
  );
  const [historySearch, setHistorySearch] = useState("");

  const [gpsStatus, setGpsStatus] = useState<"idle" | "live" | "error">("idle");
  const [gpsAccuracy, setGpsAccuracy] = useState<number | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const [claimingOrderId, setClaimingOrderId] = useState<string | null>(null);
  const [startingOrderId, setStartingOrderId] = useState<string | null>(null);
  const [completingOrderId, setCompletingOrderId] = useState<string | null>(null);

  const [otpDrafts, setOtpDrafts] = useState<Record<string, string>>({});
  const [otpErrors, setOtpErrors] = useState<Record<string, string | null>>({});

  const knownOpenOrderIdsRef = useRef<Set<string> | null>(null);
  const latestCoordsRef = useRef<{ lat: number; lng: number } | null>(null);

  useEffect(() => {
    let cancelled = false;

    const verifyNotAdminAndRestoreSession = async () => {
      try {
        const { data: userData } = await supabase.auth.getUser();
        if (userData?.user) {
          const { data: adminFlag } = await supabase.rpc("is_admin");
          if (adminFlag && !cancelled) {
            setIsAdminBlocked(true);
            setCheckingRole(false);
            return;
          }
        }

        const rawSaved = localStorage.getItem(RIDER_SESSION_KEY);
        if (rawSaved && !cancelled) {
          const parsed = JSON.parse(rawSaved) as PartnerSession;
          if (parsed?.id && parsed?.session_token) {
            setSession(parsed);
          }
        }
      } catch {}

      if (!cancelled) {
        setCheckingRole(false);
      }
    };

    verifyNotAdminAndRestoreSession();
    return () => {
      cancelled = true;
    };
  }, [supabase]);

  const handleLogout = useCallback(() => {
    setSession(null);
    setMyOrders([]);
    setOpenOrders([]);
    setDeliveredOrders([]);
    setDeliveredSummary({
      total_count: 0,
      today_count: 0,
      total_value: 0,
      today_value: 0,
    });
    setDismissedPopupIds(new Set());
    setOtpDrafts({});
    setOtpErrors({});
    knownOpenOrderIdsRef.current = null;
    try {
      localStorage.removeItem(RIDER_SESSION_KEY);
    } catch {}
  }, []);

  const fetchDeliveredHistory = useCallback(
    async (silent = false) => {
      if (!session) return;
      if (!silent) setLoadingHistory(true);
      try {
        const { data, error } = await supabase.rpc("rider_get_delivered_orders", {
          p_partner_id: session.id,
          p_session_token: session.session_token,
        });

        if (error) {
          if (error.message?.toLowerCase().includes("session expired")) {
            handleLogout();
            setLoginError("Session expired. Please sign in again.");
          }
          return;
        }

        setDeliveredSummary({
          total_count: Number(data?.total_count ?? 0),
          today_count: Number(data?.today_count ?? 0),
          total_value: Number(data?.total_value ?? 0),
          today_value: Number(data?.today_value ?? 0),
        });
        setDeliveredOrders(
          Array.isArray(data?.orders) ? (data.orders as DeliveryOrder[]) : []
        );
      } finally {
        if (!silent) setLoadingHistory(false);
      }
    },
    [session, supabase, handleLogout]
  );

  const fetchFeed = useCallback(
    async (silent = false) => {
      if (!session) return;
      if (!silent) setLoadingFeed(true);
      try {
        const { data, error } = await supabase.rpc("rider_get_feed", {
          p_partner_id: session.id,
          p_session_token: session.session_token,
        });

        if (error) {
          if (error.message?.toLowerCase().includes("session expired")) {
            handleLogout();
            setLoginError("Session expired. Please sign in again.");
          }
          return;
        }

        if (data?.shop_name) {
          setShopName(`${data.shop_name} Dark Store`);
        }

        if (data?.partner) {
          setSession((prev) => {
            if (!prev) return null;
            const updated: PartnerSession = {
              ...prev,
              name: data.partner.name || prev.name,
              phone: data.partner.phone || prev.phone,
              vehicle_no: data.partner.vehicle_no ?? prev.vehicle_no,
              is_online: Boolean(data.partner.is_online),
            };
            try {
              localStorage.setItem(RIDER_SESSION_KEY, JSON.stringify(updated));
            } catch {}
            return updated;
          });
        }

        const nextMy = Array.isArray(data?.my_orders)
          ? (data.my_orders as DeliveryOrder[])
          : [];
        const nextOpen = Array.isArray(data?.open_orders)
          ? (data.open_orders as DeliveryOrder[])
          : [];

        if (knownOpenOrderIdsRef.current === null) {
          knownOpenOrderIdsRef.current = new Set(nextOpen.map((o) => o.id));
        } else {
          let hasNewBroadcast = false;
          for (const ord of nextOpen) {
            if (!knownOpenOrderIdsRef.current.has(ord.id)) {
              knownOpenOrderIdsRef.current.add(ord.id);
              hasNewBroadcast = true;
            }
          }
          if (hasNewBroadcast) {
            playAdminNewOrderBeep(false);
          }
        }

        const currentOpenIds = new Set(nextOpen.map((o) => o.id));
        setDismissedPopupIds((prev) => {
          const next = new Set<string>();
          prev.forEach((id) => {
            if (currentOpenIds.has(id)) next.add(id);
          });
          return next;
        });

        setMyOrders(nextMy);
        setOpenOrders(nextOpen);
      } finally {
        if (!silent) setLoadingFeed(false);
      }
    },
    [session, supabase, handleLogout]
  );

  useEffect(() => {
    if (!session) return;

    fetchFeed();
    fetchDeliveredHistory(true);

    const channel = supabase
      .channel(`delivery-partner-broadcast-${session.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "orders" },
        () => {
          fetchFeed(true);
        }
      )
      .subscribe();

    const interval = setInterval(() => {
      fetchFeed(true);
    }, 2500);

    return () => {
      clearInterval(interval);
      supabase.removeChannel(channel);
    };
  }, [session, supabase, fetchFeed, fetchDeliveredHistory]);

  useEffect(() => {
    if (session && activeTab === "history") {
      fetchDeliveredHistory();
    }
  }, [session, activeTab, fetchDeliveredHistory]);

  const popupOrder = useMemo(() => {
    if (!session?.is_online) return null;
    return openOrders.find((o) => !dismissedPopupIds.has(o.id)) || null;
  }, [session?.is_online, openOrders, dismissedPopupIds]);

  const outForDeliveryOrders = useMemo(
    () => myOrders.filter((o) => o.status === "Out for Delivery"),
    [myOrders]
  );

  const acceptedPackingOrders = useMemo(
    () => myOrders.filter((o) => o.status === "Cutting"),
    [myOrders]
  );

  const filteredDeliveredOrders = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate()
    );
    const startOf7Days = new Date(startOfToday);
    startOf7Days.setDate(startOf7Days.getDate() - 7);

    const q = historySearch.trim().toLowerCase().replace(/^#/, "");

    return deliveredOrders.filter((ord) => {
      const ts = new Date(ord.delivered_at || ord.created_at);
      if (historyFilter === "today" && ts < startOfToday) return false;
      if (historyFilter === "7days" && ts < startOf7Days) return false;

      if (!q) return true;
      return (
        ord.id.toLowerCase().includes(q) ||
        ord.customer_name.toLowerCase().includes(q) ||
        ord.flat_address.toLowerCase().includes(q) ||
        (ord.landmark || "").toLowerCase().includes(q)
      );
    });
  }, [deliveredOrders, historyFilter, historySearch]);

  const streamCurrentGps = useCallback(
    async (lat: number, lng: number) => {
      if (!session) return;
      await supabase.rpc("rider_stream_gps", {
        p_partner_id: session.id,
        p_session_token: session.session_token,
        p_lat: lat,
        p_lng: lng,
      });

      setLastSyncedAt(
        new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })
      );
    },
    [session, supabase]
  );

  useEffect(() => {
    if (!session || outForDeliveryOrders.length === 0) {
      setGpsStatus("idle");
      return;
    }

    if (!navigator.geolocation) {
      setGpsStatus("error");
      return;
    }

    let wakeLockSentinel: { release?: () => Promise<void> } | null = null;
    try {
      const navWake = navigator as Navigator & {
        wakeLock?: {
          request: (type: "screen") => Promise<{ release?: () => Promise<void> }>;
        };
      };
      navWake.wakeLock
        ?.request("screen")
        .then((s) => {
          wakeLockSentinel = s;
        })
        .catch(() => {});
    } catch {}

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        const acc =
          typeof pos.coords.accuracy === "number" &&
          Number.isFinite(pos.coords.accuracy)
            ? Math.round(pos.coords.accuracy)
            : null;

        latestCoordsRef.current = { lat, lng };
        setGpsAccuracy(acc);
        setGpsStatus("live");
        streamCurrentGps(lat, lng);
      },
      () => {
        setGpsStatus("error");
      },
      {
        enableHighAccuracy: true,
        maximumAge: 4000,
        timeout: 12000,
      }
    );

    const heartbeat = setInterval(() => {
      if (latestCoordsRef.current) {
        streamCurrentGps(
          latestCoordsRef.current.lat,
          latestCoordsRef.current.lng
        );
      }
    }, 4500);

    return () => {
      navigator.geolocation.clearWatch(watchId);
      clearInterval(heartbeat);
      if (wakeLockSentinel?.release) {
        wakeLockSentinel.release().catch(() => {});
      }
    };
  }, [session, outForDeliveryOrders.length, streamCurrentGps]);

  const handlePartnerLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    unlockAudio();
    setLoggingIn(true);
    setLoginError(null);

    try {
      const { data, error } = await supabase.rpc("rider_login", {
        p_partner_code: partnerCodeInput.trim(),
        p_password: passwordInput.trim(),
      });

      if (error) {
        setLoginError(error.message || "Invalid Partner ID or Password");
        return;
      }

      const newSession: PartnerSession = {
        id: data.id,
        partner_code: data.partner_code,
        name: data.name,
        phone: data.phone,
        vehicle_no: data.vehicle_no,
        is_online: true,
        session_token: data.session_token,
      };

      if (data.shop_name) {
        setShopName(`${data.shop_name} Dark Store`);
      }

      knownOpenOrderIdsRef.current = null;
      setSession(newSession);
      setPasswordInput("");
      try {
        localStorage.setItem(RIDER_SESSION_KEY, JSON.stringify(newSession));
      } catch {}
    } finally {
      setLoggingIn(false);
    }
  };

  const handleToggleOnline = async () => {
    if (!session) return;
    unlockAudio();
    const nextOnline = !session.is_online;
    setTogglingOnline(true);
    try {
      const { error } = await supabase.rpc("rider_set_online_status", {
        p_partner_id: session.id,
        p_session_token: session.session_token,
        p_is_online: nextOnline,
      });

      if (error) {
        alert(error.message);
        return;
      }

      const updated = { ...session, is_online: nextOnline };
      setSession(updated);
      try {
        localStorage.setItem(RIDER_SESSION_KEY, JSON.stringify(updated));
      } catch {}
      if (nextOnline) {
        fetchFeed(true);
      } else {
        setOpenOrders([]);
      }
    } finally {
      setTogglingOnline(false);
    }
  };

  const handleAcceptOrder = async (orderId: string) => {
    if (!session) return;
    unlockAudio();
    setClaimingOrderId(orderId);
    setClaimNotice(null);

    try {
      const { error } = await supabase.rpc("rider_claim_order", {
        p_partner_id: session.id,
        p_session_token: session.session_token,
        p_order_id: orderId,
      });

      if (error) {
        setClaimNotice(
          error.message || "Order was already accepted by another partner."
        );
        setTimeout(() => setClaimNotice(null), 4000);
      } else {
        setActiveTab("active");
      }

      await fetchFeed(true);
    } finally {
      setClaimingOrderId(null);
    }
  };

  const handleStartMovingOutForDelivery = async (order: DeliveryOrder) => {
    if (!session) return;
    unlockAudio();
    setStartingOrderId(order.id);

    const dispatchNow = async (lat: number | null, lng: number | null) => {
      try {
        const { error } = await supabase.rpc("rider_start_delivery", {
          p_partner_id: session.id,
          p_session_token: session.session_token,
          p_order_id: order.id,
          p_lat: lat,
          p_lng: lng,
        });
        if (error) {
          alert("Could not start delivery: " + error.message);
          return;
        }
        await fetchFeed(true);
      } finally {
        setStartingOrderId(null);
      }
    };

    if (latestCoordsRef.current) {
      await dispatchNow(
        latestCoordsRef.current.lat,
        latestCoordsRef.current.lng
      );
      return;
    }

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = Number(pos.coords.latitude.toFixed(6));
          const lng = Number(pos.coords.longitude.toFixed(6));
          latestCoordsRef.current = { lat, lng };
          dispatchNow(lat, lng);
        },
        () => {
          dispatchNow(null, null);
        },
        { enableHighAccuracy: true, timeout: 4000, maximumAge: 15000 }
      );
    } else {
      await dispatchNow(null, null);
    }
  };

  const handleVerifyAndDeliver = async (order: DeliveryOrder) => {
    if (!session) return;
    const enteredPin = (otpDrafts[order.id] || "").trim();

    if (enteredPin.length !== 4) {
      setOtpErrors((prev) => ({
        ...prev,
        [order.id]: "Please enter the customer's 4-digit Prep Code.",
      }));
      return;
    }

    setCompletingOrderId(order.id);
    setOtpErrors((prev) => ({ ...prev, [order.id]: null }));

    try {
      const { error } = await supabase.rpc("rider_mark_delivered", {
        p_partner_id: session.id,
        p_session_token: session.session_token,
        p_order_id: order.id,
        p_prep_code: enteredPin,
      });

      if (error) {
        setOtpErrors((prev) => ({
          ...prev,
          [order.id]:
            error.message || "Wrong Prep Code! Please ask the customer again.",
        }));
        return;
      }

      setOtpDrafts((prev) => {
        const next = { ...prev };
        delete next[order.id];
        return next;
      });
      setMyOrders((prev) => prev.filter((o) => o.id !== order.id));
      fetchDeliveredHistory(true);
    } finally {
      setCompletingOrderId(null);
    }
  };

  const buildNavigationUrl = (order: DeliveryOrder) => {
    if (
      typeof order.gps_lat === "number" &&
      typeof order.gps_lng === "number" &&
      Number.isFinite(order.gps_lat) &&
      Number.isFinite(order.gps_lng)
    ) {
      return `https://www.google.com/maps/dir/?api=1&destination=${order.gps_lat},${order.gps_lng}&travelmode=two-wheeler`;
    }
    const query = encodeURIComponent(
      `${order.flat_address}${order.landmark ? `, ${order.landmark}` : ""}`
    );
    return `https://www.google.com/maps/dir/?api=1&destination=${query}&travelmode=two-wheeler`;
  };

  if (checkingRole) {
    return (
      <div className="min-h-screen bg-[#F7F5EF] flex items-center justify-center">
        <Loader2 className="w-7 h-7 text-[#0D4F3C] animate-spin" />
      </div>
    );
  }

  if (isAdminBlocked) {
    return (
      <div className="min-h-screen bg-[#F7F5EF] flex items-center justify-center px-4">
        <div className="w-full max-w-sm bg-white rounded-[30px] border border-red-200 p-6 text-center shadow-xl space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-700 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="text-lg font-extrabold text-[#141C18]">
            Delivery Partners Only
          </h1>
          <p className="text-xs text-[#5C6B63] leading-relaxed">
            You are signed in as an <strong>Admin</strong> in this browser. Open <strong>/delivery</strong> on a delivery partner&apos;s phone using their Unique ID &amp; Password.
          </p>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="min-h-screen bg-[#F7F5EF] flex items-center justify-center px-4">
        <div className="w-full max-w-sm bg-white rounded-[30px] border border-[#E6E2D8] p-6 shadow-xl">
          <div className="w-12 h-12 rounded-2xl bg-[#0D4F3C] text-[#D9F99D] flex items-center justify-center mb-4">
            <Bike className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-extrabold text-[#141C18]">
            Delivery Partner Sign In
          </h1>
          <p className="text-xs text-[#5C6B63] mt-1">
            Enter the Unique Partner ID and Password provided by your Prepit Dark Store Admin.
          </p>

          <form onSubmit={handlePartnerLogin} className="mt-5 space-y-3">
            <div>
              <label className="text-[11px] font-extrabold uppercase text-[#5C6B63] block mb-1">
                Unique Partner ID
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-[#5C6B63] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  autoCapitalize="characters"
                  value={partnerCodeInput}
                  onChange={(e) => setPartnerCodeInput(e.target.value.toUpperCase())}
                  placeholder="e.g., RIDER01"
                  className="w-full bg-[#F7F5EF] border border-[#DCE3DD] rounded-2xl pl-10 pr-4 py-3 text-sm font-extrabold uppercase tracking-wider text-[#141C18] focus:outline-none focus:border-[#0D4F3C]"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] font-extrabold uppercase text-[#5C6B63] block mb-1">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#5C6B63] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full bg-[#F7F5EF] border border-[#DCE3DD] rounded-2xl pl-10 pr-4 py-3 text-sm font-extrabold text-[#141C18] focus:outline-none focus:border-[#0D4F3C]"
                />
              </div>
            </div>

            {loginError && (
              <p className="text-xs font-bold text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                {loginError}
              </p>
            )}

            <button
              type="submit"
              disabled={loggingIn}
              className="w-full bg-[#0D4F3C] hover:bg-[#093B2C] text-[#D9F99D] font-extrabold text-sm py-3.5 rounded-2xl flex items-center justify-center gap-2 transition-colors"
            >
              {loggingIn ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <span>Sign In to Delivery Shift</span>
              )}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F5EF] text-[#141C18] pb-24">
      {/* AUTOMATIC INCOMING ORDER POP-UP */}
      {popupOrder && (
        <div className="fixed inset-0 z-50 bg-[#141C18]/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150">
          <div className="bg-white w-full max-w-md rounded-[30px] border-2 border-[#0D4F3C] p-5 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-11 h-11 rounded-2xl bg-[#ECFCCB] border border-[#BEF264] text-[#0D4F3C] flex items-center justify-center shrink-0">
                  {popupOrder.is_same_area_addon ? (
                    <Layers className="w-6 h-6" />
                  ) : (
                    <BellRing className="w-6 h-6 animate-bounce" />
                  )}
                </div>
                <div>
                  <span
                    className={`inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full ${
                      popupOrder.is_same_area_addon
                        ? "bg-[#ECFCCB] text-[#0D4F3C] border border-[#BEF264]"
                        : "bg-[#0D4F3C] text-[#D9F99D]"
                    }`}
                  >
                    {popupOrder.is_same_area_addon
                      ? "Same-Area Club Order"
                      : "New Dark Store Order"}
                  </span>
                  <h2 className="font-extrabold text-lg text-[#141C18] mt-1">
                    #{popupOrder.id.slice(0, 8).toUpperCase()} • ₹{popupOrder.total_amount}
                  </h2>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  setDismissedPopupIds((prev) => new Set(prev).add(popupOrder.id))
                }
                aria-label="Minimize pop-up"
                className="p-2 rounded-full bg-[#F7F5EF] text-[#5C6B63]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {popupOrder.is_same_area_addon && (
              <div className="bg-[#ECFCCB]/70 border border-[#BEF264] rounded-xl px-3 py-2 text-[11px] font-extrabold text-[#0D4F3C]">
                {typeof popupOrder.drop_gap_km === "number"
                  ? `Only ${popupOrder.drop_gap_km} km from your current customer drop - club both in one trip!`
                  : "Same colony/landmark as your current drop -  club both in one trip!"}
              </div>
            )}

            <div className="bg-[#F7F5EF] rounded-2xl p-3.5 border border-[#ECE8DD] space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-[#141C18]">
                  {popupOrder.customer_name}
                </span>
                {typeof popupOrder.distance_km === "number" && popupOrder.distance_km > 0 && (
                  <span className="font-extrabold text-[#0D4F3C] bg-[#ECFCCB] px-2 py-0.5 rounded-full">
                    {popupOrder.distance_km.toFixed(1)} km from store
                  </span>
                )}
              </div>

              <p className="text-[#5C6B63] font-semibold flex items-start gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#0D4F3C] shrink-0 mt-0.5" />
                <span>
                  {popupOrder.flat_address}
                  {popupOrder.landmark ? `, ${popupOrder.landmark}` : ""}
                </span>
              </p>

              <p className="text-[#0D4F3C] font-bold flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>Slot: {popupOrder.delivery_slot}</span>
              </p>
            </div>

            <div className="text-xs space-y-1 px-1 max-h-28 overflow-y-auto">
              {(popupOrder.order_items || []).map((it, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between text-[#2D3B34] font-semibold"
                >
                  <span>
                    {it.quantity}× {it.product_name} (
                    {it.weight_grams >= 1000
                      ? `${it.weight_grams / 1000}kg`
                      : `${it.weight_grams}g`}
                    )
                  </span>
                  <span className="text-[11px] font-extrabold text-[#0D4F3C]">
                    {it.cut_style}
                  </span>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() =>
                  setDismissedPopupIds((prev) => new Set(prev).add(popupOrder.id))
                }
                className="col-span-1 bg-[#F7F5EF] hover:bg-[#EFECE4] text-[#5C6B63] font-extrabold text-xs py-3.5 rounded-2xl"
              >
                Skip
              </button>

              <button
                type="button"
                disabled={claimingOrderId === popupOrder.id}
                onClick={() => handleAcceptOrder(popupOrder.id)}
                className="col-span-2 bg-[#0D4F3C] hover:bg-[#093B2C] text-[#D9F99D] font-extrabold text-sm py-3.5 rounded-2xl flex items-center justify-center gap-2 shadow-md transition-colors"
              >
                {claimingOrderId === popupOrder.id ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Check className="w-4 h-4" />
                )}
                <span>
                  {popupOrder.is_same_area_addon
                    ? "Accept & Club Order"
                    : "Accept Order"}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Top Dark Store Bar */}
      <header className="sticky top-0 z-20 bg-[#0D4F3C] text-white px-4 py-3 border-b border-[#1E7E62]">
        <div className="max-w-lg mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-[#D9F99D] text-[#0D4F3C] flex items-center justify-center shrink-0">
              <Bike className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="font-extrabold text-sm tracking-tight truncate">
                  {session.name}
                </h1>
                <span className="font-mono text-[10px] font-extrabold bg-[#13664E] text-[#D9F99D] px-2 py-0.5 rounded-full">
                  {session.partner_code}
                </span>
              </div>
              <p className="text-[11px] text-[#D1FAE5] truncate">{shopName}</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                unlockAudio();
                playAdminNewOrderBeep(false);
              }}
              title="Test incoming order ring"
              className="p-2 rounded-full bg-[#13664E] text-[#D9F99D] border border-[#1E7E62]"
            >
              <BellRing className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                fetchFeed();
                fetchDeliveredHistory();
              }}
              title="Refresh"
              className="p-2 rounded-full bg-[#13664E] text-[#D9F99D] border border-[#1E7E62]"
            >
              <RefreshCw
                className={`w-4 h-4 ${
                  loadingFeed || loadingHistory ? "animate-spin" : ""
                }`}
              />
            </button>

            <button
              type="button"
              onClick={handleLogout}
              title="Sign Out"
              className="p-2 rounded-full bg-[#13664E] hover:bg-red-700 text-white border border-[#1E7E62]"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-lg mx-auto px-4 pt-4 space-y-4">
        {claimNotice && (
          <div className="bg-amber-50 border border-amber-300 text-amber-950 rounded-2xl px-4 py-2.5 text-xs font-extrabold text-center">
            {claimNotice}
          </div>
        )}

        {/* Online / Offline Duty Toggle */}
        <section className="bg-white rounded-2xl border border-[#E6E2D8] p-3.5 shadow-2xs">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span
                className={`w-3 h-3 rounded-full ${
                  session.is_online ? "bg-emerald-500 animate-pulse" : "bg-zinc-400"
                }`}
              />
              <div>
                <p className="font-extrabold text-xs text-[#141C18]">
                  {session.is_online
                    ? myOrders.length === 0
                      ? "ONLINE • Ready for Next Parcel"
                      : myOrders.length === 1
                      ? "1 Active Parcel • Same-Area Clubbing Only"
                      : "2 Clubbed Parcels Active • Deliver First"
                    : "OFFLINE • Not Receiving New Orders"}
                </p>
                <p className="text-[11px] text-[#5C6B63]">
                  {session.is_online
                    ? myOrders.length === 0
                      ? "Keep this screen open to receive new order pop-ups"
                      : myOrders.length === 1
                      ? "Orders in other areas go to other partners until you deliver"
                      : "Complete your current deliveries before accepting new orders"
                    : "Switch Online when ready at the dark store"}
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={togglingOnline}
              onClick={handleToggleOnline}
              className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-extrabold transition-colors ${
                session.is_online
                  ? "bg-[#ECFCCB] text-[#0D4F3C] border border-[#BEF264]"
                  : "bg-[#141C18] text-white"
              }`}
            >
              <Power className="w-3.5 h-3.5" />
              <span>{session.is_online ? "Online" : "Go Online"}</span>
            </button>
          </div>
        </section>

        {/* Active vs Delivered History Tab Switcher */}
        <div className="grid grid-cols-2 bg-[#ECE8DD] p-1 rounded-2xl border border-[#E2DDD2]">
          <button
            type="button"
            onClick={() => setActiveTab("active")}
            className={`py-2.5 px-3 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-all tabular-nums ${
              activeTab === "active"
                ? "bg-white text-[#141C18] shadow-xs"
                : "text-[#5C6B63]"
            }`}
          >
            <Bike className="w-4 h-4 text-[#0D4F3C]" />
            <span>Active ({myOrders.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("history")}
            className={`py-2.5 px-3 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-all tabular-nums ${
              activeTab === "history"
                ? "bg-white text-[#141C18] shadow-xs"
                : "text-[#5C6B63]"
            }`}
          >
            <History className="w-4 h-4 text-[#0D4F3C]" />
            <span>Delivered ({deliveredSummary.total_count})</span>
          </button>
        </div>

        {/* Live GPS Status Banner when moving */}
        {outForDeliveryOrders.length > 0 && (
          <div
            className={`rounded-2xl px-4 py-3 border flex items-center justify-between gap-3 ${
              gpsStatus === "live"
                ? "bg-[#ECFCCB] border-[#BEF264] text-[#0D4F3C]"
                : gpsStatus === "error"
                ? "bg-red-50 border-red-200 text-red-800"
                : "bg-white border-[#E6E2D8] text-[#141C18]"
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {gpsStatus === "error" ? (
                <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
              ) : (
                <Radio className="w-5 h-5 text-[#0D4F3C] animate-pulse shrink-0" />
              )}
              <div className="min-w-0">
                <p className="font-extrabold text-xs">
                  {gpsStatus === "live"
                    ? `Sharing Live Bike Location ${gpsAccuracy ? `(±${gpsAccuracy}m)` : ""}`
                    : gpsStatus === "error"
                    ? "Turn ON Phone Location (GPS) so customer sees your bike!"
                    : "Connecting live GPS signal..."}
                </p>
                {lastSyncedAt && (
                  <p className="text-[10px] font-semibold opacity-80">
                    Updated customer map at {lastSyncedAt}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 1: ACTIVE DELIVERIES */}
        {activeTab === "active" && (
          <div className="space-y-4">
            {/* Minimized Open Orders Banner */}
            {session.is_online && openOrders.length > 0 && !popupOrder && (
              <section className="bg-[#FFFBEB] border border-amber-300 rounded-2xl p-3.5 flex items-center justify-between gap-3">
                <div>
                  <p className="font-extrabold text-xs text-amber-950">
                    {openOrders[0]?.is_same_area_addon
                      ? "Same-Area Order Available to Club"
                      : `${openOrders.length} Unclaimed Order Waiting at Dark Store`}
                  </p>
                  <p className="text-[11px] text-amber-800">
                    Tap to accept before another partner claims it
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDismissedPopupIds(new Set())}
                  className="shrink-0 bg-[#0D4F3C] text-[#D9F99D] font-extrabold text-xs px-3.5 py-2 rounded-full"
                >
                  View Order
                </button>
              </section>
            )}

            {/* 1. OUT FOR DELIVERY */}
            {outForDeliveryOrders.length > 0 && (
              <section className="space-y-3">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#0D4F3C] flex items-center gap-1.5">
                  <Bike className="w-4 h-4" />
                  <span>Out for Delivery • Moving ({outForDeliveryOrders.length})</span>
                </h2>

                {outForDeliveryOrders.map((order) => {
                  const currentOtp = otpDrafts[order.id] || "";
                  const otpError = otpErrors[order.id];

                  return (
                    <article
                      key={order.id}
                      className="bg-white rounded-[26px] border-2 border-[#0D4F3C] p-4 shadow-md space-y-3.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="font-mono text-xs font-extrabold bg-[#0D4F3C] text-[#D9F99D] px-2.5 py-1 rounded-full">
                            #{order.id.slice(0, 8).toUpperCase()}
                          </span>
                          <h3 className="font-extrabold text-base text-[#141C18] mt-2">
                            {order.customer_name}
                          </h3>
                          <p className="text-xs font-semibold text-[#5C6B63] flex items-center gap-1 mt-0.5">
                            <Clock className="w-3.5 h-3.5 text-[#0D4F3C]" />
                            <span>{order.delivery_slot}</span>
                          </p>
                        </div>

                        <div className="text-right">
                          <span className="text-lg font-extrabold text-[#141C18]">
                            ₹{order.total_amount}
                          </span>
                          <span className="block text-[10px] font-extrabold text-[#0D4F3C] bg-[#ECFCCB] px-2 py-0.5 rounded-full mt-1">
                            LIVE GPS ON
                          </span>
                        </div>
                      </div>

                      <div className="bg-[#F7F5EF] rounded-2xl p-3 border border-[#ECE8DD] text-xs space-y-1">
                        <div className="flex items-start gap-2 font-bold text-[#141C18]">
                          <MapPin className="w-4 h-4 text-[#0D4F3C] shrink-0 mt-0.5" />
                          <span>
                            {order.flat_address}
                            {order.landmark ? `, ${order.landmark}` : ""}
                          </span>
                        </div>
                        {order.cooking_notes && (
                          <p className="text-[11px] font-bold text-[#0D4F3C] pl-6">
                            Note: {order.cooking_notes}
                          </p>
                        )}
                      </div>

                      <div className="text-xs space-y-1 px-1">
                        {(order.order_items || []).map((it, idx) => (
                          <div
                            key={idx}
                            className="flex items-center justify-between text-[#2D3B34] font-semibold"
                          >
                            <span>
                              {it.quantity}× {it.product_name} (
                              {it.weight_grams >= 1000
                                ? `${it.weight_grams / 1000}kg`
                                : `${it.weight_grams}g`}
                              )
                            </span>
                            <span className="text-[11px] text-[#0D4F3C] font-extrabold">
                              {it.cut_style}
                            </span>
                          </div>
                        ))}
                        {order.complimentary_item && (
                          <p className="text-[11px] font-extrabold text-[#0D4F3C] pt-1">
                            + Free Gift: {order.complimentary_item}
                          </p>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <a
                          href={buildNavigationUrl(order)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="bg-[#141C18] hover:bg-black text-white font-extrabold text-xs py-3 px-3 rounded-2xl flex items-center justify-center gap-1.5"
                        >
                          <Navigation className="w-4 h-4 text-[#D9F99D]" />
                          <span>Navigate Map</span>
                        </a>

                        <a
                          href={`tel:${order.customer_phone}`}
                          className="bg-[#F1F7F4] hover:bg-[#E2EFE8] text-[#0D4F3C] border border-[#CFE3D8] font-extrabold text-xs py-3 px-3 rounded-2xl flex items-center justify-center gap-1.5"
                        >
                          <Phone className="w-4 h-4" />
                          <span>Call Customer</span>
                        </a>
                      </div>

                      {/* 4-DIGIT PREP CODE VERIFICATION BOX */}
                      <div className="bg-[#F1F7F4] border border-[#CFE3D8] rounded-2xl p-3.5 space-y-2.5">
                        <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#0D4F3C]">
                          <ShieldCheck className="w-4 h-4 shrink-0" />
                          <span>Verify Customer&apos;s 4-Digit Prep Code</span>
                        </div>

                        <input
                          type="tel"
                          inputMode="numeric"
                          maxLength={4}
                          value={currentOtp}
                          onChange={(e) => {
                            const digitsOnly = e.target.value
                              .replace(/\D/g, "")
                              .slice(0, 4);
                            setOtpDrafts((prev) => ({
                              ...prev,
                              [order.id]: digitsOnly,
                            }));
                            if (otpErrors[order.id]) {
                              setOtpErrors((prev) => ({ ...prev, [order.id]: null }));
                            }
                          }}
                          placeholder="• • • •"
                          className="w-full bg-white border-2 border-[#CFE3D8] focus:border-[#0D4F3C] rounded-xl py-2.5 px-4 text-center font-mono text-xl font-extrabold tracking-[0.45em] text-[#141C18] placeholder:tracking-[0.3em] placeholder:text-[#9AA8A0] focus:outline-none"
                        />

                        {otpError && (
                          <p className="text-[11px] font-extrabold text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-1.5 text-center">
                            {otpError}
                          </p>
                        )}

                        <button
                          type="button"
                          disabled={
                            completingOrderId === order.id || currentOtp.length !== 4
                          }
                          onClick={() => handleVerifyAndDeliver(order)}
                          className="w-full bg-[#0D4F3C] hover:bg-[#093B2C] disabled:bg-zinc-300 disabled:text-zinc-500 text-[#D9F99D] font-extrabold text-xs py-3.5 rounded-xl flex items-center justify-center gap-2 shadow-sm transition-colors"
                        >
                          {completingOrderId === order.id ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <CheckCircle2 className="w-4 h-4" />
                          )}
                          <span>
                            {completingOrderId === order.id
                              ? "Verifying Prep Code..."
                              : "Verify Prep Code & Mark Delivered"}
                          </span>
                        </button>
                      </div>
                    </article>
                  );
                })}
              </section>
            )}

            {/* 2. ACCEPTED BY YOU — PACKING AT DARK STORE */}
            <section className="space-y-3">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#141C18] flex items-center gap-1.5">
                <Scissors className="w-4 h-4 text-[#0D4F3C]" />
                <span>
                  Your Accepted Orders • Packing at Dark Store (
                  {acceptedPackingOrders.length})
                </span>
              </h2>

              {acceptedPackingOrders.length === 0 &&
              outForDeliveryOrders.length === 0 ? (
                <div className="bg-white rounded-2xl border border-[#E6E2D8] p-7 text-center">
                  <PackageCheck className="w-8 h-8 text-[#0D4F3C] mx-auto mb-2 opacity-75" />
                  <p className="font-extrabold text-sm text-[#141C18]">
                    Ready at {shopName}
                  </p>
                  <p className="text-xs text-[#5C6B63] mt-1">
                    As soon as the kitchen starts chopping a new order, a pop-up alert will appear on your screen.
                  </p>
                </div>
              ) : (
                acceptedPackingOrders.map((order) => (
                  <article
                    key={order.id}
                    className="bg-white rounded-[26px] border-2 border-[#BEF264] p-4 shadow-sm space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-extrabold bg-[#ECFCCB] text-[#0D4F3C] px-2.5 py-1 rounded-full">
                            #{order.id.slice(0, 8).toUpperCase()}
                          </span>
                          <span className="text-[11px] font-extrabold text-[#0D4F3C]">
                            Accepted by You
                          </span>
                        </div>
                        <h3 className="font-extrabold text-base text-[#141C18] mt-2">
                          {order.customer_name}
                        </h3>
                        <p className="text-xs text-[#5C6B63] mt-0.5">
                          {order.flat_address}
                          {order.landmark ? `, ${order.landmark}` : ""}
                        </p>
                      </div>

                      <span className="text-base font-extrabold text-[#141C18]">
                        ₹{order.total_amount}
                      </span>
                    </div>

                    <div className="bg-[#F7F5EF] rounded-xl p-2.5 text-xs space-y-1">
                      {(order.order_items || []).map((it, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between font-semibold text-[#2D3B34]"
                        >
                          <span>
                            {it.quantity}× {it.product_name} (
                            {it.weight_grams >= 1000
                              ? `${it.weight_grams / 1000}kg`
                              : `${it.weight_grams}g`}
                            )
                          </span>
                          <span className="text-[11px] font-extrabold text-[#0D4F3C]">
                            {it.cut_style}
                          </span>
                        </div>
                      ))}
                    </div>

                    <button
                      type="button"
                      disabled={startingOrderId === order.id}
                      onClick={() => handleStartMovingOutForDelivery(order)}
                      className="w-full bg-[#0D4F3C] hover:bg-[#093B2C] disabled:bg-zinc-300 text-[#D9F99D] font-extrabold text-xs py-3.5 rounded-2xl flex items-center justify-center gap-2 shadow-sm transition-colors"
                    >
                      {startingOrderId === order.id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Bike className="w-4 h-4" />
                      )}
                      <span>Out for Delivery • Start Moving</span>
                    </button>
                  </article>
                ))
              )}
            </section>
          </div>
        )}

        {/* TAB 2: DELIVERED ORDERS HISTORY UP TO DATE */}
        {activeTab === "history" && (
          <div className="space-y-4">
            {/* Summary Metrics Strip */}
            <section className="grid grid-cols-3 gap-2.5 tabular-nums">
              <div className="bg-white rounded-2xl border border-[#E6E2D8] p-3 text-center">
                <p className="text-[10px] font-extrabold uppercase text-[#5C6B63]">
                  Today
                </p>
                <p className="text-xl font-extrabold text-[#0D4F3C] mt-1">
                  {deliveredSummary.today_count}
                </p>
                <p className="text-[10px] font-semibold text-[#5C6B63]">
                  ₹{deliveredSummary.today_value}
                </p>
              </div>

              <div className="bg-[#0D4F3C] text-white rounded-2xl p-3 text-center shadow-xs">
                <p className="text-[10px] font-extrabold uppercase text-[#D1FAE5]">
                  Total Drops
                </p>
                <p className="text-xl font-extrabold text-[#D9F99D] mt-1">
                  {deliveredSummary.total_count}
                </p>
                <p className="text-[10px] font-semibold text-[#D1FAE5]">
                  Up to date
                </p>
              </div>

              <div className="bg-white rounded-2xl border border-[#E6E2D8] p-3 text-center">
                <p className="text-[10px] font-extrabold uppercase text-[#5C6B63] inline-flex items-center gap-0.5">
                  <IndianRupee className="w-3 h-3" />
                  <span>Total Value</span>
                </p>
                <p className="text-lg font-extrabold text-[#141C18] mt-1">
                  ₹{deliveredSummary.total_value}
                </p>
                <p className="text-[10px] font-semibold text-[#5C6B63]">
                  All deliveries
                </p>
              </div>
            </section>

            {/* Filter Pills & Search */}
            <div className="space-y-2.5">
              <div className="flex items-center gap-2">
                {(
                  [
                    { id: "all", label: "All Time" },
                    { id: "today", label: "Today" },
                    { id: "7days", label: "Last 7 Days" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setHistoryFilter(tab.id)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold border transition-colors ${
                      historyFilter === tab.id
                        ? "bg-[#141C18] text-white border-[#141C18]"
                        : "bg-white text-[#5C6B63] border-[#E6E2D8]"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-[#5C6B63] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                  placeholder="Search by #Order ID, customer name, or colony..."
                  className="w-full bg-white border border-[#E6E2D8] rounded-2xl pl-10 pr-9 py-2.5 text-xs font-semibold text-[#141C18] placeholder:text-[#7D8C84] focus:outline-none focus:border-[#0D4F3C]"
                />
                {historySearch && (
                  <button
                    type="button"
                    onClick={() => setHistorySearch("")}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5C6B63]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Delivered Order Cards */}
            {loadingHistory ? (
              <div className="bg-white rounded-2xl border border-[#E6E2D8] p-8 flex items-center justify-center gap-2 text-xs font-bold text-[#5C6B63]">
                <Loader2 className="w-4 h-4 animate-spin text-[#0D4F3C]" />
                <span>Loading your delivered orders...</span>
              </div>
            ) : filteredDeliveredOrders.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[#E6E2D8] p-8 text-center space-y-1.5">
                <PackageCheck className="w-8 h-8 text-[#0D4F3C] mx-auto opacity-70" />
                <p className="font-extrabold text-sm text-[#141C18]">
                  No delivered orders found
                </p>
                <p className="text-xs text-[#5C6B63]">
                  Orders you complete with Prep Code verification will be listed here automatically.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredDeliveredOrders.map((order) => (
                  <article
                    key={order.id}
                    className="bg-white rounded-[24px] border border-[#E6E2D8] p-4 shadow-2xs space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-xs font-extrabold bg-[#F1F7F4] text-[#0D4F3C] border border-[#D4E7DD] px-2.5 py-0.5 rounded-full">
                            #{order.id.slice(0, 8).toUpperCase()}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[10px] font-extrabold bg-[#ECFCCB] text-[#0D4F3C] px-2 py-0.5 rounded-full">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Delivered</span>
                          </span>
                          {typeof order.distance_km === "number" &&
                            order.distance_km > 0 && (
                              <span className="text-[10px] font-bold text-[#5C6B63] tabular-nums">
                                • {order.distance_km.toFixed(1)} km
                              </span>
                            )}
                        </div>

                        <h3 className="font-extrabold text-sm text-[#141C18] mt-2">
                          {order.customer_name}
                        </h3>

                        <p className="text-[11px] font-semibold text-[#5C6B63] flex items-center gap-1 mt-0.5 tabular-nums">
                          <Calendar className="w-3 h-3 text-[#0D4F3C]" />
                          <span>
                            {formatDeliveredDateTime(
                              order.delivered_at || order.created_at
                            )}
                          </span>
                        </p>
                      </div>

                      <div className="text-right shrink-0 tabular-nums">
                        <span className="text-base font-extrabold text-[#141C18]">
                          ₹{order.total_amount}
                        </span>
                        <span className="block text-[10px] font-semibold text-[#5C6B63] mt-0.5">
                          {order.delivery_slot}
                        </span>
                      </div>
                    </div>

                    <div className="bg-[#F7F5EF] rounded-xl p-2.5 border border-[#ECE8DD] text-xs space-y-1">
                      <p className="font-semibold text-[#2D3B34] flex items-start gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#0D4F3C] shrink-0 mt-0.5" />
                        <span>
                          {order.flat_address}
                          {order.landmark ? `, ${order.landmark}` : ""}
                        </span>
                      </p>
                    </div>

                    <div className="text-xs space-y-1 px-0.5">
                      {(order.order_items || []).map((it, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between text-[#2D3B34] font-semibold"
                        >
                          <span>
                            {it.quantity}× {it.product_name} (
                            {it.weight_grams >= 1000
                              ? `${it.weight_grams / 1000}kg`
                              : `${it.weight_grams}g`}
                            )
                          </span>
                          <span className="text-[11px] font-extrabold text-[#0D4F3C]">
                            {it.cut_style}
                          </span>
                        </div>
                      ))}
                      {order.complimentary_item && (
                        <p className="text-[11px] font-extrabold text-[#0D4F3C] pt-0.5">
                          + Free Gift: {order.complimentary_item}
                        </p>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}