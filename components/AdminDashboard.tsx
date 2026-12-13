"use client";

import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  LogOut,
  ShoppingBag,
  BarChart3,
  Package,
  Settings,
  MapPin,
  MessageCircle,
  Plus,
  Pencil,
  Trash2,
  Upload,
  Check,
  RefreshCw,
  Scissors,
  IndianRupee,
  TrendingUp,
  Loader2,
  X,
  ArrowRight,
  Zap,
  Sunrise,
  Moon,
  Eye,
  EyeOff,
  Calendar,
  ShieldCheck,
  Search,
  Phone,
  Clock,
  FileText,
  Volume2,
  VolumeX,
  BellRing,
  Siren,
  Gift,
  MessageSquare,
  Send,
  TicketPercent,
  AlertTriangle,
  ChevronDown,
  Navigation,
  Copy,
  ExternalLink,
  Truck,
  Bike,
  Radio,
  UserPlus,
  KeyRound,
  Star,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  buildPrepitOrderWhatsAppUrl,
  getStageActionLabel,
} from "@/lib/whatsapp";
import {
  Product,
  Order,
  StoreSettings,
  SupportTicket,
  SupportMessage,
} from "@/lib/types";
import {
  IOS_SPRING,
  IOS_SHEET_SPRING,
  IOS_PAGE_TRANSITION,
} from "@/lib/motion";
import {
  sanitizePlainText,
  extractAndSanitizeHttpsUrl,
  validateImageMagicBytes,
} from "@/lib/security";
import {
  playAdminNewOrderBeep,
  playLowStockAlarm,
  playAddChime,
  stopAdminAlerts,
  unlockAudio,
  isAudioReady,
} from "@/lib/sound";
import VeggieLoader from "./VeggieLoader";
import { VeggieIllustration } from "./VeggieArt";
import LowStockPanel, {
  LowStockItemSummary,
  buildLowStockList,
} from "./LowStockPanel";

interface DeliveryPartner {
  id: string;
  partner_code?: string | null;
  name: string;
  phone: string;
  vehicle_no?: string | null;
  is_online: boolean;
  is_active: boolean;
  last_assigned_at: string;
}

interface AdminOrderReview {
  id: string;
  order_id: string;
  user_id: string;
  rating: number;
  tags: string[];
  comment: string | null;
  created_at: string;
}

type ExtendedOrder = Order & {
  distance_km?: number | null;
  delivery_mode?: string | null;
  parcel_tracking_url?: string | null;
  gps_lat?: number | null;
  gps_lng?: number | null;
  rider_id?: string | null;
  rider_lat?: number | null;
  rider_lng?: number | null;
  rider_name?: string | null;
  rider_phone?: string | null;
};

type ExtendedStoreSettings = StoreSettings & {
  self_delivery_radius_km?: number;
  max_extended_radius_km?: number;
  parcel_base_fare?: number;
  parcel_per_km_rate?: number;
};

const LOW_STOCK_CACHE_KEY = "prepit_admin_low_stock_alert_v2";
const alertedLowStockById: Record<string, number> = {};
let pendingLowStockAlarm = false;

const DEFAULT_CUT_OPTIONS = [
  "Whole",
  "Fine Chop",
  "Slices",
  "Medium Cubes",
  "Peeled",
  "Peeled & Cubed",
];

const CATEGORY_OPTIONS = ["Daily Veggies", "Cut & Ready", "Combo Kits", "Add-ons"];

const RATING_LABELS: Record<number, string> = {
  1: "Needs attention",
  2: "Below expectations",
  3: "Decent",
  4: "Fresh & clean",
  5: "Spotless",
};

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

const STAGE_META: Record<
  string,
  {
    label: string;
    dot: string;
    badge: string;
    nextStatus?: string;
    nextLabel?: string;
    nextBtn: string;
  }
> = {
  Received: {
    label: "Needs Prep",
    dot: "bg-[#0D4F3C]",
    badge: "bg-[#ECFCCB] text-[#0D4F3C] border-[#BEF264]",
    nextStatus: "Cutting",
    nextLabel: "Start Chopping",
    nextBtn: "bg-[#0D4F3C] hover:bg-[#093B2C] text-[#D9F99D]",
  },
  Cutting: {
    label: "Chopping",
    dot: "bg-[#13664E]",
    badge: "bg-[#E8F4EE] text-[#0D4F3C] border-[#C5DFD2]",
    nextStatus: "Out for Delivery",
    nextLabel: "Dispatch Order",
    nextBtn: "bg-[#13664E] hover:bg-[#0D4F3C] text-white",
  },
  "Out for Delivery": {
    label: "Out for Delivery",
    dot: "bg-[#141C18]",
    badge: "bg-[#141C18] text-white border-[#141C18]",
    nextStatus: "Delivered",
    nextLabel: "Mark Delivered",
    nextBtn: "bg-[#0D4F3C] hover:bg-[#093B2C] text-[#D9F99D]",
  },
  Delivered: {
    label: "Delivered",
    dot: "bg-[#5C6B63]",
    badge: "bg-[#F4F1EA] text-[#5C6B63] border-[#E2DDD2]",
    nextBtn: "",
  },
};

type PriorityTier = "instant" | "morning" | "night";

function getOrderPriority(deliverySlot: string): {
  tier: PriorityTier;
  rank: number;
  label: string;
  badgeClass: string;
} {
  const slot = (deliverySlot || "").toLowerCase();
  if (slot.includes("express") || slot.includes("instant") || slot.includes("45")) {
    return {
      tier: "instant",
      rank: 1,
      label: "P1 • Express",
      badgeClass: "bg-[#ECFCCB] text-[#0D4F3C] border-[#BEF264]",
    };
  }
  if (slot.includes("morning") || slot.includes("7–9") || slot.includes("7-9")) {
    return {
      tier: "morning",
      rank: 2,
      label: "P2 • Morning",
      badgeClass: "bg-[#E8F4EE] text-[#13664E] border-[#C5DFD2]",
    };
  }
  return {
    tier: "night",
    rank: 3,
    label: "P3 • Evening",
    badgeClass: "bg-[#F4F1EA] text-[#5C6B63] border-[#E2DDD2]",
  };
}

function formatLocalDateInput(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatOrderDateTime(iso: string): string {
  const dt = new Date(iso);
  const datePart = dt.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  const timePart = dt.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
  return `${datePart}, ${timePart}`;
}

function matchesOrderSearch(order: Order, rawQuery: string): boolean {
  const q = rawQuery.trim().toLowerCase().replace(/^#/, "");
  if (!q) return true;

  const fullId = order.id.toLowerCase();
  const shortId = order.id.slice(0, 8).toLowerCase();
  const name = (order.customer_name || "").toLowerCase();
  const phone = (order.customer_phone || "").toLowerCase();

  return (
    fullId.includes(q) ||
    shortId.includes(q) ||
    name.includes(q) ||
    phone.includes(q)
  );
}

export default function AdminDashboard() {
  const supabase = useMemo(() => createClient(), []);
  const knownOrderIdsRef = useRef<Set<string> | null>(null);
  const adminMutedRef = useRef<boolean>(false);
  const adminChatBottomRef = useRef<HTMLDivElement | null>(null);
  const lastSyncedStockRef = useRef<Record<string, number>>({});

  const [authLoading, setAuthLoading] = useState(true);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockoutUntil, setLockoutUntil] = useState<number>(0);

  const [adminMuted, setAdminMuted] = useState(false);
  const [audioUnlocked, setAudioUnlocked] = useState(false);
  const [isLiveConnected, setIsLiveConnected] = useState(false);
  const [activeTab, setActiveTab] = useState<
    "orders" | "reviews" | "support" | "analytics" | "products" | "settings"
  >("orders");

  const [orders, setOrders] = useState<Order[]>([]);
  const [reviews, setReviews] = useState<AdminOrderReview[]>([]);
  const [reviewFilter, setReviewFilter] = useState<"all" | "5" | "4" | "low">("all");
  const [reviewSearch, setReviewSearch] = useState("");

  const [products, setProducts] = useState<Product[]>([]);
  const [deliveryPartners, setDeliveryPartners] = useState<DeliveryPartner[]>([]);
  const [productsLoaded, setProductsLoaded] = useState(false);
  const [cachedLowStock, setCachedLowStock] = useState<LowStockItemSummary[]>([]);
  const [isLowStockModalOpen, setIsLowStockModalOpen] = useState(false);

  const [settings, setSettings] = useState<ExtendedStoreSettings>({
    id: 1,
    shop_name: "Prepit",
    freshness_stamp: "Fresh Mandi Stock Arrived: Today, 6:15 AM",
    shop_lat: 17.4482,
    shop_lng: 78.5015,
    delivery_radius_km: 5,
    self_delivery_radius_km: 5,
    max_extended_radius_km: 15,
    parcel_base_fare: 30,
    parcel_per_km_rate: 10,
    free_delivery_min: 149,
    delivery_fee: 20,
    free_gift_enabled: true,
    free_gift_min_amount: 399,
    free_gift_item_name: "Fresh Coriander & Curry Leaves (100g)",
    referral_discount_percent: 20,
  });
  const [dataLoading, setDataLoading] = useState(false);

  const [newPartnerCode, setNewPartnerCode] = useState("");
  const [newPartnerPassword, setNewPartnerPassword] = useState("");
  const [newPartnerName, setNewPartnerName] = useState("");
  const [newPartnerPhone, setNewPartnerPhone] = useState("");
  const [newPartnerVehicle, setNewPartnerVehicle] = useState("");
  const [addingPartner, setAddingPartner] = useState(false);
  const [latestCreatedCreds, setLatestCreatedCreds] = useState<{
    name: string;
    phone: string;
    code: string;
    password: string;
  } | null>(null);
  const [copiedCreds, setCopiedCreds] = useState(false);

  const [trackingDrafts, setTrackingDrafts] = useState<Record<string, string>>({});
  const [savingTrackingId, setSavingTrackingId] = useState<string | null>(null);
  const [copiedDropId, setCopiedDropId] = useState<string | null>(null);
  const [whatsAppPromptOrder, setWhatsAppPromptOrder] = useState<{
    orderId: string;
    status: string;
  } | null>(null);

  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [ticketFilter, setTicketFilter] = useState<"Open" | "In Progress" | "Resolved" | "All">(
    "Open"
  );
  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(null);
  const [ticketMessages, setTicketMessages] = useState<SupportMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [adminReplyText, setAdminReplyText] = useState("");
  const [sendingAdminReply, setSendingAdminReply] = useState(false);

  const [orderView, setOrderView] = useState<"list" | "priority" | "cutting">("list");
  const [stageFilter, setStageFilter] = useState<string>("Received");
  const [priorityFilter, setPriorityFilter] = useState<"all" | PriorityTier>("all");
  const [orderSearch, setOrderSearch] = useState<string>("");

  const [dateRange, setDateRange] = useState<"today" | "yesterday" | "7days" | "custom" | "all">(
    "today"
  );
  const [customStartDate, setCustomStartDate] = useState<string>("");
  const [customEndDate, setCustomEndDate] = useState<string>("");
  const [todayTimestamp, setTodayTimestamp] = useState<number>(0);
  const [hideRevenue, setHideRevenue] = useState<boolean>(false);

  const [priceDrafts, setPriceDrafts] = useState<
    Record<string, { base: string; cut: string; stockKg: string; thresholdKg: string }>
  >({});
  const [savingBulkPrices, setSavingBulkPrices] = useState(false);

  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [formNameEn, setFormNameEn] = useState("");
  const [formNameLocal, setFormNameLocal] = useState("");
  const [formCategory, setFormCategory] = useState("Daily Veggies");
  const [formBasePrice, setFormBasePrice] = useState("");
  const [formCutCharge, setFormCutCharge] = useState("10");
  const [formStockKg, setFormStockKg] = useState("10");
  const [formThresholdKg, setFormThresholdKg] = useState("1.5");
  const [formCutStyles, setFormCutStyles] = useState<string[]>(["Whole", "Fine Chop", "Slices"]);
  const [formImageUrl, setFormImageUrl] = useState("");
  const [uploadingImage, setUploadingImage] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);

  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(LOW_STOCK_CACHE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setCachedLowStock(parsed as LowStockItemSummary[]);
        }
      }
    } catch {}
  }, []);

  useEffect(() => {
    adminMutedRef.current = adminMuted;
    if (adminMuted) {
      pendingLowStockAlarm = false;
      stopAdminAlerts();
    }
  }, [adminMuted]);

  useEffect(() => {
    const handleFirstInteraction = () => {
      const unlocked = unlockAudio();
      if (unlocked || isAudioReady()) {
        setAudioUnlocked(true);
        if (pendingLowStockAlarm) {
          pendingLowStockAlarm = false;
          playLowStockAlarm(adminMutedRef.current);
        }
      }
    };
    window.addEventListener("pointerdown", handleFirstInteraction);
    window.addEventListener("keydown", handleFirstInteraction);
    return () => {
      window.removeEventListener("pointerdown", handleFirstInteraction);
      window.removeEventListener("keydown", handleFirstInteraction);
    };
  }, []);

  const handleEnableAndTestSound = () => {
    unlockAudio();
    setAudioUnlocked(true);
    if (pendingLowStockAlarm) {
      pendingLowStockAlarm = false;
      playLowStockAlarm(false);
    } else {
      playAdminNewOrderBeep(false);
    }
  };

  const handleTestEmergencySiren = () => {
    unlockAudio();
    setAudioUnlocked(true);
    pendingLowStockAlarm = false;
    playLowStockAlarm(false);
  };

  const refreshStorefrontCache = useCallback(async () => {
    try {
      await fetch("/api/revalidate-menu", { method: "POST" });
    } catch {}
  }, []);

  const checkLowStockAndAlert = useCallback((productList: Product[]) => {
    let shouldSoundAlarm = false;
    const lowList = buildLowStockList(productList);
    const currentLowById: Record<string, number> = {};

    for (const item of lowList) {
      const currentKg = Number(item.stock_kg);
      currentLowById[item.id] = currentKg;

      const prevAlertedKg = alertedLowStockById[item.id];
      if (prevAlertedKg === undefined || currentKg < prevAlertedKg) {
        alertedLowStockById[item.id] = currentKg;
        shouldSoundAlarm = true;
      }
    }

    for (const id of Object.keys(alertedLowStockById)) {
      if (!(id in currentLowById)) {
        delete alertedLowStockById[id];
      }
    }

    try {
      if (lowList.length > 0) {
        localStorage.setItem(LOW_STOCK_CACHE_KEY, JSON.stringify(lowList));
      } else {
        localStorage.removeItem(LOW_STOCK_CACHE_KEY);
        pendingLowStockAlarm = false;
      }
    } catch {}
    setCachedLowStock(lowList);

    if (shouldSoundAlarm && !adminMutedRef.current) {
      if (isAudioReady() || unlockAudio()) {
        pendingLowStockAlarm = false;
        playLowStockAlarm(false);
      } else {
        pendingLowStockAlarm = true;
      }
    }
  }, []);

  const fetchAllData = useCallback(
    async (silent = false, forceStockSync = false) => {
      if (!silent) setDataLoading(true);
      try {
        const [
          { data: ordersData },
          { data: productsData },
          { data: settingsData },
          { data: ticketsData },
          { data: partnersData },
          { data: reviewsData },
        ] = await Promise.all([
          supabase
            .from("orders")
            .select("*, order_items(*)")
            .order("created_at", { ascending: false })
            .limit(5000),
          supabase.from("products").select("*").order("created_at", { ascending: true }),
          supabase.from("store_settings").select("*").eq("id", 1).single(),
          supabase
            .from("support_tickets")
            .select("*")
            .order("updated_at", { ascending: false })
            .limit(300),
          supabase
            .from("delivery_partners")
            .select("id, partner_code, name, phone, vehicle_no, is_online, is_active, last_assigned_at")
            .eq("is_active", true)
            .order("created_at", { ascending: true }),
          supabase
            .from("order_reviews")
            .select("*")
            .order("created_at", { ascending: false })
            .limit(500),
        ]);

        if (ordersData) {
          const typedOrders = ordersData as ExtendedOrder[];

          if (knownOrderIdsRef.current === null) {
            knownOrderIdsRef.current = new Set(typedOrders.map((o) => o.id));
          } else {
            let hasBrandNewOrder = false;
            typedOrders.forEach((o) => {
              if (!knownOrderIdsRef.current!.has(o.id)) {
                knownOrderIdsRef.current!.add(o.id);
                hasBrandNewOrder = true;
              }
            });

            if (hasBrandNewOrder) {
              playAdminNewOrderBeep(adminMutedRef.current);
            }
          }

          setOrders(typedOrders);
          setTrackingDrafts((prev) => {
            const next = { ...prev };
            for (const ord of typedOrders) {
              if (ord.parcel_tracking_url && !next[ord.id]) {
                next[ord.id] = ord.parcel_tracking_url;
              }
            }
            return next;
          });
        }

        if (Array.isArray(partnersData)) {
          setDeliveryPartners(partnersData as DeliveryPartner[]);
        }

        if (Array.isArray(reviewsData)) {
          setReviews(reviewsData as AdminOrderReview[]);
        }

        if (ticketsData) {
          const typedTickets = ticketsData as SupportTicket[];
          setTickets(typedTickets);
          setSelectedTicket((prev) =>
            prev ? typedTickets.find((t) => t.id === prev.id) || prev : null
          );
        }

        if (productsData) {
          const typedProducts = productsData as Product[];
          setProducts(typedProducts);
          setProductsLoaded(true);
          checkLowStockAndAlert(typedProducts);

          const prevSyncedMap = { ...lastSyncedStockRef.current };
          const nextSyncedMap: Record<string, number> = {};
          typedProducts.forEach((p) => {
            nextSyncedMap[p.id] = Number(p.stock_kg ?? 10);
          });
          lastSyncedStockRef.current = nextSyncedMap;

          setPriceDrafts((prevDrafts) => {
            if (!silent || Object.keys(prevDrafts).length === 0) {
              const drafts: Record<
                string,
                { base: string; cut: string; stockKg: string; thresholdKg: string }
              > = {};
              typedProducts.forEach((p) => {
                drafts[p.id] = {
                  base: String(p.base_price_250g),
                  cut: String(p.cutting_charge),
                  stockKg: String(nextSyncedMap[p.id]),
                  thresholdKg: String(p.low_stock_threshold_kg ?? 1.5),
                };
              });
              return drafts;
            }

            let changed = false;
            const nextDrafts = { ...prevDrafts };
            typedProducts.forEach((p) => {
              const serverStock = nextSyncedMap[p.id];
              const prevServerStock = prevSyncedMap[p.id];
              const serverStockStr = String(serverStock);

              if (!nextDrafts[p.id]) {
                changed = true;
                nextDrafts[p.id] = {
                  base: String(p.base_price_250g),
                  cut: String(p.cutting_charge),
                  stockKg: serverStockStr,
                  thresholdKg: String(p.low_stock_threshold_kg ?? 1.5),
                };
              } else if (
                (forceStockSync && nextDrafts[p.id].stockKg !== serverStockStr) ||
                prevServerStock !== serverStock
              ) {
                changed = true;
                nextDrafts[p.id] = {
                  ...nextDrafts[p.id],
                  stockKg: serverStockStr,
                };
              }
            });
            return changed ? nextDrafts : prevDrafts;
          });
        }

        if (settingsData && !silent) {
          setSettings((prev) => ({
            ...prev,
            ...(settingsData as ExtendedStoreSettings),
          }));
        }
      } finally {
        if (!silent) setDataLoading(false);
      }
    },
    [supabase, checkLowStockAndAlert]
  );

  const handleQuickRestock = async (productId: string, newStockKg: number) => {
    const cleanKg = Math.max(0, Number(newStockKg.toFixed(2)));
    const nextInStock = cleanKg > 0;
    lastSyncedStockRef.current[productId] = cleanKg;

    setProducts((prev) => {
      const updated = prev.map((p) =>
        p.id === productId
          ? { ...p, stock_kg: cleanKg, is_in_stock: nextInStock }
          : p
      );
      checkLowStockAndAlert(updated);
      return updated;
    });

    setPriceDrafts((prev) => {
      const existing = prev[productId];
      if (!existing) return prev;
      return {
        ...prev,
        [productId]: { ...existing, stockKg: String(cleanKg) },
      };
    });

    const { error } = await supabase
      .from("products")
      .update({
        stock_kg: cleanKg,
        is_in_stock: nextInStock,
      })
      .eq("id", productId);

    if (error) {
      alert("Could not update stock: " + error.message);
      await fetchAllData(true, true);
      return;
    }

    stopAdminAlerts();
    await Promise.all([fetchAllData(true, true), refreshStorefrontCache()]);
  };

  const fetchTicketMessages = useCallback(
    async (ticketId: string) => {
      try {
        const { data, error } = await supabase
          .from("support_messages")
          .select("*")
          .eq("ticket_id", ticketId)
          .order("created_at", { ascending: true });

        if (!error && Array.isArray(data)) {
          setTicketMessages(data as SupportMessage[]);
          setTimeout(() => {
            adminChatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
          }, 70);
        }
      } finally {
        setLoadingMessages(false);
      }
    },
    [supabase]
  );

  const handleOpenTicket = (ticket: SupportTicket) => {
    setSelectedTicket(ticket);
    setLoadingMessages(true);
    fetchTicketMessages(ticket.id);
  };

  const handleUpdateTicketStatus = async (ticketId: string, nextStatus: string) => {
    setTickets((prev) =>
      prev.map((t) => (t.id === ticketId ? { ...t, status: nextStatus } : t))
    );
    if (selectedTicket?.id === ticketId) {
      setSelectedTicket((prev) => (prev ? { ...prev, status: nextStatus } : null));
    }

    const { error } = await supabase
      .from("support_tickets")
      .update({ status: nextStatus, updated_at: new Date().toISOString() })
      .eq("id", ticketId);

    if (error) {
      alert("Could not update ticket status: " + error.message);
      fetchAllData(true);
    }
  };

  const handleSendAdminReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !adminReplyText.trim()) return;

    setSendingAdminReply(true);
    const text = sanitizePlainText(adminReplyText, 800);
    if (!text) {
      setSendingAdminReply(false);
      return;
    }
    setAdminReplyText("");

    try {
      const { error } = await supabase.from("support_messages").insert({
        id: crypto.randomUUID(),
        ticket_id: selectedTicket.id,
        sender_role: "admin",
        sender_name: "Prepit Support",
        message: text,
      });

      if (error) throw error;

      if (selectedTicket.status === "Open") {
        await handleUpdateTicketStatus(selectedTicket.id, "In Progress");
      } else {
        await supabase
          .from("support_tickets")
          .update({ updated_at: new Date().toISOString() })
          .eq("id", selectedTicket.id);
      }

      fetchTicketMessages(selectedTicket.id);
    } catch (err: unknown) {
      setAdminReplyText(text);
      alert(err instanceof Error ? err.message : "Could not send reply.");
    } finally {
      setSendingAdminReply(false);
    }
  };

  useEffect(() => {
    const now = Date.now();
    setTodayTimestamp(now);
    const todayStr = formatLocalDateInput(new Date(now));
    setCustomStartDate(todayStr);
    setCustomEndDate(todayStr);

    supabase.auth.getUser().then(async ({ data }) => {
      if (data.user) {
        const { data: isAdmin } = await supabase.rpc("is_admin");
        if (isAdmin) {
          setIsLoggedIn(true);
          fetchAllData();
        } else {
          await supabase.auth.signOut();
          setLoginError("Access denied: This account is not registered as an Admin.");
        }
      }
      setAuthLoading(false);
    });
  }, [supabase, fetchAllData]);

  useEffect(() => {
    if (!isLoggedIn) return;

    const channel = supabase
      .channel("admin-live-console-ios-v7")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "orders" },
        () => {
          setTimeout(() => fetchAllData(true), 350);
        }
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "orders" },
        () => {
          fetchAllData(true, true);
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "order_reviews" },
        () => {
          fetchAllData(true);
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "delivery_partners" },
        () => {
          fetchAllData(true);
        }
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "order_items" },
        () => {
          fetchAllData(true);
        }
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "products" },
        (payload) => {
          const updated = payload.new as Product;
          if (updated?.id) {
            const nextStock = Number(updated.stock_kg ?? 0);
            lastSyncedStockRef.current[updated.id] = nextStock;
            setProducts((prev) => {
              const next = prev.map((p) =>
                p.id === updated.id ? { ...p, ...updated } : p
              );
              checkLowStockAndAlert(next);
              return next;
            });
            setPriceDrafts((prev) =>
              prev[updated.id]
                ? {
                    ...prev,
                    [updated.id]: {
                      ...prev[updated.id],
                      stockKg: String(nextStock),
                    },
                  }
                : prev
            );
          }
          fetchAllData(true, true);
        }
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "products" },
        () => {
          fetchAllData(true, true);
        }
      )
      .on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table: "products" },
        () => {
          fetchAllData(true, true);
        }
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "support_tickets" },
        () => {
          playAddChime(adminMutedRef.current);
          fetchAllData(true);
        }
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "support_messages" },
        (payload) => {
          const msg = payload.new as SupportMessage;
          if (msg.sender_role === "customer") {
            playAddChime(adminMutedRef.current);
          }
          if (selectedTicket && msg.ticket_id === selectedTicket.id) {
            setTicketMessages((prev) =>
              prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]
            );
            setTimeout(() => {
              adminChatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
            }, 60);
          }
          fetchAllData(true);
        }
      )
      .subscribe((status) => {
        setIsLiveConnected(status === "SUBSCRIBED");
      });

    const fallbackInterval = setInterval(() => {
      fetchAllData(true);
    }, 3500);

    return () => {
      clearInterval(fallbackInterval);
      supabase.removeChannel(channel);
    };
  }, [isLoggedIn, supabase, fetchAllData, selectedTicket, checkLowStockAndAlert]);

  const persistentLowStockItems: LowStockItemSummary[] = useMemo(() => {
    if (productsLoaded) {
      return buildLowStockList(products);
    }
    return cachedLowStock;
  }, [productsLoaded, products, cachedLowStock]);

  useEffect(() => {
    if (persistentLowStockItems.length === 0 && isLowStockModalOpen) {
      setIsLowStockModalOpen(false);
    }
  }, [persistentLowStockItems.length, isLowStockModalOpen]);

  const sortedProductsForCatalog = useMemo(() => {
    return [...products].sort((a, b) => {
      const aLow = Number(a.stock_kg ?? 10) <= Number(a.low_stock_threshold_kg ?? 1.5);
      const bLow = Number(b.stock_kg ?? 10) <= Number(b.low_stock_threshold_kg ?? 1.5);
      if (aLow !== bLow) return aLow ? -1 : 1;
      return a.name_en.localeCompare(b.name_en);
    });
  }, [products]);

  const openTicketsCount = useMemo(
    () => tickets.filter((t) => t.status !== "Resolved").length,
    [tickets]
  );

  const filteredTickets = useMemo(() => {
    if (ticketFilter === "All") return tickets;
    return tickets.filter((t) => t.status === ticketFilter);
  }, [tickets, ticketFilter]);

  const ordersById = useMemo(() => {
    const map: Record<string, Order> = {};
    orders.forEach((o) => {
      map[o.id] = o;
    });
    return map;
  }, [orders]);

  const reviewsByOrderId = useMemo(() => {
    const map: Record<string, AdminOrderReview> = {};
    reviews.forEach((r) => {
      map[r.order_id] = r;
    });
    return map;
  }, [reviews]);

  const reviewStats = useMemo(() => {
    const total = reviews.length;
    if (total === 0) {
      return { total: 0, average: 0, fiveStar: 0, lowCount: 0 };
    }
    const sum = reviews.reduce((acc, r) => acc + Number(r.rating || 0), 0);
    const fiveStar = reviews.filter((r) => r.rating === 5).length;
    const lowCount = reviews.filter((r) => r.rating <= 3).length;
    return {
      total,
      average: Number((sum / total).toFixed(1)),
      fiveStar,
      lowCount,
    };
  }, [reviews]);

  const filteredReviews = useMemo(() => {
    const q = reviewSearch.trim().toLowerCase().replace(/^#/, "");
    return reviews.filter((rev) => {
      if (reviewFilter === "5" && rev.rating !== 5) return false;
      if (reviewFilter === "4" && rev.rating !== 4) return false;
      if (reviewFilter === "low" && rev.rating > 3) return false;

      if (!q) return true;
      const ord = ordersById[rev.order_id];
      const orderIdMatch = rev.order_id.toLowerCase().includes(q);
      const commentMatch = (rev.comment || "").toLowerCase().includes(q);
      const tagsMatch = (rev.tags || []).some((t) => t.toLowerCase().includes(q));
      const customerMatch = ord
        ? (ord.customer_name || "").toLowerCase().includes(q) ||
          (ord.customer_phone || "").toLowerCase().includes(q)
        : false;
      return orderIdMatch || commentMatch || tagsMatch || customerMatch;
    });
  }, [reviews, reviewFilter, reviewSearch, ordersById]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (Date.now() < lockoutUntil) {
      const secs = Math.ceil((lockoutUntil - Date.now()) / 1000);
      setLoginError(`Too many sign-in attempts. Please wait ${secs} seconds.`);
      return;
    }

    unlockAudio();
    setAudioUnlocked(true);
    setLoggingIn(true);
    setLoginError("");

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) {
      const nextAttempts = failedAttempts + 1;
      setFailedAttempts(nextAttempts);
      if (nextAttempts >= 5) {
        setLockoutUntil(Date.now() + 30_000);
        setFailedAttempts(0);
        setLoginError("Too many failed attempts. Locked for 30 seconds.");
      } else {
        setLoginError(error.message);
      }
      setLoggingIn(false);
      return;
    }

    const { data: isAdmin } = await supabase.rpc("is_admin");
    if (!isAdmin) {
      await supabase.auth.signOut();
      setLoginError("Access denied: This account is not registered as an Admin.");
      setLoggingIn(false);
      return;
    }

    setFailedAttempts(0);
    setIsLoggedIn(true);
    setLoggingIn(false);
    fetchAllData();
  };

  const handleLogout = async () => {
    stopAdminAlerts();
    pendingLowStockAlarm = false;
    for (const id of Object.keys(alertedLowStockById)) {
      delete alertedLowStockById[id];
    }
    knownOrderIdsRef.current = null;
    await supabase.auth.signOut();
    setIsLoggedIn(false);
  };

  const updateOrderStatus = async (orderId: string, newStatus: string) => {
    const previousOrders = orders;
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status: newStatus } : o))
    );
    setWhatsAppPromptOrder({ orderId, status: newStatus });

    const { error } = await supabase
      .from("orders")
      .update({ status: newStatus })
      .eq("id", orderId);

    if (error) {
      setOrders(previousOrders);
      alert("Could not update order status: " + error.message);
      return;
    }

    if (
      newStatus === "Cutting" ||
      newStatus === "Out for Delivery" ||
      newStatus === "Delivered"
    ) {
      await fetchAllData(true, true);
      refreshStorefrontCache();
    }
  };

  const handleCreatePartnerAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = sanitizePlainText(newPartnerCode, 24).toUpperCase();
    const cleanPassword = newPartnerPassword.trim();
    const cleanName = sanitizePlainText(newPartnerName, 60);
    const cleanPhone = sanitizePlainText(newPartnerPhone, 20);
    const cleanVehicle = sanitizePlainText(newPartnerVehicle, 30);

    if (!cleanCode || cleanPassword.length < 4 || !cleanName || !cleanPhone) {
      alert("Please fill Unique Partner ID, Password (min 4 chars), Name, and Phone.");
      return;
    }

    setAddingPartner(true);
    try {
      const { error } = await supabase.rpc("admin_create_delivery_partner", {
        p_partner_code: cleanCode,
        p_password: cleanPassword,
        p_name: cleanName,
        p_phone: cleanPhone,
        p_vehicle_no: cleanVehicle || null,
      });

      if (error) throw error;

      setLatestCreatedCreds({
        name: cleanName,
        phone: cleanPhone,
        code: cleanCode,
        password: cleanPassword,
      });
      setNewPartnerCode("");
      setNewPartnerPassword("");
      setNewPartnerName("");
      setNewPartnerPhone("");
      setNewPartnerVehicle("");
      await fetchAllData(true);
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Could not create partner account.");
    } finally {
      setAddingPartner(false);
    }
  };

  const handleResetPartnerPassword = async (partner: DeliveryPartner) => {
    const nextPass = prompt(
      `Enter a new password for ${partner.name} (${partner.partner_code || "Rider"}):`
    );
    if (!nextPass || nextPass.trim().length < 4) {
      if (nextPass !== null) alert("Password must be at least 4 characters.");
      return;
    }

    const { error } = await supabase.rpc("admin_reset_partner_password", {
      p_partner_id: partner.id,
      p_new_password: nextPass.trim(),
    });

    if (error) {
      alert("Could not reset password: " + error.message);
      return;
    }

    setLatestCreatedCreds({
      name: partner.name,
      phone: partner.phone,
      code: partner.partner_code || "",
      password: nextPass.trim(),
    });
    alert(`Password updated for ${partner.name}.`);
  };

  const handleRemoveDeliveryPartner = async (partner: DeliveryPartner) => {
    if (!confirm(`Deactivate and remove "${partner.name}"?`)) return;
    setDeliveryPartners((prev) => prev.filter((p) => p.id !== partner.id));
    await supabase
      .from("delivery_partners")
      .update({ is_active: false, is_online: false, session_token: null })
      .eq("id", partner.id);
  };

  const buildPartnerCredentialsMessage = (creds: {
    name: string;
    code: string;
    password: string;
  }) => {
    const loginUrl =
      typeof window !== "undefined"
        ? `${window.location.origin}/delivery`
        : "/delivery";
    return `Hi ${creds.name}, your Prepit Delivery Partner account is ready!\nLogin Link: ${loginUrl}\nUnique ID: ${creds.code}\nPassword: ${creds.password}`;
  };

  const buildPartnerWhatsAppCredentialsLink = (creds: {
    name: string;
    phone: string;
    code: string;
    password: string;
  }) => {
    const cleanPhone = creds.phone.replace(/\D/g, "");
    const phoneWithCode = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
    const msg = buildPartnerCredentialsMessage(creds);
    return phoneWithCode
      ? `https://wa.me/${phoneWithCode}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;
  };

  const buildKitchenToCustomerRouteUrl = (order: ExtendedOrder): string => {
    const origin = `${settings.shop_lat},${settings.shop_lng}`;
    const hasExactPin =
      typeof order.gps_lat === "number" &&
      typeof order.gps_lng === "number" &&
      Number.isFinite(order.gps_lat) &&
      Number.isFinite(order.gps_lng);

    const destination = hasExactPin
      ? `${order.gps_lat},${order.gps_lng}`
      : encodeURIComponent(`${order.flat_address}${order.landmark ? `, ${order.landmark}` : ""}`);

    return `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${destination}&travelmode=two-wheeler`;
  };

  const handleCopyDropDetails = (order: ExtendedOrder) => {
    const pinUrl =
      typeof order.gps_lat === "number" && typeof order.gps_lng === "number"
        ? `https://www.google.com/maps?q=${order.gps_lat},${order.gps_lng}`
        : "";
    const text = [
      `Drop Contact: ${order.customer_name} (${order.customer_phone})`,
      `Address: ${order.flat_address}${order.landmark ? `, ${order.landmark}` : ""}`,
      pinUrl ? `Location Pin: ${pinUrl}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    navigator.clipboard?.writeText(text);
    setCopiedDropId(order.id);
    setTimeout(() => setCopiedDropId(null), 2200);
  };

  const handleSaveAndDispatchParcel = async (order: ExtendedOrder) => {
    const rawDraft = trackingDrafts[order.id] ?? order.parcel_tracking_url ?? "";
    const cleanHttpsUrl = extractAndSanitizeHttpsUrl(rawDraft);

    if (!cleanHttpsUrl) {
      alert(
        "Please paste a valid HTTPS tracking link from Uber or Rapido (must start with https://)."
      );
      return;
    }

    setSavingTrackingId(order.id);
    try {
      const nextStatus =
        order.status === "Delivered" ? "Delivered" : "Out for Delivery";

      const { error } = await supabase
        .from("orders")
        .update({
          parcel_tracking_url: cleanHttpsUrl,
          status: nextStatus,
        })
        .eq("id", order.id);

      if (error) throw error;

      setTrackingDrafts((prev) => ({ ...prev, [order.id]: cleanHttpsUrl }));
      setOrders((prev) =>
        prev.map((o) =>
          o.id === order.id
            ? { ...o, parcel_tracking_url: cleanHttpsUrl, status: nextStatus }
            : o
        )
      );
      await fetchAllData(true, true);
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Could not save tracking link.");
    } finally {
      setSavingTrackingId(null);
    }
  };

  const stageCounts = useMemo(() => {
    return {
      Received: orders.filter((o) => o.status === "Received").length,
      Cutting: orders.filter((o) => o.status === "Cutting").length,
      "Out for Delivery": orders.filter((o) => o.status === "Out for Delivery").length,
      Delivered: orders.filter((o) => o.status === "Delivered").length,
      All: orders.length,
    };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const baseList =
      stageFilter === "All" ? orders : orders.filter((o) => o.status === stageFilter);

    if (!orderSearch.trim()) return baseList;
    return baseList.filter((o) => matchesOrderSearch(o, orderSearch));
  }, [orders, stageFilter, orderSearch]);

  const priorityOrdersAll = useMemo(() => {
    return orders
      .filter((o) => o.status !== "Delivered")
      .map((o) => ({
        order: o,
        priority: getOrderPriority(o.delivery_slot),
      }))
      .sort((a, b) => {
        if (a.priority.rank !== b.priority.rank) {
          return a.priority.rank - b.priority.rank;
        }
        return new Date(a.order.created_at).getTime() - new Date(b.order.created_at).getTime();
      });
  }, [orders]);

  const priorityCounts = useMemo(() => {
    return {
      all: priorityOrdersAll.length,
      instant: priorityOrdersAll.filter((x) => x.priority.tier === "instant").length,
      morning: priorityOrdersAll.filter((x) => x.priority.tier === "morning").length,
      night: priorityOrdersAll.filter((x) => x.priority.tier === "night").length,
    };
  }, [priorityOrdersAll]);

  const displayedPriorityOrders = useMemo(() => {
    const baseList =
      priorityFilter === "all"
        ? priorityOrdersAll
        : priorityOrdersAll.filter((x) => x.priority.tier === priorityFilter);

    if (!orderSearch.trim()) return baseList;
    return baseList.filter((x) => matchesOrderSearch(x.order, orderSearch));
  }, [priorityOrdersAll, priorityFilter, orderSearch]);

  const cuttingBatchList = useMemo(() => {
    const map = new Map<string, { name: string; cut: string; totalGrams: number }>();
    orders
      .filter((o) => o.status === "Received" || o.status === "Cutting")
      .forEach((order) => {
        order.order_items?.forEach((item) => {
          const key = `${item.product_name}__${item.cut_style}`;
          const existing = map.get(key);
          const grams = item.weight_grams * item.quantity;
          if (existing) {
            existing.totalGrams += grams;
          } else {
            map.set(key, {
              name: item.product_name,
              cut: item.cut_style,
              totalGrams: grams,
            });
          }
        });
      });
    return Array.from(map.values()).sort((a, b) => b.totalGrams - a.totalGrams);
  }, [orders]);

  const analytics = useMemo(() => {
    if (!todayTimestamp) {
      return { totalRevenue: 0, totalOrders: 0, deliveredCount: 0, topVeggies: [] };
    }

    const now = new Date(todayTimestamp);
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfYesterday = new Date(startOfToday);
    startOfYesterday.setDate(startOfYesterday.getDate() - 1);
    const startOf7Days = new Date(startOfToday);
    startOf7Days.setDate(startOf7Days.getDate() - 7);

    let customFrom: Date | null = null;
    let customTo: Date | null = null;
    if (dateRange === "custom" && customStartDate && customEndDate) {
      const [sy, sm, sd] = customStartDate.split("-").map(Number);
      const [ey, em, ed] = customEndDate.split("-").map(Number);
      if (sy && sm && sd) customFrom = new Date(sy, sm - 1, sd, 0, 0, 0, 0);
      if (ey && em && ed) customTo = new Date(ey, em - 1, ed, 23, 59, 59, 999);
    }

    const matchingOrders = orders.filter((o) => {
      const created = new Date(o.created_at);
      if (dateRange === "today") return created >= startOfToday;
      if (dateRange === "yesterday") return created >= startOfYesterday && created < startOfToday;
      if (dateRange === "7days") return created >= startOf7Days;
      if (dateRange === "custom" && customFrom && customTo) {
        return created >= customFrom && created <= customTo;
      }
      return true;
    });

    const totalRevenue = matchingOrders.reduce((sum, o) => sum + Number(o.total_amount), 0);
    const deliveredCount = matchingOrders.filter((o) => o.status === "Delivered").length;

    const veggieStats = new Map<
      string,
      { name: string; totalGrams: number; revenue: number; ordersCount: number }
    >();
    matchingOrders.forEach((o) => {
      o.order_items?.forEach((item) => {
        const prev = veggieStats.get(item.product_name);
        const grams = item.weight_grams * item.quantity;
        if (prev) {
          prev.totalGrams += grams;
          prev.revenue += Number(item.item_total);
          prev.ordersCount += item.quantity;
        } else {
          veggieStats.set(item.product_name, {
            name: item.product_name,
            totalGrams: grams,
            revenue: Number(item.item_total),
            ordersCount: item.quantity,
          });
        }
      });
    });

    const topVeggies = Array.from(veggieStats.values())
      .sort((a, b) => b.totalGrams - a.totalGrams)
      .slice(0, 6);

    return {
      totalRevenue,
      totalOrders: matchingOrders.length,
      deliveredCount,
      topVeggies,
    };
  }, [orders, dateRange, customStartDate, customEndDate, todayTimestamp]);

  const openAddProduct = () => {
    setEditingProduct(null);
    setFormNameEn("");
    setFormNameLocal("");
    setFormCategory("Daily Veggies");
    setFormBasePrice("");
    setFormCutCharge("10");
    setFormStockKg("10");
    setFormThresholdKg("1.5");
    setFormCutStyles(["Whole", "Fine Chop", "Slices"]);
    setFormImageUrl("");
    setIsProductModalOpen(true);
  };

  const openEditProduct = (product: Product) => {
    setEditingProduct(product);
    setFormNameEn(product.name_en);
    setFormNameLocal(product.name_local);
    setFormCategory(product.category);
    setFormBasePrice(String(product.base_price_250g));
    setFormCutCharge(String(product.cutting_charge));
    setFormStockKg(String(product.stock_kg ?? 10));
    setFormThresholdKg(String(product.low_stock_threshold_kg ?? 1.5));
    setFormCutStyles(product.cut_styles || ["Whole"]);
    setFormImageUrl(product.image_url || "");
    setIsProductModalOpen(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const safeExt = ALLOWED_IMAGE_TYPES[file.type];
    if (!safeExt) {
      alert("Invalid file type. Please upload only JPG, PNG, or WebP images.");
      e.target.value = "";
      return;
    }

    if (file.size > MAX_IMAGE_BYTES) {
      alert("Image is too large. Please upload a photo under 2 MB.");
      e.target.value = "";
      return;
    }

    const hasValidHeader = await validateImageMagicBytes(file);
    if (!hasValidHeader) {
      alert("Security check failed: File content does not match a valid image.");
      e.target.value = "";
      return;
    }

    setUploadingImage(true);
    try {
      const fileName = `${crypto.randomUUID()}.${safeExt}`;
      const { error: uploadErr } = await supabase.storage
        .from("product-images")
        .upload(fileName, file, {
          contentType: file.type,
          upsert: false,
        });

      if (uploadErr) throw uploadErr;

      const { data } = supabase.storage.from("product-images").getPublicUrl(fileName);
      setFormImageUrl(data.publicUrl);
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Image upload failed");
    } finally {
      setUploadingImage(false);
      e.target.value = "";
    }
  };

  const toggleFormCutStyle = (style: string) => {
    setFormCutStyles((prev) =>
      prev.includes(style) ? prev.filter((s) => s !== style) : [...prev, style]
    );
  };

  const saveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanNameEn = sanitizePlainText(formNameEn, 80);
    const cleanNameLocal = sanitizePlainText(formNameLocal, 80);
    if (!cleanNameEn || !formBasePrice) {
      alert("Please enter vegetable name and 250g price.");
      return;
    }
    setSavingProduct(true);
    try {
      const parsedStockKg = Math.max(0, Number(formStockKg || 0));
      const parsedThresholdKg = Math.max(0, Number(formThresholdKg || 1.5));
      const safeImg = formImageUrl.trim()
        ? extractAndSanitizeHttpsUrl(formImageUrl)
        : null;

      const payload = {
        name_en: cleanNameEn,
        name_local: cleanNameLocal || cleanNameEn,
        category: CATEGORY_OPTIONS.includes(formCategory) ? formCategory : "Daily Veggies",
        base_price_250g: Math.max(1, Number(formBasePrice)),
        cutting_charge: Math.max(0, Number(formCutCharge || 0)),
        stock_kg: parsedStockKg,
        low_stock_threshold_kg: parsedThresholdKg,
        is_in_stock: parsedStockKg > 0,
        cut_styles: formCutStyles.length > 0 ? formCutStyles : ["Whole"],
        image_url: safeImg,
      };

      if (editingProduct) {
        const { error } = await supabase
          .from("products")
          .update(payload)
          .eq("id", editingProduct.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("products").insert(payload);
        if (error) throw error;
      }

      setIsProductModalOpen(false);
      await Promise.all([fetchAllData(false, true), refreshStorefrontCache()]);
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Could not save item");
    } finally {
      setSavingProduct(false);
    }
  };

  const toggleProductStock = async (product: Product) => {
    const nextVal = !product.is_in_stock;
    setProducts((prev) =>
      prev.map((p) => (p.id === product.id ? { ...p, is_in_stock: nextVal } : p))
    );
    await supabase.from("products").update({ is_in_stock: nextVal }).eq("id", product.id);
    await refreshStorefrontCache();
  };

  const deleteProduct = async (product: Product) => {
    if (!confirm(`Delete "${product.name_en}" permanently?`)) return;
    setProducts((prev) => prev.filter((p) => p.id !== product.id));
    await supabase.from("products").delete().eq("id", product.id);
    await refreshStorefrontCache();
  };

  const saveAllMorningPricesAndStock = async () => {
    setSavingBulkPrices(true);
    try {
      const updates = products.map((p) => {
        const draft = priceDrafts[p.id];
        if (!draft) return Promise.resolve();
        const nextStockKg = Math.max(0, Number(draft.stockKg));
        return supabase
          .from("products")
          .update({
            base_price_250g: Math.max(1, Number(draft.base) || p.base_price_250g),
            cutting_charge: Math.max(0, Number(draft.cut) || 0),
            stock_kg: Number.isFinite(nextStockKg) ? nextStockKg : Number(p.stock_kg ?? 10),
            low_stock_threshold_kg:
              Math.max(0, Number(draft.thresholdKg)) || Number(p.low_stock_threshold_kg ?? 1.5),
            is_in_stock: nextStockKg > 0,
          })
          .eq("id", p.id);
      });
      await Promise.all(updates);
      stopAdminAlerts();
      await Promise.all([fetchAllData(false, true), refreshStorefrontCache()]);
      alert("Morning prices and KG stock updated live!");
    } finally {
      setSavingBulkPrices(false);
    }
  };

  const saveStoreSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const clampedReferral = Math.min(
        50,
        Math.max(5, Number(settings.referral_discount_percent ?? 20))
      );
      const selfRadius = Math.max(1, Number(settings.self_delivery_radius_km ?? 5));
      const maxRadius = Math.max(selfRadius, Number(settings.max_extended_radius_km ?? 15));

      const { error } = await supabase
        .from("store_settings")
        .update({
          shop_name: sanitizePlainText(settings.shop_name, 60) || "Prepit",
          freshness_stamp: sanitizePlainText(settings.freshness_stamp, 120),
          shop_lat: Number(settings.shop_lat),
          shop_lng: Number(settings.shop_lng),
          delivery_radius_km: selfRadius,
          self_delivery_radius_km: selfRadius,
          max_extended_radius_km: maxRadius,
          parcel_base_fare: Math.max(0, Number(settings.parcel_base_fare ?? 30)),
          parcel_per_km_rate: Math.max(0, Number(settings.parcel_per_km_rate ?? 10)),
          free_delivery_min: Math.max(0, Number(settings.free_delivery_min)),
          delivery_fee: Math.max(0, Number(settings.delivery_fee)),
          free_gift_enabled: Boolean(settings.free_gift_enabled),
          free_gift_min_amount: Math.max(50, Number(settings.free_gift_min_amount || 399)),
          free_gift_item_name:
            sanitizePlainText(settings.free_gift_item_name, 100) ||
            "Fresh Coriander & Curry Leaves (100g)",
          referral_discount_percent: clampedReferral,
          updated_at: new Date().toISOString(),
        })
        .eq("id", 1);

      if (error) throw error;
      setSettings((prev) => ({
        ...prev,
        self_delivery_radius_km: selfRadius,
        max_extended_radius_km: maxRadius,
        referral_discount_percent: clampedReferral,
      }));
      await refreshStorefrontCache();
      alert("Shop settings, delivery zones, gift & referral rules updated!");
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to save settings");
    } finally {
      setSavingSettings(false);
    }
  };

  const buildWhatsAppLink = (order: Order, overrideStatus?: string) => {
    const extOrder = order as ExtendedOrder;
    return buildPrepitOrderWhatsAppUrl(
      {
        id: extOrder.id,
        customer_name: extOrder.customer_name,
        customer_phone: extOrder.customer_phone,
        status: extOrder.status,
        total_amount: Number(extOrder.total_amount),
        delivery_slot: extOrder.delivery_slot,
        flat_address: extOrder.flat_address,
        landmark: extOrder.landmark,
        complimentary_item: extOrder.complimentary_item,
        parcel_tracking_url: extOrder.parcel_tracking_url,
        rider_name: extOrder.rider_name,
        rider_phone: extOrder.rider_phone,
        order_items: extOrder.order_items,
      },
      overrideStatus
    );
  };

  const buildReviewFollowUpWhatsApp = (order: Order, rev: AdminOrderReview) => {
    const cleanPhone = order.customer_phone.replace(/\D/g, "");
    const phoneWithCode = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
    const msg =
      rev.rating <= 3
        ? `Hi ${order.customer_name}, thank you for sharing your feedback on Prepit order #${order.id
            .slice(0, 8)
            .toUpperCase()}. We noticed your ${rev.rating}-star rating and want to make sure your next order is spotless. Could you tell us how we can make it right?`
        : `Hi ${order.customer_name}, thank you so much for the ${rev.rating}-star review on Prepit order #${order.id
            .slice(0, 8)
            .toUpperCase()}! Glad you liked our fresh cuts.`;
    return `https://wa.me/${phoneWithCode}?text=${encodeURIComponent(msg)}`;
  };

  const renderOrderCard = (
    order: Order,
    priorityMeta?: ReturnType<typeof getOrderPriority>
  ) => {
    const extOrder = order as ExtendedOrder;
    const meta = STAGE_META[order.status] || STAGE_META.Received;
    const isDelivered = order.status === "Delivered";
    const orderReview = reviewsByOrderId[order.id];
    const selfLimitKm = Number(settings.self_delivery_radius_km ?? 5);
    const isExtendedParcel =
      extOrder.delivery_mode === "extended" ||
      (typeof extOrder.distance_km === "number" && extOrder.distance_km > selfLimitKm);

    const routeUrl = buildKitchenToCustomerRouteUrl(extOrder);
    const safePinUrl = extOrder.maps_link
      ? extractAndSanitizeHttpsUrl(extOrder.maps_link)
      : null;
    const savedParcelUrl = extOrder.parcel_tracking_url
      ? extractAndSanitizeHttpsUrl(extOrder.parcel_tracking_url)
      : null;
    const draftUrlValue = trackingDrafts[order.id] ?? savedParcelUrl ?? "";

    const hasLiveRiderGps =
      typeof extOrder.rider_lat === "number" &&
      typeof extOrder.rider_lng === "number" &&
      Number.isFinite(extOrder.rider_lat) &&
      Number.isFinite(extOrder.rider_lng);

    return (
      <motion.article
        key={order.id}
        layout
        initial={{ opacity: 0, y: 10, scale: 0.99 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={IOS_SPRING}
        className={`bg-white rounded-[28px] border p-4 sm:p-5 shadow-[0_12px_32px_-14px_rgba(20,28,24,0.12)] transition-all ${
          isExtendedParcel && !isDelivered
            ? "border-amber-300"
            : "border-[#E8E4DA]"
        } ${isDelivered ? "opacity-90" : ""}`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-extrabold text-[#0D4F3C] bg-[#F1F7F4] border border-[#D4E7DD] px-3 py-1 rounded-full tabular-nums">
                #{order.id.slice(0, 8).toUpperCase()}
              </span>

              <span
                className={`inline-flex items-center gap-1.5 text-[11px] font-extrabold px-3 py-1 rounded-full border ${meta.badge}`}
              >
                <span className={`w-2 h-2 rounded-full ${meta.dot}`} />
                {meta.label}
              </span>

              {orderReview && (
                <span
                  className={`inline-flex items-center gap-1 text-[11px] font-extrabold px-2.5 py-1 rounded-full border tabular-nums ${
                    orderReview.rating <= 3
                      ? "bg-amber-50 text-amber-900 border-amber-300"
                      : "bg-[#ECFCCB] text-[#0D4F3C] border-[#BEF264]"
                  }`}
                >
                  <Star className="w-3 h-3 fill-current" />
                  <span>{orderReview.rating}/5</span>
                </span>
              )}

              {isExtendedParcel ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-extrabold px-3 py-1 rounded-full border bg-amber-50 text-amber-900 border-amber-300 tabular-nums">
                  <Truck className="w-3 h-3 text-amber-700" />
                  <span>
                    Parcel Zone
                    {typeof extOrder.distance_km === "number" && extOrder.distance_km > 0
                      ? ` • ${extOrder.distance_km.toFixed(1)} km`
                      : " (>5 km)"}
                  </span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[11px] font-extrabold px-3 py-1 rounded-full border bg-[#F7F5EF] text-[#5C6B63] border-[#E2DDD2] tabular-nums">
                  Self Delivery
                  {typeof extOrder.distance_km === "number" && extOrder.distance_km > 0
                    ? ` • ${extOrder.distance_km.toFixed(1)} km`
                    : ""}
                </span>
              )}

              {priorityMeta && (
                <span
                  className={`text-[11px] font-extrabold px-3 py-1 rounded-full border ${priorityMeta.badgeClass}`}
                >
                  {priorityMeta.label}
                </span>
              )}
            </div>

            <h3 className="font-extrabold text-base text-[#141C18] mt-3 tracking-tight">
              {order.customer_name}
            </h3>

            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-[#5C6B63] tabular-nums">
              <span className="inline-flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-[#0D4F3C]" />
                {order.customer_phone}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#0D4F3C]" />
                {order.delivery_slot}
              </span>
            </div>

            <a
              href={routeUrl}
              target="_blank"
              rel="noopener noreferrer"
              title="Open route from Kitchen to Customer on Google Maps"
              className="mt-1.5 inline-flex items-start gap-1.5 text-xs font-bold text-[#0D4F3C] hover:underline"
            >
              <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>
                {order.flat_address}
                {order.landmark ? ` • ${order.landmark}` : ""}
              </span>
              <ExternalLink className="w-3 h-3 shrink-0 mt-0.5 opacity-75" />
            </a>

            {order.cooking_notes && (
              <div className="mt-2.5 flex items-center gap-1.5 text-xs font-bold text-[#0D4F3C] bg-[#F1F7F4] border border-[#D4E7DD] rounded-full px-3.5 py-1.5 w-fit max-w-full">
                <FileText className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{order.cooking_notes}</span>
              </div>
            )}
          </div>

          <div className="text-right shrink-0 tabular-nums">
            <span className="text-xl font-extrabold text-[#141C18] tracking-tight">
              ₹{order.total_amount}
            </span>
            {Number(order.discount_amount ?? 0) > 0 && (
              <span className="block text-[10px] font-extrabold text-[#0D4F3C] bg-[#ECFCCB] px-2 py-0.5 rounded-full mt-1">
                -{order.discount_percent}% Ref (-₹{order.discount_amount})
              </span>
            )}
            <span className="block text-[11px] font-semibold text-[#5C6B63] mt-1">
              {formatOrderDateTime(order.created_at)}
            </span>
          </div>
        </div>

        <div className="mt-3.5 rounded-2xl bg-[#F7F5EF] border border-[#ECE8DD] px-3.5 py-2.5 divide-y divide-[#ECE8DD]">
          {order.order_items?.map((item, idx) => (
            <div
              key={idx}
              className="py-2 first:pt-0.5 last:pb-0.5 flex items-center justify-between gap-3 text-xs tabular-nums"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-mono font-extrabold text-[#0D4F3C] bg-white border border-[#E5E0D5] px-2 py-0.5 rounded-lg">
                  {item.quantity}×
                </span>
                <span className="font-bold text-[#141C18] truncate">
                  {item.product_name}
                </span>
                <span className="text-[#5C6B63] font-medium shrink-0">
                  {item.weight_grams >= 1000
                    ? `${item.weight_grams / 1000}kg`
                    : `${item.weight_grams}g`}
                </span>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <span className="px-2.5 py-0.5 rounded-full bg-[#ECFCCB] border border-[#BEF264] text-[#0D4F3C] font-extrabold text-[11px]">
                  {item.cut_style}
                </span>
                <span className="font-extrabold text-[#141C18] w-11 text-right">
                  ₹{item.item_total}
                </span>
              </div>
            </div>
          ))}

          {order.complimentary_item && (
            <div className="py-2 flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-1.5 text-[#0D4F3C] font-extrabold">
                <Gift className="w-3.5 h-3.5 shrink-0" />
                <span>Pack Free Gift: {order.complimentary_item}</span>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-[#0D4F3C] text-[#D9F99D] font-extrabold text-[10px]">
                FREE GIFT
              </span>
            </div>
          )}
        </div>

        {/* CUSTOMER REVIEW DISPLAY ON THIS PARTICULAR ORDER CARD */}
        {orderReview && (
          <div
            className={`mt-3.5 rounded-2xl border p-3.5 space-y-2 ${
              orderReview.rating <= 3
                ? "bg-amber-50/70 border-amber-200"
                : "bg-[#F1F7F4] border-[#CFE3D8]"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-0.5 text-[#0D4F3C]">
                  {[1, 2, 3, 4, 5].map((num) => (
                    <Star
                      key={num}
                      className={`w-3.5 h-3.5 ${
                        num <= orderReview.rating
                          ? "fill-current text-[#0D4F3C]"
                          : "fill-transparent text-[#8A9990]"
                      }`}
                    />
                  ))}
                </div>
                <span className="text-xs font-extrabold text-[#141C18]">
                  Customer Review • {RATING_LABELS[orderReview.rating] || `${orderReview.rating}/5`}
                </span>
              </div>

              <span className="text-[10px] font-semibold text-[#5C6B63] tabular-nums">
                {formatOrderDateTime(orderReview.created_at)}
              </span>
            </div>

            {orderReview.tags && orderReview.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {orderReview.tags.map((tag) => (
                  <span
                    key={tag}
                    className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-white text-[#0D4F3C] border border-[#CFE3D8]"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}

            {orderReview.comment && (
              <p className="text-xs font-semibold text-[#141C18] leading-relaxed">
                &ldquo;{orderReview.comment}&rdquo;
              </p>
            )}
          </div>
        )}

        {/* DELIVERY PARTNER ACCEPTANCE & LIVE GPS STATUS */}
        {!isDelivered && !isExtendedParcel && order.status !== "Received" && (
          <div className="mt-3.5 rounded-2xl bg-[#F1F7F4] border border-[#CFE3D8] p-3.5 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-full bg-[#0D4F3C] text-[#D9F99D] flex items-center justify-center shrink-0">
                <Bike className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-[#141C18] truncate">
                  {extOrder.rider_name
                    ? `Accepted by: ${extOrder.rider_name}${
                        extOrder.rider_phone ? ` (${extOrder.rider_phone})` : ""
                      }`
                    : "Pop-up sent to all Delivery Partners, Waiting for acceptance..."}
                </p>
                <p className="text-[11px] font-bold text-[#0D4F3C] flex items-center gap-1">
                  {order.status === "Out for Delivery" ? (
                    hasLiveRiderGps ? (
                      <>
                        <Radio className="w-3 h-3 animate-pulse" />
                        <span>Partner moving • Live GPS streaming to customer ✓</span>
                      </>
                    ) : (
                      <span>Out for delivery • Syncing partner GPS...</span>
                    )
                  ) : extOrder.rider_name ? (
                    <span>Partner confirmed • Ready for handoff at counter</span>
                  ) : (
                    <span>First partner to tap Accept claims this order</span>
                  )}
                </p>
              </div>
            </div>

            {extOrder.rider_phone && (
              <a
                href={`tel:${extOrder.rider_phone}`}
                className="inline-flex items-center gap-1 bg-white hover:bg-[#E8F4EE] text-[#0D4F3C] border border-[#CFE3D8] text-[11px] font-extrabold px-3 py-1.5 rounded-full"
              >
                <Phone className="w-3 h-3" />
                <span>Call Partner</span>
              </a>
            )}
          </div>
        )}

        {!isDelivered && (isExtendedParcel || Boolean(savedParcelUrl)) && (
          <div className="mt-3.5 rounded-2xl bg-[#FFFBEB] border border-amber-200 p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-950">
                <Truck className="w-4 h-4 text-amber-700 shrink-0" />
                <span>Uber / Rapido Parcel Dispatch</span>
              </div>

              <div className="flex items-center gap-1.5">
                <a
                  href={routeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 bg-white hover:bg-amber-100/70 text-[#141C18] border border-amber-300 text-[11px] font-extrabold px-3 py-1.5 rounded-full transition-colors"
                >
                  <Navigation className="w-3 h-3 text-[#0D4F3C]" />
                  <span>Route on Google Maps</span>
                </a>

                <button
                  type="button"
                  onClick={() => handleCopyDropDetails(extOrder)}
                  className="inline-flex items-center gap-1 bg-white hover:bg-amber-100/70 text-[#141C18] border border-amber-300 text-[11px] font-extrabold px-3 py-1.5 rounded-full transition-colors"
                >
                  {copiedDropId === order.id ? (
                    <>
                      <Check className="w-3 h-3 text-[#0D4F3C]" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3 text-[#5C6B63]" />
                      <span>Copy Drop</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <input
                type="text"
                value={draftUrlValue}
                onChange={(e) =>
                  setTrackingDrafts((prev) => ({
                    ...prev,
                    [order.id]: e.target.value,
                  }))
                }
                placeholder="Paste Uber / Rapido share message or https:// tracking link..."
                className="flex-1 bg-white border border-amber-300 rounded-xl px-3 py-2 text-xs font-semibold text-[#141C18] placeholder:text-[#7D8C84] focus:outline-none focus:border-[#0D4F3C]"
              />

              <motion.button
                type="button"
                whileTap={{ scale: 0.95 }}
                disabled={savingTrackingId === order.id || !draftUrlValue.trim()}
                onClick={() => handleSaveAndDispatchParcel(extOrder)}
                className="shrink-0 bg-[#0D4F3C] hover:bg-[#093B2C] disabled:bg-zinc-300 text-[#D9F99D] font-extrabold text-xs px-4 py-2 rounded-xl inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                {savingTrackingId === order.id ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Check className="w-3.5 h-3.5" />
                )}
                <span>{savedParcelUrl ? "Update Link" : "Save & Dispatch"}</span>
              </motion.button>
            </div>

            {savedParcelUrl && (
              <div className="flex items-center justify-between text-[11px] font-bold text-[#0D4F3C] pt-0.5">
                <span>Live tracking link active on customer screen ✓</span>
                <a
                  href={savedParcelUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 underline"
                >
                  <span>Preview Link</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            )}
          </div>
        )}

        {whatsAppPromptOrder?.orderId === order.id && (
          <div className="mt-3.5 rounded-2xl bg-[#ECFCCB] border border-[#BEF264] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-extrabold text-[#0D4F3C]">
              <MessageCircle className="w-4 h-4 shrink-0" />
              <span>
                Status updated to{" "}
                <span className="underline">
                  {STAGE_META[whatsAppPromptOrder.status]?.label || whatsAppPromptOrder.status}
                </span>{" "}
                — notify {order.customer_name.split(" ")[0]}?
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <a
                href={buildWhatsAppLink(order, whatsAppPromptOrder.status)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setWhatsAppPromptOrder(null)}
                className="inline-flex items-center gap-1.5 bg-[#0D4F3C] hover:bg-[#093B2C] text-[#D9F99D] text-xs font-extrabold px-3.5 py-1.5 rounded-full shadow-xs"
              >
                <Send className="w-3 h-3" />
                <span>{getStageActionLabel(whatsAppPromptOrder.status)}</span>
              </a>

              <button
                type="button"
                onClick={() => setWhatsAppPromptOrder(null)}
                aria-label="Dismiss WhatsApp prompt"
                className="p-1.5 rounded-full text-[#0D4F3C] hover:bg-[#D9F99D]/60"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        <div className="mt-3.5 pt-3 border-t border-[#F0ECE3] flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            {meta.nextStatus && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() => updateOrderStatus(order.id, meta.nextStatus!)}
                className={`inline-flex items-center gap-1.5 text-xs font-extrabold px-4 py-2 rounded-full shadow-[0_6px_16px_-4px_rgba(13,79,60,0.35)] transition-colors ${meta.nextBtn}`}
              >
                <span>{meta.nextLabel}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </motion.button>
            )}

            <div className="relative">
              <select
                value={order.status}
                onChange={(e) => updateOrderStatus(order.id, e.target.value)}
                aria-label="Change order stage"
                className="appearance-none bg-[#F7F5EF] hover:bg-[#EFECE4] border border-[#E2DDD2] text-[#141C18] text-xs font-bold pl-3.5 pr-8 py-2 rounded-full focus:outline-none focus:border-[#0D4F3C] cursor-pointer transition-colors"
              >
                <option value="Received">1. Needs Prep</option>
                <option value="Cutting">2. Chopping</option>
                <option value="Out for Delivery">3. Out for Delivery</option>
                <option value="Delivered">4. Delivered</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-[#5C6B63] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <a
              href={safePinUrl || routeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 bg-[#F7F5EF] hover:bg-[#E8F4EE] text-[#141C18] border border-[#E2DDD2] text-xs font-extrabold px-3.5 py-2 rounded-full transition-colors"
            >
              <MapPin className="w-3.5 h-3.5 text-[#0D4F3C]" />
              <span>Maps</span>
            </a>
            <a
              href={buildWhatsAppLink(order)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 bg-[#0D4F3C] hover:bg-[#093B2C] text-[#D9F99D] text-xs font-extrabold px-4 py-2 rounded-full shadow-xs transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>{getStageActionLabel(order.status)}</span>
            </a>
          </div>
        </div>
      </motion.article>
    );
  };

  if (authLoading) {
    return <VeggieLoader fullScreen label="Loading Prepit Kitchen Console..." />;
  }

  if (!isLoggedIn) {
    const isLocked = Date.now() < lockoutUntil;
    return (
      <div className="min-h-screen bg-[#F7F5EF] flex items-center justify-center px-4">
        <motion.div
          initial={{ opacity: 0, y: 16, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={IOS_SPRING}
          className="w-full max-w-sm bg-white rounded-[32px] p-7 border border-[#E8E4DA] shadow-[0_24px_48px_-16px_rgba(20,28,24,0.16)]"
        >
          <div className="w-12 h-12 rounded-2xl bg-[#0D4F3C] text-[#D9F99D] font-extrabold text-xl flex items-center justify-center mb-4 shadow-sm">
            P
          </div>
          <h1 className="text-xl font-extrabold text-[#141C18] tracking-tight">
            Prepit Kitchen Console
          </h1>
          <p className="text-xs text-[#5C6B63] mt-1 leading-relaxed">
            Sign in to manage live kitchen prep, KG inventory, and customer support.
          </p>

          <form onSubmit={handleLogin} className="mt-5 space-y-3">
            <input
              type="email"
              required
              autoComplete="email"
              placeholder="Admin Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-[#F7F5EF] border border-[#E2DDD2] rounded-2xl px-4 py-3 text-sm font-medium focus:outline-none focus:border-[#0D4F3C] focus:bg-white transition-colors"
            />
            <input
              type="password"
              required
              autoComplete="current-password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-[#F7F5EF] border border-[#E2DDD2] rounded-2xl px-4 py-3 text-sm font-medium focus:outline-none focus:border-[#0D4F3C] focus:bg-white transition-colors"
            />
            {loginError && (
              <p className="text-xs text-red-700 font-semibold bg-red-50 border border-red-200 px-3.5 py-2.5 rounded-2xl">
                {loginError}
              </p>
            )}
            <motion.button
              type="submit"
              whileTap={{ scale: 0.96 }}
              disabled={loggingIn || isLocked}
              className="w-full bg-[#0D4F3C] hover:bg-[#093B2C] disabled:bg-zinc-300 text-[#D9F99D] font-extrabold text-sm py-3.5 rounded-2xl shadow-[0_10px_24px_-8px_rgba(13,79,60,0.45)] transition-colors flex items-center justify-center gap-2"
            >
              {loggingIn ? <Loader2 className="w-4 h-4 animate-spin" /> : "Sign In to Console"}
            </motion.button>
          </form>
        </motion.div>
      </div>
    );
  }

  const activeOrdersCount = orders.filter((o) => o.status !== "Delivered").length;

  return (
    <div className="min-h-screen bg-[#F7F5EF] text-[#141C18] pb-24">
      <div className="sticky top-0 z-30">
        <header className="bg-[#0D4F3C] text-white px-4 py-3 border-b border-[#1E7E62]">
          <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-2xl bg-[#D9F99D] text-[#0D4F3C] font-extrabold text-sm flex items-center justify-center shadow-xs">
                P
              </div>
              <div className="flex items-center gap-2.5">
                <h1 className="font-extrabold text-sm sm:text-base tracking-tight">
                  {settings.shop_name || "Prepit"} Operations
                </h1>
                <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider bg-[#13664E] text-[#D9F99D] border border-[#1E7E62] px-2.5 py-0.5 rounded-full">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isLiveConnected ? "bg-[#D9F99D] animate-pulse" : "bg-[#ECFCCB]"
                    }`}
                  />
                  {isLiveConnected ? "Live" : "Sync"}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <motion.button
                type="button"
                whileTap={{ scale: 0.93 }}
                onClick={handleEnableAndTestSound}
                title="Test 5-second order ring"
                className={`inline-flex items-center gap-1.5 text-xs font-extrabold px-3 py-1.5 rounded-full border transition-colors ${
                  audioUnlocked
                    ? "bg-[#13664E] hover:bg-[#1E7E62] text-[#D9F99D] border-[#1E7E62]"
                    : "bg-[#D9F99D] text-[#0D4F3C] border-[#D9F99D]"
                }`}
              >
                <BellRing className="w-3.5 h-3.5" />
                <span>{audioUnlocked ? "Test Ring" : "Enable Sound"}</span>
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.93 }}
                onClick={handleTestEmergencySiren}
                title="Test 5-second low-stock emergency siren"
                className="hidden sm:inline-flex items-center gap-1.5 text-xs font-extrabold px-3 py-1.5 rounded-full border bg-[#13664E] hover:bg-[#1E7E62] text-[#D9F99D] border-[#1E7E62] transition-colors"
              >
                <Siren className="w-3.5 h-3.5" />
                <span>Test Siren</span>
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.9 }}
                onClick={() => {
                  unlockAudio();
                  setAudioUnlocked(true);
                  setAdminMuted((m) => !m);
                }}
                title={adminMuted ? "Unmute alerts" : "Mute alerts"}
                className="p-2 rounded-full bg-[#13664E] hover:bg-[#1E7E62] border border-[#1E7E62] text-[#D9F99D] transition-colors"
              >
                {adminMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.9 }}
                onClick={() => fetchAllData(false, true)}
                title="Refresh data"
                className="p-2 rounded-full bg-[#13664E] hover:bg-[#1E7E62] border border-[#1E7E62] text-[#D9F99D] transition-colors"
              >
                <RefreshCw className={`w-4 h-4 ${dataLoading ? "animate-spin" : ""}`} />
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.93 }}
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 text-xs font-extrabold bg-[#13664E] hover:bg-red-700 border border-[#1E7E62] text-white px-3 py-1.5 rounded-full transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Logout</span>
              </motion.button>
            </div>
          </div>
        </header>

        <LowStockPanel
          items={persistentLowStockItems}
          isOpen={isLowStockModalOpen}
          onOpen={() => setIsLowStockModalOpen(true)}
          onClose={() => setIsLowStockModalOpen(false)}
          onRestockItem={handleQuickRestock}
          onReplayAlarm={handleTestEmergencySiren}
          onStopAlarm={() => stopAdminAlerts()}
        />

        <nav className="bg-[#F7F5EF]/95 backdrop-blur-xl border-b border-[#E6E2D8] px-4 py-2.5">
          <div className="max-w-5xl mx-auto flex items-center gap-2 overflow-x-auto">
            {[
              { id: "orders", icon: ShoppingBag, label: `Orders (${activeOrdersCount})` },
              {
                id: "reviews",
                icon: Star,
                label: `Reviews (${reviews.length})`,
              },
              {
                id: "support",
                icon: MessageSquare,
                label: "Support",
                alertCount: openTicketsCount,
              },
              { id: "analytics", icon: BarChart3, label: "Revenue" },
              {
                id: "products",
                icon: Package,
                label: `Stock (${products.length})`,
                alertCount: persistentLowStockItems.length,
              },
              { id: "settings", icon: Settings, label: "Settings & Partners" },
            ].map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <motion.button
                  key={item.id}
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  onClick={() => setActiveTab(item.id as typeof activeTab)}
                  className={`relative inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-extrabold whitespace-nowrap transition-colors tabular-nums ${
                    active
                      ? "text-[#D9F99D]"
                      : "text-[#5C6B63] hover:text-[#141C18] hover:bg-white/70"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="admin-ios-main-pill"
                      transition={IOS_SPRING}
                      className="absolute inset-0 bg-[#0D4F3C] rounded-full shadow-[0_6px_14px_-4px_rgba(13,79,60,0.45)]"
                    />
                  )}
                  <span className="relative z-10 inline-flex items-center gap-1.5">
                    <Icon className="w-3.5 h-3.5" />
                    <span>{item.label}</span>
                    {item.alertCount ? (
                      <span
                        className={`text-[10px] font-extrabold px-1.5 py-0.2 rounded-full ${
                          active
                            ? "bg-[#D9F99D] text-[#0D4F3C]"
                            : "bg-[#DC2626] text-white"
                        }`}
                      >
                        {item.alertCount}
                      </span>
                    ) : null}
                  </span>
                </motion.button>
              );
            })}
          </div>
        </nav>
      </div>

      <main className="max-w-5xl mx-auto px-4 mt-5">
        {dataLoading ? (
          <VeggieLoader label="Syncing kitchen orders & KG stock..." />
        ) : (
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={IOS_PAGE_TRANSITION}
            >
              {activeTab === "orders" && (
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                    <div className="inline-flex bg-[#ECE8DD] p-1 rounded-2xl border border-[#E2DDD2]">
                      {[
                        { id: "list", label: "Stage Queue", icon: null },
                        {
                          id: "priority",
                          label: `Priority (${priorityCounts.all})`,
                          icon: Zap,
                        },
                        {
                          id: "cutting",
                          label: `Prep Sheet (${cuttingBatchList.length})`,
                          icon: Scissors,
                        },
                      ].map((mode) => {
                        const Icon = mode.icon;
                        const active = orderView === mode.id;
                        return (
                          <button
                            key={mode.id}
                            type="button"
                            onClick={() => setOrderView(mode.id as typeof orderView)}
                            className={`relative inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold transition-colors tabular-nums ${
                              active ? "text-[#141C18]" : "text-[#5C6B63] hover:text-[#141C18]"
                            }`}
                          >
                            {active && (
                              <motion.span
                                layoutId="admin-ios-order-view-thumb"
                                transition={IOS_SPRING}
                                className="absolute inset-0 bg-white rounded-xl shadow-[0_2px_8px_rgba(20,28,24,0.08)]"
                              />
                            )}
                            <span className="relative z-10 inline-flex items-center gap-1.5">
                              {Icon && (
                                <Icon
                                  className={`w-3.5 h-3.5 ${
                                    active ? "text-[#0D4F3C]" : ""
                                  }`}
                                />
                              )}
                              <span>{mode.label}</span>
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {orderView !== "cutting" && (
                      <div className="relative flex-1 min-w-[230px] max-w-xs">
                        <Search className="w-3.5 h-3.5 text-[#5C6B63] absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={orderSearch}
                          onChange={(e) => setOrderSearch(e.target.value)}
                          placeholder="Search #ID, name, or phone..."
                          className="w-full bg-white border border-[#E2DDD2] rounded-full pl-9 pr-9 py-2 text-xs font-semibold text-[#141C18] placeholder:text-[#7D8C84] shadow-[0_4px_14px_-6px_rgba(20,28,24,0.1)] focus:outline-none focus:border-[#0D4F3C]"
                        />
                        {orderSearch && (
                          <button
                            type="button"
                            onClick={() => setOrderSearch("")}
                            aria-label="Clear search"
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5C6B63] hover:text-[#141C18]"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  <AnimatePresence mode="wait">
                    {orderView === "list" && (
                      <motion.div
                        key="order-list-view"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={IOS_PAGE_TRANSITION}
                      >
                        <div className="flex items-center gap-2 overflow-x-auto pb-4 tabular-nums">
                          {[
                            { id: "Received", label: "Needs Prep" },
                            { id: "Cutting", label: "Chopping" },
                            { id: "Out for Delivery", label: "Out for Delivery" },
                            { id: "Delivered", label: "Delivered" },
                            { id: "All", label: "All Orders" },
                          ].map((tab) => {
                            const count = stageCounts[tab.id as keyof typeof stageCounts] || 0;
                            const isActive = stageFilter === tab.id;
                            return (
                              <motion.button
                                key={tab.id}
                                type="button"
                                whileTap={{ scale: 0.94 }}
                                onClick={() => setStageFilter(tab.id)}
                                className={`relative inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-extrabold whitespace-nowrap transition-colors ${
                                  isActive
                                    ? "text-white"
                                    : "bg-white text-[#5C6B63] border border-[#E6E2D8] hover:text-[#141C18]"
                                }`}
                              >
                                {isActive && (
                                  <motion.span
                                    layoutId="admin-ios-stage-pill"
                                    transition={IOS_SPRING}
                                    className="absolute inset-0 bg-[#141C18] rounded-full shadow-xs"
                                  />
                                )}
                                <span className="relative z-10">{tab.label}</span>
                                <span
                                  className={`relative z-10 text-[11px] font-extrabold px-2 py-0.2 rounded-full transition-colors ${
                                    isActive
                                      ? "bg-[#D9F99D] text-[#0D4F3C]"
                                      : "bg-[#F2EFE8] text-[#2D3B34]"
                                  }`}
                                >
                                  {count}
                                </span>
                              </motion.button>
                            );
                          })}
                        </div>

                        {filteredOrders.length === 0 ? (
                          <div className="bg-white rounded-[28px] py-14 px-4 text-center border border-[#E8E4DA] shadow-xs">
                            <p className="text-sm font-extrabold text-[#141C18]">
                              {orderSearch.trim()
                                ? `No orders matching "${orderSearch.trim()}"`
                                : `No orders in "${
                                    stageFilter === "Received" ? "Needs Prep" : stageFilter
                                  }"`}
                            </p>
                            <p className="text-xs text-[#5C6B63] mt-1">
                              {orderSearch.trim()
                                ? "Check the Order ID or clear your search filter."
                                : "New orders appear here automatically with a 5-second kitchen ring."}
                            </p>
                          </div>
                        ) : (
                          <div className="space-y-4">
                            {filteredOrders.map((order) => renderOrderCard(order))}
                          </div>
                        )}
                      </motion.div>
                    )}

                    {orderView === "priority" && (
                      <motion.div
                        key="order-priority-view"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={IOS_PAGE_TRANSITION}
                      >
                        <div className="flex flex-wrap gap-2 mb-4 tabular-nums">
                          {[
                            {
                              id: "all",
                              label: `All Active (${priorityCounts.all})`,
                              icon: null,
                            },
                            {
                              id: "instant",
                              label: `Express (${priorityCounts.instant})`,
                              icon: Zap,
                            },
                            {
                              id: "morning",
                              label: `Morning (${priorityCounts.morning})`,
                              icon: Sunrise,
                            },
                            {
                              id: "night",
                              label: `Evening (${priorityCounts.night})`,
                              icon: Moon,
                            },
                          ].map((p) => {
                            const Icon = p.icon;
                            const active = priorityFilter === p.id;
                            return (
                              <motion.button
                                key={p.id}
                                type="button"
                                whileTap={{ scale: 0.94 }}
                                onClick={() =>
                                  setPriorityFilter(p.id as typeof priorityFilter)
                                }
                                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-extrabold border transition-colors ${
                                  active
                                    ? "bg-[#0D4F3C] text-[#D9F99D] border-[#0D4F3C] shadow-xs"
                                    : "bg-white text-[#2D3B34] border-[#E6E2D8] hover:bg-[#F7F5EF]"
                                }`}
                              >
                                {Icon && <Icon className="w-3.5 h-3.5" />}
                                <span>{p.label}</span>
                              </motion.button>
                            );
                          })}
                        </div>

                        {displayedPriorityOrders.length === 0 ? (
                          <div className="bg-white rounded-[28px] py-14 px-4 text-center border border-[#E8E4DA]">
                            <p className="text-sm font-extrabold text-[#141C18]">
                              No pending orders in this priority slot
                            </p>
                          </div>
                        ) : (
                          <div className="space-y-4">
                            {displayedPriorityOrders.map(({ order, priority }) =>
                              renderOrderCard(order, priority)
                            )}
                          </div>
                        )}
                      </motion.div>
                    )}

                    {orderView === "cutting" && (
                      <motion.div
                        key="order-cutting-view"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={IOS_PAGE_TRANSITION}
                        className="bg-white rounded-[28px] border border-[#E8E4DA] p-5 shadow-[0_12px_32px_-14px_rgba(20,28,24,0.12)]"
                      >
                        <div className="flex items-center justify-between pb-3.5 border-b border-[#F0ECE3]">
                          <div>
                            <h2 className="font-extrabold text-base text-[#141C18]">
                              Aggregated Kitchen Prep Sheet
                            </h2>
                            <p className="text-xs text-[#5C6B63]">
                              Combined weights across all active &ldquo;Needs Prep&rdquo; and &ldquo;Chopping&rdquo; orders
                            </p>
                          </div>
                          <span className="text-xs font-extrabold bg-[#ECFCCB] text-[#0D4F3C] border border-[#BEF264] px-3 py-1 rounded-full tabular-nums">
                            {cuttingBatchList.length} Batches
                          </span>
                        </div>

                        {cuttingBatchList.length === 0 ? (
                          <p className="text-xs text-[#7D8C84] py-12 text-center">
                            All chopping batches are complete.
                          </p>
                        ) : (
                          <div className="mt-3 rounded-2xl bg-[#F7F5EF] border border-[#ECE8DD] divide-y divide-[#ECE8DD]">
                            {cuttingBatchList.map((row, i) => (
                              <div key={i} className="px-4 py-3 flex items-center justify-between">
                                <div className="flex items-center gap-2.5">
                                  <span className="font-extrabold text-sm text-[#141C18]">
                                    {row.name}
                                  </span>
                                  <span className="text-[11px] font-extrabold text-[#0D4F3C] bg-[#ECFCCB] border border-[#BEF264] px-2.5 py-0.5 rounded-full">
                                    {row.cut}
                                  </span>
                                </div>
                                <span className="font-extrabold text-sm text-[#0D4F3C] tabular-nums">
                                  {row.totalGrams >= 1000
                                    ? `${(row.totalGrams / 1000).toFixed(2)} kg`
                                    : `${row.totalGrams} g`}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}

              {/* CUSTOMER REVIEWS TAB */}
              {activeTab === "reviews" && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
                    <div className="bg-[#0D4F3C] text-white rounded-[24px] p-4 shadow-xs">
                      <p className="text-[11px] font-bold text-[#D1FAE5]">
                        Average Rating
                      </p>
                      <div className="flex items-center gap-1.5 mt-2">
                        <span className="text-2xl font-extrabold text-[#D9F99D]">
                          {reviewStats.total > 0 ? reviewStats.average.toFixed(1) : "—"}
                        </span>
                        <Star className="w-5 h-5 fill-[#D9F99D] text-[#D9F99D]" />
                      </div>
                    </div>

                    <div className="bg-white rounded-[24px] border border-[#E8E4DA] p-4">
                      <p className="text-[11px] font-bold text-[#5C6B63]">
                        Total Reviews
                      </p>
                      <p className="text-2xl font-extrabold text-[#141C18] mt-2">
                        {reviewStats.total}
                      </p>
                    </div>

                    <div className="bg-white rounded-[24px] border border-[#E8E4DA] p-4">
                      <p className="text-[11px] font-bold text-[#5C6B63]">
                        5-Star Ratings
                      </p>
                      <p className="text-2xl font-extrabold text-[#0D4F3C] mt-2">
                        {reviewStats.fiveStar}
                      </p>
                    </div>

                    <div className="bg-white rounded-[24px] border border-[#E8E4DA] p-4">
                      <p className="text-[11px] font-bold text-[#5C6B63]">
                        Needs Attention (≤3★)
                      </p>
                      <p className="text-2xl font-extrabold text-amber-700 mt-2">
                        {reviewStats.lowCount}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex flex-wrap items-center gap-2 tabular-nums">
                      {(
                        [
                          { id: "all", label: `All (${reviews.length})` },
                          { id: "5", label: `5 ★ (${reviewStats.fiveStar})` },
                          {
                            id: "4",
                            label: `4 ★ (${
                              reviews.filter((r) => r.rating === 4).length
                            })`,
                          },
                          {
                            id: "low",
                            label: `1–3 ★ (${reviewStats.lowCount})`,
                          },
                        ] as const
                      ).map((tab) => {
                        const active = reviewFilter === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setReviewFilter(tab.id)}
                            className={`px-3.5 py-2 rounded-full text-xs font-extrabold border transition-colors ${
                              active
                                ? "bg-[#141C18] text-white border-[#141C18]"
                                : "bg-white text-[#5C6B63] border-[#E6E2D8] hover:text-[#141C18]"
                            }`}
                          >
                            {tab.label}
                          </button>
                        );
                      })}
                    </div>

                    <div className="relative flex-1 min-w-[220px] max-w-xs">
                      <Search className="w-3.5 h-3.5 text-[#5C6B63] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={reviewSearch}
                        onChange={(e) => setReviewSearch(e.target.value)}
                        placeholder="Search #ID, customer, tag, or note..."
                        className="w-full bg-white border border-[#E2DDD2] rounded-full pl-9 pr-9 py-2 text-xs font-semibold text-[#141C18] placeholder:text-[#7D8C84] focus:outline-none focus:border-[#0D4F3C]"
                      />
                      {reviewSearch && (
                        <button
                          type="button"
                          onClick={() => setReviewSearch("")}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5C6B63]"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {filteredReviews.length === 0 ? (
                    <div className="bg-white rounded-[28px] py-14 px-4 text-center border border-[#E8E4DA]">
                      <p className="text-sm font-extrabold text-[#141C18]">
                        No customer reviews found
                      </p>
                      <p className="text-xs text-[#5C6B63] mt-1">
                        Reviews submitted by customers after order delivery appear here automatically.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3.5">
                      {filteredReviews.map((rev) => {
                        const ord = ordersById[rev.order_id];
                        return (
                          <article
                            key={rev.id}
                            className={`bg-white rounded-[26px] border p-4 sm:p-5 shadow-[0_10px_28px_-14px_rgba(20,28,24,0.12)] space-y-3 ${
                              rev.rating <= 3
                                ? "border-amber-300"
                                : "border-[#E8E4DA]"
                            }`}
                          >
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setStageFilter("All");
                                      setOrderSearch(rev.order_id.slice(0, 8));
                                      setOrderView("list");
                                      setActiveTab("orders");
                                    }}
                                    className="font-mono text-xs font-extrabold text-[#0D4F3C] bg-[#F1F7F4] hover:bg-[#ECFCCB] border border-[#D4E7DD] px-3 py-1 rounded-full tabular-nums"
                                  >
                                    Order #{rev.order_id.slice(0, 8).toUpperCase()}
                                  </button>

                                  <span
                                    className={`text-[11px] font-extrabold px-2.5 py-0.5 rounded-full border ${
                                      rev.rating <= 3
                                        ? "bg-amber-50 text-amber-900 border-amber-300"
                                        : "bg-[#ECFCCB] text-[#0D4F3C] border-[#BEF264]"
                                    }`}
                                  >
                                    {RATING_LABELS[rev.rating] || `${rev.rating}/5`}
                                  </span>
                                </div>

                                <h3 className="font-extrabold text-sm text-[#141C18] mt-2">
                                  {ord ? ord.customer_name : "Customer"}
                                  {ord?.customer_phone ? ` • ${ord.customer_phone}` : ""}
                                </h3>

                                <p className="text-[11px] font-semibold text-[#5C6B63] mt-0.5 tabular-nums">
                                  Reviewed on {formatOrderDateTime(rev.created_at)}
                                  {ord
                                    ? ` • Ordered ${formatOrderDateTime(ord.created_at)}`
                                    : ""}
                                </p>
                              </div>

                              <div className="flex items-center gap-1 text-[#0D4F3C]">
                                {[1, 2, 3, 4, 5].map((num) => (
                                  <Star
                                    key={num}
                                    className={`w-4 h-4 ${
                                      num <= rev.rating
                                        ? "fill-current text-[#0D4F3C]"
                                        : "fill-transparent text-[#8A9990]"
                                    }`}
                                  />
                                ))}
                              </div>
                            </div>

                            {rev.tags && rev.tags.length > 0 && (
                              <div className="flex flex-wrap gap-1.5">
                                {rev.tags.map((tag) => (
                                  <span
                                    key={tag}
                                    className="px-3 py-1 rounded-full text-[11px] font-extrabold bg-[#F1F7F4] text-[#0D4F3C] border border-[#D4E7DD]"
                                  >
                                    {tag}
                                  </span>
                                ))}
                              </div>
                            )}

                            {rev.comment && (
                              <p className="text-xs font-semibold text-[#141C18] bg-[#F7F5EF] border border-[#ECE8DD] rounded-2xl px-3.5 py-2.5 leading-relaxed">
                                &ldquo;{rev.comment}&rdquo;
                              </p>
                            )}

                            {ord && (
                              <div className="pt-2 border-t border-[#F0ECE3] flex flex-wrap items-center justify-between gap-2 text-xs">
                                <span className="text-[#5C6B63] font-medium truncate">
                                  Items:{" "}
                                  {(ord.order_items || [])
                                    .map((it) => `${it.quantity}× ${it.product_name}`)
                                    .join(", ") || `₹${ord.total_amount}`}
                                </span>

                                <a
                                  href={buildReviewFollowUpWhatsApp(ord, rev)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 bg-[#0D4F3C] hover:bg-[#093B2C] text-[#D9F99D] text-[11px] font-extrabold px-3.5 py-1.5 rounded-full"
                                >
                                  <MessageCircle className="w-3.5 h-3.5" />
                                  <span>
                                    {rev.rating <= 3 ? "Follow Up on WhatsApp" : "Thank on WhatsApp"}
                                  </span>
                                </a>
                              </div>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {activeTab === "support" && (
                <div className="space-y-4">
                  <AnimatePresence mode="wait">
                    {selectedTicket ? (
                      <motion.div
                        key={`admin-chat-${selectedTicket.id}`}
                        initial={{ opacity: 0, x: 16 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -16 }}
                        transition={IOS_PAGE_TRANSITION}
                        className="bg-white rounded-[28px] border border-[#E8E4DA] overflow-hidden flex flex-col h-[72vh] shadow-[0_14px_34px_-14px_rgba(20,28,24,0.14)]"
                      >
                        <div className="px-4 py-3.5 border-b border-[#F0ECE3] flex flex-wrap items-center justify-between gap-2 bg-[#FBF9F5]">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <motion.button
                              type="button"
                              whileTap={{ scale: 0.94 }}
                              onClick={() => setSelectedTicket(null)}
                              className="text-xs font-extrabold text-[#0D4F3C] bg-white border border-[#E2DDD2] px-3 py-1.5 rounded-full shrink-0"
                            >
                              ← All Tickets
                            </motion.button>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-xs font-extrabold text-[#0D4F3C] bg-[#F1F7F4] border border-[#D4E7DD] px-2.5 py-0.5 rounded-full">
                                  {selectedTicket.complaint_code}
                                </span>
                                <span className="font-extrabold text-sm text-[#141C18] truncate">
                                  {selectedTicket.customer_name}
                                </span>
                              </div>
                              <p className="text-[11px] text-[#5C6B63] mt-0.5 truncate">
                                {selectedTicket.issue_type}
                                {selectedTicket.customer_phone
                                  ? ` • ${selectedTicket.customer_phone}`
                                  : ""}
                                {selectedTicket.order_id
                                  ? ` • Order #${selectedTicket.order_id.slice(0, 8).toUpperCase()}`
                                  : ""}
                              </p>
                            </div>
                          </div>

                          <div className="relative">
                            <select
                              value={selectedTicket.status}
                              onChange={(e) =>
                                handleUpdateTicketStatus(selectedTicket.id, e.target.value)
                              }
                              aria-label="Update complaint status"
                              className="appearance-none bg-white border border-[#E2DDD2] text-xs font-extrabold text-[#141C18] pl-3.5 pr-8 py-1.5 rounded-full focus:outline-none focus:border-[#0D4F3C] cursor-pointer"
                            >
                              <option value="Open">Open</option>
                              <option value="In Progress">In Progress</option>
                              <option value="Resolved">Resolved</option>
                            </select>
                            <ChevronDown className="w-3.5 h-3.5 text-[#5C6B63] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          </div>
                        </div>

                        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F7F5EF]/70">
                          {loadingMessages ? (
                            <VeggieLoader label="Loading complaint messages..." />
                          ) : ticketMessages.length === 0 ? (
                            <p className="text-xs text-center text-[#7D8C84] py-8">
                              No messages in this thread yet.
                            </p>
                          ) : (
                            ticketMessages.map((msg) => {
                              const isAdmin = msg.sender_role === "admin";
                              return (
                                <div
                                  key={msg.id}
                                  className={`flex flex-col ${
                                    isAdmin ? "items-end" : "items-start"
                                  }`}
                                >
                                  <span className="text-[10px] font-bold text-[#7D8C84] mb-1 px-1">
                                    {isAdmin ? "Prepit Support (You)" : msg.sender_name} •{" "}
                                    {formatOrderDateTime(msg.created_at)}
                                  </span>
                                  <div
                                    className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-xs font-medium leading-relaxed shadow-2xs ${
                                      isAdmin
                                        ? "bg-[#0D4F3C] text-white rounded-br-sm"
                                        : "bg-white border border-[#E8E4DA] text-[#141C18] rounded-bl-sm"
                                    }`}
                                  >
                                    {msg.message}
                                  </div>
                                </div>
                              );
                            })
                          )}
                          <div ref={adminChatBottomRef} />
                        </div>

                        <form
                          onSubmit={handleSendAdminReply}
                          className="p-3.5 bg-white border-t border-[#F0ECE3] flex items-center gap-2"
                        >
                          <input
                            type="text"
                            value={adminReplyText}
                            onChange={(e) => setAdminReplyText(e.target.value)}
                            placeholder={`Reply to ${selectedTicket.customer_name} (${selectedTicket.complaint_code})...`}
                            className="flex-1 bg-[#F7F5EF] border border-[#E2DDD2] rounded-full px-4 py-2.5 text-xs font-medium focus:outline-none focus:border-[#0D4F3C] focus:bg-white"
                          />
                          <motion.button
                            type="submit"
                            whileTap={{ scale: 0.93 }}
                            disabled={sendingAdminReply || !adminReplyText.trim()}
                            className="bg-[#0D4F3C] hover:bg-[#093B2C] disabled:bg-zinc-300 text-[#D9F99D] font-extrabold text-xs px-4 py-2.5 rounded-full inline-flex items-center gap-1.5 transition-colors"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>Send</span>
                          </motion.button>
                        </form>
                      </motion.div>
                    ) : (
                      <motion.div
                        key="admin-tickets-list"
                        initial={{ opacity: 0, x: -16 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 16 }}
                        transition={IOS_PAGE_TRANSITION}
                        className="space-y-4"
                      >
                        <div className="flex items-center gap-2 overflow-x-auto pb-1 tabular-nums">
                          {(["Open", "In Progress", "Resolved", "All"] as const).map((status) => {
                            const count =
                              status === "All"
                                ? tickets.length
                                : tickets.filter((t) => t.status === status).length;
                            const active = ticketFilter === status;
                            return (
                              <motion.button
                                key={status}
                                type="button"
                                whileTap={{ scale: 0.94 }}
                                onClick={() => setTicketFilter(status)}
                                className={`relative px-4 py-2 rounded-full text-xs font-extrabold transition-colors ${
                                  active
                                    ? "text-white"
                                    : "bg-white text-[#5C6B63] border border-[#E6E2D8] hover:text-[#141C18]"
                                }`}
                              >
                                {active && (
                                  <motion.span
                                    layoutId="admin-ios-support-pill"
                                    transition={IOS_SPRING}
                                    className="absolute inset-0 bg-[#141C18] rounded-full"
                                  />
                                )}
                                <span className="relative z-10">
                                  {status} ({count})
                                </span>
                              </motion.button>
                            );
                          })}
                        </div>

                        {filteredTickets.length === 0 ? (
                          <div className="bg-white rounded-[28px] py-14 px-4 text-center border border-[#E8E4DA]">
                            <p className="text-sm font-extrabold text-[#141C18]">
                              No {ticketFilter === "All" ? "" : ticketFilter.toLowerCase()} complaints
                            </p>
                            <p className="text-xs text-[#5C6B63] mt-1">
                              Customer issues raised from the storefront appear here with their CMP-XXXX ID.
                            </p>
                          </div>
                        ) : (
                          <div className="space-y-3">
                            {filteredTickets.map((ticket) => (
                              <motion.div
                                key={ticket.id}
                                layout
                                transition={IOS_SPRING}
                                className="bg-white rounded-[24px] border border-[#E8E4DA] p-4 flex flex-wrap items-center justify-between gap-3 shadow-[0_8px_24px_-14px_rgba(20,28,24,0.12)] hover:border-[#0D4F3C]/40 transition-all"
                              >
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-mono text-xs font-extrabold text-[#0D4F3C] bg-[#F1F7F4] border border-[#D4E7DD] px-2.5 py-0.5 rounded-full">
                                      {ticket.complaint_code}
                                    </span>
                                    <span
                                      className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full border ${
                                        ticket.status === "Resolved"
                                          ? "bg-[#ECFCCB] text-[#0D4F3C] border-[#BEF264]"
                                          : ticket.status === "In Progress"
                                          ? "bg-[#E8F4EE] text-[#0D4F3C] border-[#C5DFD2]"
                                          : "bg-[#FEF2F2] text-[#DC2626] border-[#FECACA]"
                                      }`}
                                    >
                                      {ticket.status}
                                    </span>
                                    {ticket.order_id && (
                                      <span className="font-mono text-[11px] font-bold text-[#5C6B63]">
                                        Order #{ticket.order_id.slice(0, 8).toUpperCase()}
                                      </span>
                                    )}
                                  </div>

                                  <h3 className="font-extrabold text-sm text-[#141C18] mt-1.5">
                                    {ticket.issue_type}
                                  </h3>
                                  <p className="text-xs text-[#5C6B63] mt-0.5">
                                    {ticket.customer_name}
                                    {ticket.customer_phone ? ` • ${ticket.customer_phone}` : ""} •{" "}
                                    {formatOrderDateTime(ticket.updated_at)}
                                  </p>
                                </div>

                                <motion.button
                                  type="button"
                                  whileTap={{ scale: 0.94 }}
                                  onClick={() => handleOpenTicket(ticket)}
                                  className="bg-[#0D4F3C] hover:bg-[#093B2C] text-[#D9F99D] font-extrabold text-xs px-4 py-2.5 rounded-full inline-flex items-center gap-1.5 shadow-xs transition-colors"
                                >
                                  <MessageSquare className="w-3.5 h-3.5" />
                                  <span>Open Chat</span>
                                </motion.button>
                              </motion.div>
                            ))}
                          </div>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}

              {activeTab === "analytics" && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex flex-wrap bg-[#ECE8DD] p-1 rounded-2xl border border-[#E2DDD2]">
                      {[
                        { id: "today", label: "Today" },
                        { id: "yesterday", label: "Yesterday" },
                        { id: "7days", label: "7 Days" },
                        { id: "custom", label: "Custom" },
                        { id: "all", label: "All Time" },
                      ].map((d) => {
                        const active = dateRange === d.id;
                        return (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() => setDateRange(d.id as typeof dateRange)}
                            className={`relative px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-colors ${
                              active ? "text-[#141C18]" : "text-[#5C6B63] hover:text-[#141C18]"
                            }`}
                          >
                            {active && (
                              <motion.span
                                layoutId="admin-ios-analytics-date-thumb"
                                transition={IOS_SPRING}
                                className="absolute inset-0 bg-white rounded-xl shadow-[0_2px_8px_rgba(20,28,24,0.08)]"
                              />
                            )}
                            <span className="relative z-10">{d.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.94 }}
                      onClick={() => setHideRevenue((h) => !h)}
                      className="inline-flex items-center gap-1.5 bg-white border border-[#E2DDD2] hover:border-[#0D4F3C] text-[#141C18] text-xs font-extrabold px-4 py-2 rounded-full shadow-2xs"
                    >
                      {hideRevenue ? (
                        <>
                          <Eye className="w-3.5 h-3.5 text-[#0D4F3C]" />
                          <span>Show Figures</span>
                        </>
                      ) : (
                        <>
                          <EyeOff className="w-3.5 h-3.5 text-[#5C6B63]" />
                          <span>Mask Figures</span>
                        </>
                      )}
                    </motion.button>
                  </div>

                  {dateRange === "custom" && (
                    <div className="bg-white rounded-[24px] p-4 border border-[#E8E4DA] flex flex-wrap items-center gap-3 shadow-xs">
                      <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#0D4F3C]">
                        <Calendar className="w-4 h-4" />
                        <span>Date Window:</span>
                      </div>
                      <div className="flex items-center gap-2 flex-1 min-w-[240px]">
                        <input
                          type="date"
                          value={customStartDate}
                          max={customEndDate || undefined}
                          onChange={(e) => setCustomStartDate(e.target.value)}
                          className="flex-1 bg-[#F7F5EF] border border-[#E2DDD2] rounded-xl px-3 py-2 text-xs font-bold text-[#141C18]"
                        />
                        <span className="text-xs font-bold text-[#5C6B63]">to</span>
                        <input
                          type="date"
                          value={customEndDate}
                          min={customStartDate || undefined}
                          onChange={(e) => setCustomEndDate(e.target.value)}
                          className="flex-1 bg-[#F7F5EF] border border-[#E2DDD2] rounded-xl px-3 py-2 text-xs font-bold text-[#141C18]"
                        />
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 tabular-nums">
                    <div className="bg-[#0D4F3C] text-white rounded-[28px] p-5 shadow-[0_14px_32px_-12px_rgba(13,79,60,0.45)]">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#D1FAE5]">
                          <IndianRupee className="w-3.5 h-3.5 text-[#D9F99D]" />
                          Total Revenue
                        </span>
                        <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-[#0D4F3C] bg-[#D9F99D] px-2.5 py-0.5 rounded-full">
                          <ShieldCheck className="w-3 h-3" /> Verified
                        </span>
                      </div>
                      <p className="text-3xl font-extrabold text-[#D9F99D] mt-3 tracking-tight">
                        {hideRevenue ? "₹ •••••" : `₹${analytics.totalRevenue}`}
                      </p>
                    </div>

                    <div className="bg-white rounded-[28px] p-5 border border-[#E8E4DA] shadow-[0_12px_30px_-14px_rgba(20,28,24,0.12)]">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#5C6B63]">
                        <ShoppingBag className="w-3.5 h-3.5 text-[#0D4F3C]" />
                        Orders ({analytics.deliveredCount} Delivered)
                      </span>
                      <p className="text-3xl font-extrabold text-[#141C18] mt-3 tracking-tight">
                        {hideRevenue ? "••" : analytics.totalOrders}
                      </p>
                    </div>
                  </div>

                  <div className="bg-white rounded-[28px] border border-[#E8E4DA] p-5 shadow-[0_12px_30px_-14px_rgba(20,28,24,0.12)]">
                    <div className="flex items-center gap-2 pb-3 border-b border-[#F0ECE3]">
                      <TrendingUp className="w-4 h-4 text-[#0D4F3C]" />
                      <h2 className="font-extrabold text-base text-[#141C18]">Top-Moving Produce</h2>
                    </div>

                    {analytics.topVeggies.length === 0 ? (
                      <p className="text-xs text-[#7D8C84] py-10 text-center">
                        No sales recorded for this period yet.
                      </p>
                    ) : (
                      <div className="mt-3 rounded-2xl bg-[#F7F5EF] border border-[#ECE8DD] divide-y divide-[#ECE8DD] tabular-nums">
                        {analytics.topVeggies.map((veg, idx) => (
                          <div
                            key={veg.name}
                            className="px-4 py-3 flex items-center justify-between"
                          >
                            <div className="flex items-center gap-3">
                              <span className="w-7 h-7 rounded-full bg-[#0D4F3C] text-[#D9F99D] text-xs font-extrabold flex items-center justify-center">
                                {idx + 1}
                              </span>
                              <div>
                                <p className="font-extrabold text-sm text-[#141C18]">{veg.name}</p>
                                <p className="text-[11px] font-medium text-[#5C6B63]">
                                  {veg.ordersCount} packs sold
                                </p>
                              </div>
                            </div>
                            <div className="text-right">
                              <p className="font-extrabold text-sm text-[#0D4F3C]">
                                {veg.totalGrams >= 1000
                                  ? `${(veg.totalGrams / 1000).toFixed(2)} kg`
                                  : `${veg.totalGrams} g`}
                              </p>
                              <p className="text-[11px] font-semibold text-[#5C6B63]">
                                {hideRevenue ? "₹ •••" : `₹${veg.revenue}`}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {activeTab === "products" && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div>
                      <h2 className="font-extrabold text-lg text-[#141C18] tracking-tight">
                        KG Stock &amp; Morning Rates
                      </h2>
                      <p className="text-xs text-[#5C6B63]">
                        Low-stock items appear at the top for 1-tap restocking
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.94 }}
                        onClick={openAddProduct}
                        className="inline-flex items-center gap-1.5 bg-white hover:bg-[#F1F7F4] text-[#0D4F3C] border border-[#D4E7DD] font-extrabold text-xs px-4 py-2.5 rounded-full shadow-2xs transition-colors"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Add Item</span>
                      </motion.button>

                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.94 }}
                        onClick={saveAllMorningPricesAndStock}
                        disabled={savingBulkPrices}
                        className="inline-flex items-center gap-1.5 bg-[#0D4F3C] hover:bg-[#093B2C] text-[#D9F99D] font-extrabold text-xs px-4 py-2.5 rounded-full shadow-[0_8px_18px_-6px_rgba(13,79,60,0.45)] transition-colors"
                      >
                        {savingBulkPrices ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Check className="w-3.5 h-3.5" />
                        )}
                        <span>Publish All Changes</span>
                      </motion.button>
                    </div>
                  </div>

                  <div className="space-y-3.5">
                    {sortedProductsForCatalog.map((product) => {
                      const draft = priceDrafts[product.id] || {
                        base: String(product.base_price_250g),
                        cut: String(product.cutting_charge),
                        stockKg: String(product.stock_kg ?? 10),
                        thresholdKg: String(product.low_stock_threshold_kg ?? 1.5),
                      };

                      const currentStock = Number(product.stock_kg ?? 10);
                      const currentThreshold = Number(product.low_stock_threshold_kg ?? 1.5);
                      const isLow = currentStock <= currentThreshold;

                      return (
                        <motion.div
                          key={product.id}
                          layout
                          transition={IOS_SPRING}
                          className={`bg-white rounded-[26px] border p-4 sm:p-5 shadow-[0_10px_28px_-14px_rgba(20,28,24,0.12)] transition-all ${
                            isLow
                              ? "border-red-300 ring-2 ring-red-100"
                              : !product.is_in_stock
                              ? "border-[#E8E4DA] opacity-70"
                              : "border-[#E8E4DA]"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3">
                              <div className="w-12 h-12 rounded-2xl bg-[#F1F7F4] border border-[#DCE8E2] overflow-hidden flex items-center justify-center shrink-0">
                                {product.image_url ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    src={product.image_url}
                                    alt={product.name_en}
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <VeggieIllustration name={product.name_en} className="w-9 h-9" />
                                )}
                              </div>
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <h3 className="font-extrabold text-sm sm:text-base text-[#141C18]">
                                    {product.name_en}
                                  </h3>
                                  <span
                                    className={`inline-flex items-center gap-1 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full border tabular-nums ${
                                      isLow
                                        ? "bg-[#FEF2F2] text-[#DC2626] border-[#FECACA]"
                                        : "bg-[#F1F7F4] text-[#0D4F3C] border-[#D4E7DD]"
                                    }`}
                                  >
                                    {isLow && <AlertTriangle className="w-3 h-3" />}
                                    {isLow
                                      ? `LOW • ${currentStock.toFixed(2)} kg left`
                                      : `${currentStock.toFixed(2)} kg in stock`}
                                  </span>
                                </div>
                                <p className="text-xs font-medium text-[#5C6B63] mt-0.5">
                                  {product.name_local} • {product.category}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5">
                              {isLow && (
                                <motion.button
                                  type="button"
                                  whileTap={{ scale: 0.93 }}
                                  onClick={() =>
                                    handleQuickRestock(
                                      product.id,
                                      Number((currentStock + 5).toFixed(2))
                                    )
                                  }
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-extrabold bg-[#0D4F3C] text-[#D9F99D] hover:bg-[#093B2C] shadow-xs transition-colors tabular-nums"
                                >
                                  <Plus className="w-3 h-3" />
                                  <span>5 kg</span>
                                </motion.button>
                              )}

                              <motion.button
                                type="button"
                                whileTap={{ scale: 0.93 }}
                                onClick={() => toggleProductStock(product)}
                                className={`px-3 py-1.5 rounded-full text-xs font-extrabold border transition-colors ${
                                  product.is_in_stock
                                    ? "bg-[#ECFCCB] text-[#0D4F3C] border-[#BEF264]"
                                    : "bg-[#FEF2F2] text-[#DC2626] border-[#FECACA]"
                                }`}
                              >
                                {product.is_in_stock ? "In Stock" : "Out of Stock"}
                              </motion.button>
                              <motion.button
                                type="button"
                                whileTap={{ scale: 0.9 }}
                                onClick={() => openEditProduct(product)}
                                className="p-2 rounded-full bg-[#F7F5EF] border border-[#E2DDD2] hover:bg-[#E8F4EE] text-[#2D3B34]"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </motion.button>
                              <motion.button
                                type="button"
                                whileTap={{ scale: 0.9 }}
                                onClick={() => deleteProduct(product)}
                                className="p-2 rounded-full bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#DC2626]"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </motion.button>
                            </div>
                          </div>

                          <div className="mt-3.5 grid grid-cols-2 sm:grid-cols-4 gap-2.5 tabular-nums">
                            <div className="bg-[#F7F5EF] rounded-2xl p-2.5 border border-[#ECE8DD]">
                              <label className="text-[10px] font-extrabold text-[#5C6B63] uppercase block">
                                250g Price (₹)
                              </label>
                              <input
                                type="number"
                                value={draft.base}
                                onChange={(e) =>
                                  setPriceDrafts((prev) => ({
                                    ...prev,
                                    [product.id]: { ...draft, base: e.target.value },
                                  }))
                                }
                                className="w-full mt-1 bg-white border border-[#E2DDD2] rounded-xl px-2.5 py-1.5 text-xs font-extrabold text-[#141C18] focus:outline-none focus:border-[#0D4F3C]"
                              />
                            </div>
                            <div className="bg-[#F7F5EF] rounded-2xl p-2.5 border border-[#ECE8DD]">
                              <label className="text-[10px] font-extrabold text-[#5C6B63] uppercase block">
                                Cutting Charge (₹)
                              </label>
                              <input
                                type="number"
                                value={draft.cut}
                                onChange={(e) =>
                                  setPriceDrafts((prev) => ({
                                    ...prev,
                                    [product.id]: { ...draft, cut: e.target.value },
                                  }))
                                }
                                className="w-full mt-1 bg-white border border-[#E2DDD2] rounded-xl px-2.5 py-1.5 text-xs font-extrabold text-[#141C18] focus:outline-none focus:border-[#0D4F3C]"
                              />
                            </div>
                            <div className="bg-[#F1F7F4] rounded-2xl p-2.5 border border-[#D4E7DD]">
                              <label className="text-[10px] font-extrabold text-[#0D4F3C] uppercase block">
                                Mandi Stock (KG)
                              </label>
                              <input
                                type="number"
                                step="0.25"
                                min="0"
                                value={draft.stockKg}
                                onChange={(e) =>
                                  setPriceDrafts((prev) => ({
                                    ...prev,
                                    [product.id]: { ...draft, stockKg: e.target.value },
                                  }))
                                }
                                className="w-full mt-1 bg-white border border-[#C5DFD2] rounded-xl px-2.5 py-1.5 text-xs font-extrabold text-[#0D4F3C] focus:outline-none focus:border-[#0D4F3C]"
                              />
                            </div>
                            <div className="bg-[#F7F5EF] rounded-2xl p-2.5 border border-[#ECE8DD]">
                              <label className="text-[10px] font-extrabold text-[#5C6B63] uppercase block">
                                Alert Below (KG)
                              </label>
                              <input
                                type="number"
                                step="0.25"
                                min="0"
                                value={draft.thresholdKg}
                                onChange={(e) =>
                                  setPriceDrafts((prev) => ({
                                    ...prev,
                                    [product.id]: { ...draft, thresholdKg: e.target.value },
                                  }))
                                }
                                className="w-full mt-1 bg-white border border-[#E2DDD2] rounded-xl px-2.5 py-1.5 text-xs font-extrabold text-[#141C18] focus:outline-none focus:border-[#0D4F3C]"
                              />
                            </div>
                          </div>
                        </motion.div>
                      );
                    })}
                  </div>
                </div>
              )}

              {activeTab === "settings" && (
                <div className="space-y-4">
                  <div className="bg-white rounded-[28px] p-5 border border-[#E8E4DA] space-y-4 shadow-[0_12px_30px_-14px_rgba(20,28,24,0.1)]">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#F0ECE3]">
                      <div className="flex items-center gap-2">
                        <Bike className="w-4 h-4 text-[#0D4F3C]" />
                        <h2 className="font-extrabold text-sm uppercase tracking-wider text-[#141C18]">
                          Delivery Partner Accounts
                        </h2>
                      </div>
                      <span className="text-[11px] font-extrabold text-[#0D4F3C] bg-[#ECFCCB] px-3 py-1 rounded-full">
                        {deliveryPartners.filter((p) => p.is_online).length} Online /{" "}
                        {deliveryPartners.length} Total
                      </span>
                    </div>

                    <p className="text-xs text-[#5C6B63]">
                      Create a secure <strong>Unique ID &amp; Password</strong> for each delivery partner. When you click <strong>Start Chopping</strong> on an order, a pop-up rises on all online partners&apos; <strong>/delivery</strong> screens until one accepts.
                    </p>

                    <form
                      onSubmit={handleCreatePartnerAccount}
                      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5"
                    >
                      <input
                        type="text"
                        required
                        placeholder="Unique ID (e.g., RIDER01)"
                        value={newPartnerCode}
                        onChange={(e) => setNewPartnerCode(e.target.value.toUpperCase())}
                        className="bg-[#F1F7F4] border border-[#CFE3D8] rounded-2xl px-3.5 py-2.5 text-xs font-extrabold uppercase text-[#0D4F3C]"
                      />
                      <input
                        type="text"
                        required
                        placeholder="Set Password (min 4 chars)"
                        value={newPartnerPassword}
                        onChange={(e) => setNewPartnerPassword(e.target.value)}
                        className="bg-[#F1F7F4] border border-[#CFE3D8] rounded-2xl px-3.5 py-2.5 text-xs font-extrabold text-[#0D4F3C]"
                      />
                      <input
                        type="text"
                        required
                        placeholder="Partner Name"
                        value={newPartnerName}
                        onChange={(e) => setNewPartnerName(e.target.value)}
                        className="bg-[#F7F5EF] border border-[#E2DDD2] rounded-2xl px-3.5 py-2.5 text-xs font-bold"
                      />
                      <input
                        type="tel"
                        required
                        placeholder="Mobile Number"
                        value={newPartnerPhone}
                        onChange={(e) => setNewPartnerPhone(e.target.value)}
                        className="bg-[#F7F5EF] border border-[#E2DDD2] rounded-2xl px-3.5 py-2.5 text-xs font-bold"
                      />
                      <button
                        type="submit"
                        disabled={addingPartner}
                        className="bg-[#0D4F3C] hover:bg-[#093B2C] text-[#D9F99D] font-extrabold text-xs py-2.5 px-4 rounded-2xl inline-flex items-center justify-center gap-1.5"
                      >
                        {addingPartner ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <UserPlus className="w-3.5 h-3.5" />
                        )}
                        <span>Create Account</span>
                      </button>
                    </form>

                    {latestCreatedCreds && (
                      <div className="bg-[#ECFCCB] border border-[#BEF264] rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-2.5">
                        <div className="text-xs text-[#0D4F3C]">
                          <p className="font-extrabold">
                            Partner Credentials Ready for {latestCreatedCreds.name}:
                          </p>
                          <p className="font-mono font-bold mt-0.5">
                            ID: {latestCreatedCreds.code} • Password:{" "}
                            {latestCreatedCreds.password}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(
                                buildPartnerCredentialsMessage(latestCreatedCreds)
                              );
                              setCopiedCreds(true);
                              setTimeout(() => setCopiedCreds(false), 2200);
                            }}
                            className="bg-white text-[#0D4F3C] border border-[#BEF264] font-extrabold text-xs px-3 py-1.5 rounded-full inline-flex items-center gap-1"
                          >
                            <Copy className="w-3 h-3" />
                            <span>{copiedCreds ? "Copied ✓" : "Copy Login"}</span>
                          </button>

                          <a
                            href={buildPartnerWhatsAppCredentialsLink(latestCreatedCreds)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="bg-[#0D4F3C] text-[#D9F99D] font-extrabold text-xs px-3 py-1.5 rounded-full inline-flex items-center gap-1"
                          >
                            <Send className="w-3 h-3" />
                            <span>Send via WhatsApp</span>
                          </a>
                        </div>
                      </div>
                    )}

                    {deliveryPartners.length > 0 && (
                      <div className="rounded-2xl bg-[#F7F5EF] border border-[#ECE8DD] divide-y divide-[#ECE8DD]">
                        {deliveryPartners.map((partner) => (
                          <div
                            key={partner.id}
                            className="px-4 py-3 flex flex-wrap items-center justify-between gap-3"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                                  partner.is_online ? "bg-emerald-500" : "bg-zinc-400"
                                }`}
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="font-mono text-[11px] font-extrabold bg-white border border-[#E2DDD2] text-[#0D4F3C] px-2 py-0.5 rounded-md">
                                    {partner.partner_code || "LEGACY"}
                                  </span>
                                  <p className="font-extrabold text-xs text-[#141C18] truncate">
                                    {partner.name}
                                  </p>
                                </div>
                                <p className="text-[11px] text-[#5C6B63] mt-0.5">
                                  {partner.phone} •{" "}
                                  {partner.is_online ? "Online on Duty" : "Offline"}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleResetPartnerPassword(partner)}
                                className="inline-flex items-center gap-1 bg-white hover:bg-[#E8F4EE] text-[#141C18] border border-[#E2DDD2] text-[11px] font-extrabold px-3 py-1.5 rounded-full"
                              >
                                <KeyRound className="w-3 h-3 text-[#0D4F3C]" />
                                <span>Reset Password</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => handleRemoveDeliveryPartner(partner)}
                                className="p-2 rounded-full bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#DC2626]"
                                title="Remove partner"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <form onSubmit={saveStoreSettings} className="space-y-4">
                    <div className="bg-white rounded-[28px] p-5 border border-[#E8E4DA] space-y-4 shadow-[0_12px_30px_-14px_rgba(20,28,24,0.1)]">
                      <div className="flex items-center gap-2 pb-2.5 border-b border-[#F0ECE3]">
                        <Truck className="w-4 h-4 text-[#0D4F3C]" />
                        <h2 className="font-extrabold text-sm uppercase tracking-wider text-[#141C18]">
                          Store &amp; Distance Delivery Zones
                        </h2>
                      </div>

                      <div>
                        <label className="text-xs font-extrabold text-[#141C18]">Shop Name</label>
                        <input
                          type="text"
                          value={settings.shop_name}
                          onChange={(e) => setSettings({ ...settings, shop_name: e.target.value })}
                          className="w-full mt-1.5 bg-[#F7F5EF] border border-[#E2DDD2] rounded-2xl px-4 py-2.5 text-sm font-semibold focus:outline-none focus:border-[#0D4F3C] focus:bg-white"
                        />
                      </div>

                      <div>
                        <label className="text-xs font-extrabold text-[#141C18]">
                          Top Freshness Stamp
                        </label>
                        <input
                          type="text"
                          value={settings.freshness_stamp}
                          onChange={(e) =>
                            setSettings({ ...settings, freshness_stamp: e.target.value })
                          }
                          className="w-full mt-1.5 bg-[#F7F5EF] border border-[#E2DDD2] rounded-2xl px-4 py-2.5 text-sm font-semibold focus:outline-none focus:border-[#0D4F3C] focus:bg-white"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3 tabular-nums">
                        <div>
                          <label className="text-xs font-extrabold text-[#141C18]">Shop Latitude</label>
                          <input
                            type="number"
                            step="any"
                            value={settings.shop_lat}
                            onChange={(e) =>
                              setSettings({ ...settings, shop_lat: parseFloat(e.target.value) || 0 })
                            }
                            className="w-full mt-1.5 bg-[#F7F5EF] border border-[#E2DDD2] rounded-2xl px-4 py-2.5 text-sm font-semibold"
                          />
                        </div>
                        <div>
                          <label className="text-xs font-extrabold text-[#141C18]">Shop Longitude</label>
                          <input
                            type="number"
                            step="any"
                            value={settings.shop_lng}
                            onChange={(e) =>
                              setSettings({ ...settings, shop_lng: parseFloat(e.target.value) || 0 })
                            }
                            className="w-full mt-1.5 bg-[#F7F5EF] border border-[#E2DDD2] rounded-2xl px-4 py-2.5 text-sm font-semibold"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 tabular-nums">
                        <div>
                          <label className="text-[11px] font-extrabold text-[#141C18]">
                            Self Delivery (km)
                          </label>
                          <input
                            type="number"
                            step="0.5"
                            min="1"
                            value={settings.self_delivery_radius_km ?? 5}
                            onChange={(e) =>
                              setSettings({
                                ...settings,
                                self_delivery_radius_km: Number(e.target.value),
                                delivery_radius_km: Number(e.target.value),
                              })
                            }
                            className="w-full mt-1.5 bg-[#F7F5EF] border border-[#E2DDD2] rounded-2xl px-3 py-2.5 text-sm font-extrabold"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] font-extrabold text-[#141C18]">
                            Max Parcel Zone (km)
                          </label>
                          <input
                            type="number"
                            step="0.5"
                            min="5"
                            value={settings.max_extended_radius_km ?? 15}
                            onChange={(e) =>
                              setSettings({
                                ...settings,
                                max_extended_radius_km: Number(e.target.value),
                              })
                            }
                            className="w-full mt-1.5 bg-[#F7F5EF] border border-[#E2DDD2] rounded-2xl px-3 py-2.5 text-sm font-extrabold"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] font-extrabold text-[#141C18]">
                            Local Free Min (₹)
                          </label>
                          <input
                            type="number"
                            value={settings.free_delivery_min}
                            onChange={(e) =>
                              setSettings({ ...settings, free_delivery_min: Number(e.target.value) })
                            }
                            className="w-full mt-1.5 bg-[#F7F5EF] border border-[#E2DDD2] rounded-2xl px-3 py-2.5 text-sm font-extrabold"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] font-extrabold text-[#141C18]">
                            Local Fee (₹)
                          </label>
                          <input
                            type="number"
                            value={settings.delivery_fee}
                            onChange={(e) =>
                              setSettings({ ...settings, delivery_fee: Number(e.target.value) })
                            }
                            className="w-full mt-1.5 bg-[#F7F5EF] border border-[#E2DDD2] rounded-2xl px-3 py-2.5 text-sm font-extrabold"
                          />
                        </div>
                      </div>

                      <div className="pt-3 border-t border-[#F0ECE3]">
                        <p className="text-xs font-extrabold text-[#0D4F3C] mb-2">
                          Extended Parcel Rate Formula (Above {settings.self_delivery_radius_km ?? 5} km)
                        </p>
                        <div className="grid grid-cols-2 gap-3 tabular-nums">
                          <div>
                            <label className="text-[11px] font-extrabold text-[#141C18]">
                              Parcel Base Fare (₹)
                            </label>
                            <input
                              type="number"
                              min="0"
                              value={settings.parcel_base_fare ?? 30}
                              onChange={(e) =>
                                setSettings({
                                  ...settings,
                                  parcel_base_fare: Number(e.target.value),
                                })
                              }
                              className="w-full mt-1 bg-[#F1F7F4] border border-[#D4E7DD] rounded-2xl px-3.5 py-2.5 text-sm font-extrabold text-[#0D4F3C]"
                            />
                          </div>
                          <div>
                            <label className="text-[11px] font-extrabold text-[#141C18]">
                              Per Road KM Rate (₹)
                            </label>
                            <input
                              type="number"
                              min="0"
                              step="0.5"
                              value={settings.parcel_per_km_rate ?? 10}
                              onChange={(e) =>
                                setSettings({
                                  ...settings,
                                  parcel_per_km_rate: Number(e.target.value),
                                })
                              }
                              className="w-full mt-1 bg-[#F1F7F4] border border-[#D4E7DD] rounded-2xl px-3.5 py-2.5 text-sm font-extrabold text-[#0D4F3C]"
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="bg-white rounded-[28px] p-5 border border-[#E8E4DA] space-y-4 shadow-[0_12px_30px_-14px_rgba(20,28,24,0.1)]">
                      <div className="flex items-center justify-between gap-3 pb-2.5 border-b border-[#F0ECE3]">
                        <div className="flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-2xl bg-[#ECFCCB] text-[#0D4F3C] flex items-center justify-center">
                            <Gift className="w-4 h-4" />
                          </div>
                          <div>
                            <h3 className="font-extrabold text-sm text-[#141C18]">
                              Complimentary Free Gift Rule
                            </h3>
                            <p className="text-[11px] text-[#5C6B63]">
                              Automatically adds a free item when a customer crosses your minimum bill
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          role="switch"
                          aria-checked={Boolean(settings.free_gift_enabled)}
                          onClick={() =>
                            setSettings({
                              ...settings,
                              free_gift_enabled: !settings.free_gift_enabled,
                            })
                          }
                          className={`relative w-12 h-7 rounded-full p-0.5 transition-colors shrink-0 ${
                            settings.free_gift_enabled ? "bg-[#0D4F3C]" : "bg-[#DCD8CE]"
                          }`}
                        >
                          <motion.span
                            layout
                            transition={IOS_SPRING}
                            className={`block w-6 h-6 rounded-full bg-white shadow-sm ${
                              settings.free_gift_enabled ? "ml-5" : "ml-0"
                            }`}
                          />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 tabular-nums">
                        <div>
                          <label className="text-[11px] font-extrabold text-[#141C18]">
                            Min Order Value (₹)
                          </label>
                          <input
                            type="number"
                            min="50"
                            value={settings.free_gift_min_amount ?? 399}
                            onChange={(e) =>
                              setSettings({
                                ...settings,
                                free_gift_min_amount: Number(e.target.value),
                              })
                            }
                            className="w-full mt-1.5 bg-[#F7F5EF] border border-[#E2DDD2] rounded-2xl px-4 py-2.5 text-sm font-extrabold"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="text-[11px] font-extrabold text-[#141C18]">
                            Complimentary Item Name &amp; Weight
                          </label>
                          <input
                            type="text"
                            placeholder="e.g., Fresh Coriander & Curry Leaves (100g)"
                            value={settings.free_gift_item_name ?? ""}
                            onChange={(e) =>
                              setSettings({
                                ...settings,
                                free_gift_item_name: e.target.value,
                              })
                            }
                            className="w-full mt-1.5 bg-[#F7F5EF] border border-[#E2DDD2] rounded-2xl px-4 py-2.5 text-sm font-semibold"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="bg-white rounded-[28px] p-5 border border-[#E8E4DA] space-y-3 shadow-[0_12px_30px_-14px_rgba(20,28,24,0.1)]">
                      <div className="flex items-center gap-2.5 pb-2.5 border-b border-[#F0ECE3]">
                        <div className="w-9 h-9 rounded-2xl bg-[#F1F7F4] text-[#0D4F3C] flex items-center justify-center">
                          <TicketPercent className="w-4 h-4" />
                        </div>
                        <div>
                          <h3 className="font-extrabold text-sm text-[#141C18]">
                            Customer Referral Reward
                          </h3>
                          <p className="text-[11px] text-[#5C6B63]">
                            Next-order discount awarded when a referred friend places a qualifying order (5% to 50% cap)
                          </p>
                        </div>
                      </div>

                      <div className="max-w-xs tabular-nums">
                        <label className="text-[11px] font-extrabold text-[#141C18]">
                          Referral Discount (%)
                        </label>
                        <input
                          type="number"
                          min="5"
                          max="50"
                          value={settings.referral_discount_percent ?? 20}
                          onChange={(e) =>
                            setSettings({
                              ...settings,
                              referral_discount_percent: Number(e.target.value),
                            })
                          }
                          className="w-full mt-1.5 bg-[#F7F5EF] border border-[#E2DDD2] rounded-2xl px-4 py-2.5 text-sm font-extrabold text-[#0D4F3C]"
                        />
                      </div>
                    </div>

                    <motion.button
                      type="submit"
                      whileTap={{ scale: 0.97 }}
                      disabled={savingSettings}
                      className="w-full bg-[#0D4F3C] hover:bg-[#093B2C] text-[#D9F99D] font-extrabold text-sm py-3.5 rounded-2xl shadow-[0_12px_24px_-8px_rgba(13,79,60,0.45)] transition-colors"
                    >
                      {savingSettings ? "Saving..." : "Save Store, Delivery & Referral Settings"}
                    </motion.button>
                  </form>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        )}
      </main>

      <AnimatePresence>
        {isProductModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 bg-[#141C18]/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          >
            <motion.div
              initial={{ opacity: 0, y: 40, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 40, scale: 0.97 }}
              transition={IOS_SHEET_SPRING}
              className="bg-white w-full max-w-md rounded-t-[32px] sm:rounded-[32px] p-5 max-h-[92vh] overflow-y-auto border border-[#E8E4DA] shadow-2xl"
            >
              <div className="w-10 h-1 rounded-full bg-[#DCD8CE] mx-auto mb-3 sm:hidden" />

              <div className="flex items-center justify-between pb-3 border-b border-[#F0ECE3]">
                <h3 className="font-extrabold text-lg text-[#141C18] tracking-tight">
                  {editingProduct ? "Edit Vegetable & Stock" : "Add New Vegetable"}
                </h3>
                <button
                  type="button"
                  onClick={() => setIsProductModalOpen(false)}
                  className="p-2 rounded-full bg-[#F7F5EF] border border-[#E2DDD2] text-[#2D3B34]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={saveProduct} className="mt-4 space-y-3.5">
                <div>
                  <label className="text-xs font-extrabold text-[#141C18]">English Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., Bottle Gourd"
                    value={formNameEn}
                    onChange={(e) => setFormNameEn(e.target.value)}
                    className="w-full mt-1 bg-[#F7F5EF] border border-[#E2DDD2] rounded-2xl px-3.5 py-2.5 text-sm font-semibold"
                  />
                </div>

                <div>
                  <label className="text-xs font-extrabold text-[#141C18]">
                    Local Name (Hindi / Telugu)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g., Lauki / Sorakaya"
                    value={formNameLocal}
                    onChange={(e) => setFormNameLocal(e.target.value)}
                    className="w-full mt-1 bg-[#F7F5EF] border border-[#E2DDD2] rounded-2xl px-3.5 py-2.5 text-sm font-semibold"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2 tabular-nums">
                  <div>
                    <label className="text-[11px] font-extrabold text-[#141C18]">Category</label>
                    <select
                      value={formCategory}
                      onChange={(e) => setFormCategory(e.target.value)}
                      className="w-full mt-1 bg-[#F7F5EF] border border-[#E2DDD2] rounded-2xl px-2.5 py-2.5 text-xs font-bold"
                    >
                      {CATEGORY_OPTIONS.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] font-extrabold text-[#141C18]">
                      250g Price (₹) *
                    </label>
                    <input
                      type="number"
                      required
                      value={formBasePrice}
                      onChange={(e) => setFormBasePrice(e.target.value)}
                      className="w-full mt-1 bg-[#F7F5EF] border border-[#E2DDD2] rounded-2xl px-3 py-2.5 text-sm font-extrabold"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-extrabold text-[#141C18]">Cut Charge (₹)</label>
                    <input
                      type="number"
                      value={formCutCharge}
                      onChange={(e) => setFormCutCharge(e.target.value)}
                      className="w-full mt-1 bg-[#F7F5EF] border border-[#E2DDD2] rounded-2xl px-3 py-2.5 text-sm font-extrabold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 tabular-nums">
                  <div>
                    <label className="text-[11px] font-extrabold text-[#0D4F3C]">
                      Available Mandi Stock (KG)
                    </label>
                    <input
                      type="number"
                      step="0.25"
                      min="0"
                      value={formStockKg}
                      onChange={(e) => setFormStockKg(e.target.value)}
                      className="w-full mt-1 bg-[#F1F7F4] border border-[#D4E7DD] rounded-2xl px-3.5 py-2.5 text-sm font-extrabold text-[#0D4F3C]"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-extrabold text-[#5C6B63]">
                      Low-Stock Alert At (KG)
                    </label>
                    <input
                      type="number"
                      step="0.25"
                      min="0"
                      value={formThresholdKg}
                      onChange={(e) => setFormThresholdKg(e.target.value)}
                      className="w-full mt-1 bg-[#F7F5EF] border border-[#E2DDD2] rounded-2xl px-3.5 py-2.5 text-sm font-extrabold text-[#141C18]"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-extrabold text-[#141C18] block mb-1.5">
                    Available Cut Styles
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {DEFAULT_CUT_OPTIONS.map((style) => {
                      const checked = formCutStyles.includes(style);
                      return (
                        <motion.button
                          type="button"
                          key={style}
                          whileTap={{ scale: 0.93 }}
                          onClick={() => toggleFormCutStyle(style)}
                          className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                            checked
                              ? "bg-[#0D4F3C] text-[#D9F99D] border-[#0D4F3C]"
                              : "bg-[#F7F5EF] text-[#5C6B63] border-[#E2DDD2]"
                          }`}
                        >
                          {checked ? "✓ " : "+ "}
                          {style}
                        </motion.button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="text-xs font-extrabold text-[#141C18] block mb-1">
                    Vegetable Photo (Optional • Max 2 MB)
                  </label>
                  <div className="flex items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 bg-[#F1F7F4] hover:bg-[#E2EDE7] text-[#0D4F3C] border border-[#D4E7DD] text-xs font-extrabold px-4 py-2.5 rounded-full cursor-pointer transition-colors">
                      {uploadingImage ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Upload className="w-4 h-4" />
                      )}
                      <span>{uploadingImage ? "Uploading..." : "Upload Photo"}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handleImageUpload}
                        className="hidden"
                      />
                    </label>
                    {formImageUrl && (
                      <span className="text-xs text-[#0D4F3C] font-extrabold">Photo ready ✓</span>
                    )}
                  </div>
                </div>

                <motion.button
                  type="submit"
                  whileTap={{ scale: 0.96 }}
                  disabled={savingProduct}
                  className="w-full mt-2 bg-[#0D4F3C] hover:bg-[#093B2C] text-[#D9F99D] font-extrabold text-sm py-3.5 rounded-2xl shadow-sm transition-colors"
                >
                  {savingProduct ? "Saving..." : editingProduct ? "Save Changes" : "Add Vegetable"}
                </motion.button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}