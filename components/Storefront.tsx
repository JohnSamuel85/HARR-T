"use client";

import { useState, useEffect, useLayoutEffect, useMemo, useCallback, useRef, startTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import confetti from "canvas-confetti";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import {
  Product,
  StoreSettings,
  CartItem,
  Order,
  SupportTicket,
  SupportMessage,
  ReferralSummary,
} from "@/lib/types";
import {
  IOS_SPRING,
  IOS_SHEET_SPRING,
  IOS_PAGE_TRANSITION,
} from "@/lib/motion";
import { fetchDrivingRoute, calculateDeliveryQuote } from "@/lib/delivery";
import { VeggieIllustration } from "./VeggieArt";
import BrandSplash from "./BrandSplash";
import StorefrontHero, { DishKitOption } from "./StorefrontHero";
import CategoryBrowser from "./CategoryBrowser";
import OrdersHistory from "./OrdersHistory";
import AccountProfile from "./AccountProfile";
import LocationPickerModal from "./LocationPickerModal";
import ActiveOrdersDock from "./ActiveOrdersDock";
import ProductDetailModal from "./ProductDetailModal";
import { getProducePalette } from "@/lib/producePalette";
import {
  IconCleaverSlice,
  IconExpressTimer,
  IconDoorstepPin,
  IconSupportHeadset,
  IconProfileUser,
  IconHomeKitchen,
  IconBentoCategories,
  IconMandiBasket,
  IconSearchProduce,
  IconGiftPack,
  IconPlus,
  IconMinus,
  IconCheckCircle,
  IconClose,
  IconArrowRight,
  IconSignIn,
  IconGpsTarget,
  IconDeliveryVan,
  IconLayersAll,
  IconChevronRight,
  IconChevronDown,
  IconSoundWave,
  IconSoundMuted,
  IconExpandShowcase,
} from "./PrepitIcons";
import {
  playAddChime,
  playChopSound,
  playOrderSuccessSound,
  playWeightTick,
  playStudioOpen,
  playCartSnap,
} from "@/lib/sound";

type AppTab = "home" | "categories" | "orders" | "account";

const VALID_TABS: readonly AppTab[] = ["home", "categories", "orders", "account"];

function parseTabParam(raw: string | null): AppTab {
  return raw && VALID_TABS.includes(raw as AppTab) ? (raw as AppTab) : "home";
}

function calculateItemUnitPrice(product: Product, grams: number, cut: string): number {
  const mult = grams / 250;
  const base = Number(product.base_price_250g) * mult;
  const cutCost = cut !== "Whole" ? Number(product.cutting_charge) * mult : 0;
  return Math.round(base + cutCost);
}

function resetContainerScrollInstant(scroller: HTMLDivElement | null) {
  if (!scroller) {
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
    return;
  }

  scroller.scrollTo({ top: 0, behavior: "instant" });

  // On coarse touch screens (iOS Safari / Android Chrome), flush native momentum inertia
  // so ongoing swipe velocity cannot drift the destination tab after switching.
  if (
    typeof window !== "undefined" &&
    window.matchMedia?.("(pointer: coarse)").matches
  ) {
    scroller.style.overflowY = "hidden";
    scroller.scrollTop = 0;
    window.requestAnimationFrame(() => {
      scroller.style.overflowY = "";
    });
  }
}

const DOUBLE_TAP_INTERVAL_MS = 320;

function BottomNavDock({
  activeTab,
  isSearching,
  hasActiveOngoingOrder,
  openTicketsCount,
  hasReferralCredit,
  onSelectTab,
  onDoubleTapHome,
}: {
  activeTab: AppTab;
  isSearching: boolean;
  hasActiveOngoingOrder: boolean;
  openTicketsCount: number;
  hasReferralCredit: boolean;
  onSelectTab: (tab: AppTab) => void;
  onDoubleTapHome: () => void;
}) {
  const navPointerRef = useRef<{
    pointerId: number;
    tab: AppTab;
    startX: number;
    startY: number;
  } | null>(null);
  const lastNavTouchDecisionRef = useRef<{ tab: AppTab; at: number } | null>(null);
  const lastHomeTapAtRef = useRef<number>(0);

  const handleNavTrigger = useCallback(
    (tabId: AppTab, tapTimestamp: number) => {
      if (tabId !== "home") {
        lastHomeTapAtRef.current = 0;
        onSelectTab(tabId);
        return;
      }

      const isDoubleTap =
        lastHomeTapAtRef.current > 0 &&
        tapTimestamp - lastHomeTapAtRef.current <= DOUBLE_TAP_INTERVAL_MS;

      if (isDoubleTap) {
        lastHomeTapAtRef.current = 0;
        onSelectTab("home");
        onDoubleTapHome();
        return;
      }

      lastHomeTapAtRef.current = tapTimestamp;
      onSelectTab("home");
    },
    [onSelectTab, onDoubleTapHome]
  );

  const navItems: {
    id: AppTab;
    label: string;
    icon: typeof IconHomeKitchen;
    hasDot?: boolean;
  }[] = [
    { id: "home", label: "Home", icon: IconHomeKitchen },
    { id: "categories", label: "Categories", icon: IconBentoCategories },
    {
      id: "orders",
      label: "Orders",
      icon: IconMandiBasket,
      hasDot: hasActiveOngoingOrder,
    },
    {
      id: "account",
      label: "Account",
      icon: IconProfileUser,
      hasDot: openTicketsCount > 0 || hasReferralCredit,
    },
  ];

  return (
    <nav
      aria-label="Primary App Navigation"
      className="fixed bottom-[calc(0.75rem+env(safe-area-inset-bottom))] left-3 right-3 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:w-[440px] z-40 prepit-glass-dock rounded-full p-1.5 touch-manipulation select-none"
    >
      <div className="grid grid-cols-4 gap-1">
        {navItems.map((nav) => {
          const Icon = nav.icon;
          const isActive = activeTab === nav.id && !isSearching;
          return (
            <motion.button
              key={nav.id}
              type="button"
              whileTap={{ scale: 0.92 }}
              onPointerDown={(e) => {
                if (e.pointerType === "mouse") return;
                navPointerRef.current = {
                  pointerId: e.pointerId,
                  tab: nav.id,
                  startX: e.clientX,
                  startY: e.clientY,
                };
              }}
              onPointerCancel={(e) => {
                if (e.pointerType === "mouse") return;
                navPointerRef.current = null;
                lastNavTouchDecisionRef.current = {
                  tab: nav.id,
                  at: e.timeStamp,
                };
              }}
              onPointerUp={(e) => {
                if (e.pointerType === "mouse") return;
                const gesture = navPointerRef.current;
                navPointerRef.current = null;
                if (
                  !gesture ||
                  gesture.pointerId !== e.pointerId ||
                  gesture.tab !== nav.id
                ) {
                  return;
                }
                lastNavTouchDecisionRef.current = {
                  tab: nav.id,
                  at: e.timeStamp,
                };
                const moved = Math.hypot(
                  e.clientX - gesture.startX,
                  e.clientY - gesture.startY
                );
                const rect = e.currentTarget.getBoundingClientRect();
                const withinBounds =
                  e.clientX >= rect.left - 10 &&
                  e.clientX <= rect.right + 10 &&
                  e.clientY >= rect.top - 10 &&
                  e.clientY <= rect.bottom + 10;
                if (moved > 12 || !withinBounds) {
                  return;
                }
                handleNavTrigger(nav.id, e.timeStamp);
              }}
              onClick={(e) => {
                const recentTouch = lastNavTouchDecisionRef.current;
                if (
                  e.detail !== 0 &&
                  recentTouch &&
                  recentTouch.tab === nav.id &&
                  e.timeStamp - recentTouch.at < 500
                ) {
                  lastNavTouchDecisionRef.current = null;
                  return;
                }
                handleNavTrigger(nav.id, e.timeStamp);
              }}
              onDoubleClick={
                nav.id === "home" ? (e) => e.preventDefault() : undefined
              }
              className="relative flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 py-2 px-2 rounded-full touch-manipulation select-none"
            >
              {isActive && (
                <motion.span
                  layoutId="bottom-nav-pill"
                  transition={IOS_SPRING}
                  className="absolute inset-0 rounded-full bg-[#0D4F3C] shadow-md shadow-[#0D4F3C]/25"
                />
              )}

              <div className="relative z-10">
                <Icon
                  className={`w-4 h-4 sm:w-[17px] sm:h-[17px] transition-colors ${
                    isActive ? "text-[#D9F99D]" : "text-[#5C6B63]"
                  }`}
                />
                {nav.hasDot && (
                  <span className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-[#D9F99D] ring-2 ring-[#0D4F3C]" />
                )}
              </div>
              <span
                className={`relative z-10 text-[10px] sm:text-xs tracking-tight transition-colors ${
                  isActive
                    ? "font-extrabold text-[#D9F99D]"
                    : "font-bold text-[#5C6B63]"
                }`}
              >
                {nav.label}
              </span>
            </motion.button>
          );
        })}
      </div>
    </nav>
  );
}

type ExtendedStoreSettings = StoreSettings & {
  self_delivery_radius_km?: number;
  max_extended_radius_km?: number;
  parcel_base_fare?: number;
  parcel_per_km_rate?: number;
};

const SAVED_LOCATION_STORAGE_KEY = "prepit_customer_saved_location_v1";

const WEIGHT_OPTIONS = [
  { label: "250g", grams: 250 },
  { label: "500g", grams: 500 },
  { label: "1kg", grams: 1000 },
];

const COOKING_NOTES = [
  "Cut slightly big",
  "Keep coriander unwashed",
  "Leave at security gate",
  "Call on arrival",
];

const ISSUE_CATEGORIES = [
  "Spoiled / Fouled Produce",
  "Wrong Product Delivered",
  "Missing Item in Pack",
  "Cut Style Mismatch",
  "Delivery Delay / Other",
];

const DISH_KITS: DishKitOption[] = [
  {
    name: "Sambar Prep",
    subtitle: "Cubed & ready for simmering",
    keywords: ["onion", "tomato", "carrot", "lady finger", "ridge gourd"],
  },
  {
    name: "Daily Stir-Fry",
    subtitle: "Evenly sliced for quick tadka",
    keywords: ["lady finger", "carrot", "onion"],
  },
  {
    name: "Biryani Base",
    subtitle: "Fine julienne & peeled aromatics",
    keywords: ["onion", "tomato", "garlic"],
  },
];

function generateComplaintCode(): string {
  const digits = Math.floor(1000 + Math.random() * 9000);
  return `CMP-${digits}`;
}

export default function Storefront({
  products: initialProducts,
  settings: initialSettings,
}: {
  products: Product[];
  settings: StoreSettings;
}) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const chatBottomRef = useRef<HTMLDivElement | null>(null);
  const [freshCatalog, setFreshCatalog] = useState<{
    products: Product[];
    settings: StoreSettings;
  } | null>(null);
  const products = freshCatalog?.products ?? initialProducts;
  const settings = freshCatalog?.settings ?? initialSettings;
  const extSettings = settings as ExtendedStoreSettings;
  const refreshInFlightRef = useRef(false);

  const [activeTab, setActiveTab] = useState<AppTab>("home");
  const [mountedTabs, setMountedTabs] = useState<Record<AppTab, boolean>>({
    home: true,
    categories: false,
    orders: false,
    account: false,
  });
  const activeTabRef = useRef<AppTab>("home");
  const prevCommittedTabRef = useRef<AppTab>("home");
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const [supportOpenSignal, setSupportOpenSignal] = useState(0);

  const [user, setUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const userRef = useRef<User | null>(null);
  const gpsTriggeredForUserRef = useRef<string | null>(null);

  const [muted, setMuted] = useState(false);
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const [selectedDish, setSelectedDish] = useState<DishKitOption>(DISH_KITS[0]);

  const [selectedWeights, setSelectedWeights] = useState<Record<string, number>>({});
  const [selectedCuts, setSelectedCuts] = useState<Record<string, string>>({});

  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);
  const [unlockedFreeDelivery, setUnlockedFreeDelivery] = useState(false);
  const [unlockedFreeGift, setUnlockedFreeGift] = useState(false);

  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [flatAddress, setFlatAddress] = useState("");
  const [landmark, setLandmark] = useState("");
  const [deliverySlot, setDeliverySlot] = useState("Morning 7–9 AM");
  const [selectedNotes, setSelectedNotes] = useState<string[]>([]);

  const [gpsCoords, setGpsCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [roadDistanceKm, setRoadDistanceKm] = useState<number | null>(null);
  const [roadDurationMinutes, setRoadDurationMinutes] = useState<number | null>(null);
  const [gpsStatus, setGpsStatus] = useState<
    "idle" | "loading" | "ok" | "out_of_range" | "error"
  >("idle");
  const [gpsMessage, setGpsMessage] = useState("");
  const [showLocationPrompt, setShowLocationPrompt] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [orderPlacedBanner, setOrderPlacedBanner] = useState<{
    id: string;
    total: number;
    userId: string;
    complimentaryItem?: string | null;
    discountApplied?: number;
  } | null>(null);

  const [userOrders, setUserOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  const [referralSummary, setReferralSummary] = useState<ReferralSummary | null>(null);
  const [referralInput, setReferralInput] = useState("");
  const [applyingReferral, setApplyingReferral] = useState(false);
  const [referralFeedback, setReferralFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [loadingTickets, setLoadingTickets] = useState(false);
  const [activeTicket, setActiveTicket] = useState<SupportTicket | null>(null);
  const [ticketMessages, setTicketMessages] = useState<SupportMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);

  const [newIssueType, setNewIssueType] = useState(ISSUE_CATEGORIES[0]);
  const [newTicketOrderId, setNewTicketOrderId] = useState<string>("");
  const [newTicketMessage, setNewTicketMessage] = useState("");
  const [creatingTicket, setCreatingTicket] = useState(false);

  const [chatReplyText, setChatReplyText] = useState("");
  const [sendingReply, setSendingReply] = useState(false);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  useLayoutEffect(() => {
    if (prevCommittedTabRef.current === activeTab) return;
    prevCommittedTabRef.current = activeTab;
    resetContainerScrollInstant(scrollContainerRef.current);
  }, [activeTab]);

  const switchTab = useCallback(
    (
      tab: AppTab,
      options?: {
        resetScroll?: boolean;
        skipHistory?: boolean;
        keepSupportSignal?: boolean;
      }
    ) => {
      if (!options?.keepSupportSignal) {
        setSupportOpenSignal(0);
      }

      const prevTab = activeTabRef.current;
      if (tab === prevTab) {
        if (options?.resetScroll !== false) {
          const scroller = scrollContainerRef.current;
          if (scroller) {
            scroller.scrollTo({ top: scroller.scrollTop, behavior: "instant" });
            scroller.scrollTo({ top: 0, behavior: "smooth" });
          } else if (typeof window !== "undefined") {
            window.scrollTo({ top: 0, behavior: "smooth" });
          }
        }
        return;
      }

      resetContainerScrollInstant(scrollContainerRef.current);
      activeTabRef.current = tab;
      setMountedTabs((prev) => (prev[tab] ? prev : { ...prev, [tab]: true }));
      setActiveTab(tab);

      if (typeof window !== "undefined" && !options?.skipHistory) {
        const params = new URLSearchParams(window.location.search);
        if (tab === "home") {
          params.delete("tab");
        } else {
          params.set("tab", tab);
        }
        const qs = params.toString();
        const nextUrl = qs
          ? `${window.location.pathname}?${qs}`
          : window.location.pathname;
        const prevState =
          window.history.state && typeof window.history.state === "object"
            ? window.history.state
            : {};
        window.history.pushState({ ...prevState, prepitTab: tab }, "", nextUrl);
      }
    },
    []
  );

  const handleBottomNavActivate = useCallback(
    (tab: AppTab) => {
      playWeightTick(muted, 1.1);
      setSearch("");
      switchTab(tab);
    },
    [muted, switchTab]
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const refParam = params.get("ref");
    const initialTab = parseTabParam(params.get("tab"));

    queueMicrotask(() => {
      try {
        const savedMute = localStorage.getItem("prepit_sound_muted_v1");
        if (savedMute === "true") setMuted(true);
      } catch { }
      if (refParam) {
        setReferralInput(refParam.trim().toUpperCase());
      }
      if (initialTab !== "home") {
        switchTab(initialTab, { skipHistory: true, resetScroll: true });
      }
    });

    const handlePopState = () => {
      const nextParams = new URLSearchParams(window.location.search);
      const nextTab = parseTabParam(nextParams.get("tab"));
      setSearch("");
      switchTab(nextTab, { skipHistory: true });
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [switchTab]);

  const toggleMuted = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("prepit_sound_muted_v1", String(next));
      } catch { }
      if (!next) {
        playWeightTick(false, 1.2);
      }
      return next;
    });
  }, []);

  const openProductShowcase = useCallback(
    (product: Product) => {
      try {
        playStudioOpen(muted);
      } catch { }
      setActiveProduct(product);
    },
    [muted]
  );

  const handleResetSupportSignal = useCallback(() => {
    setSupportOpenSignal(0);
  }, []);

  const persistLocalLocation = useCallback(
    (lat: number, lng: number, label: string, isCustom: boolean) => {
      try {
        localStorage.setItem(
          SAVED_LOCATION_STORAGE_KEY,
          JSON.stringify({ lat, lng, label, isCustom })
        );
      } catch { }
    },
    []
  );

  const readLocalLocation = useCallback((): {
    lat: number;
    lng: number;
    label: string;
    isCustom?: boolean;
  } | null => {
    try {
      const raw = localStorage.getItem(SAVED_LOCATION_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (
        typeof parsed?.lat === "number" &&
        typeof parsed?.lng === "number" &&
        Number.isFinite(parsed.lat) &&
        Number.isFinite(parsed.lng)
      ) {
        return parsed;
      }
    } catch { }
    return null;
  }, []);

  const reverseGeocodeLocation = useCallback(
    async (lat: number, lng: number, fallbackAddress?: string) => {
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`,
          {
            headers: {
              Accept: "application/json",
            },
          }
        );
        if (res.ok) {
          const data = await res.json();
          const addr = data?.address || {};
          const part1 =
            addr.house_number && addr.road
              ? `${addr.house_number}, ${addr.road}`
              : addr.road ||
              addr.neighbourhood ||
              addr.suburb ||
              addr.residential ||
              addr.quarter ||
              "";
          const part2 =
            addr.suburb && addr.suburb !== part1
              ? addr.suburb
              : addr.city_district || addr.town || addr.city || addr.village || "";
          const part3 =
            addr.city && addr.city !== part2 && addr.city !== part1
              ? addr.city
              : "";

          const formatted = [part1, part2, part3].filter(Boolean).join(", ");
          if (formatted) {
            setGpsMessage(formatted);
            persistLocalLocation(lat, lng, formatted, false);
            return;
          }
          if (typeof data?.display_name === "string" && data.display_name.trim()) {
            const shortDisplay = data.display_name
              .split(",")
              .slice(0, 3)
              .map((s: string) => s.trim())
              .filter(Boolean)
              .join(", ");
            if (shortDisplay) {
              setGpsMessage(shortDisplay);
              persistLocalLocation(lat, lng, shortDisplay, false);
              return;
            }
          }
        }
      } catch { }

      if (fallbackAddress && fallbackAddress.trim()) {
        setGpsMessage(fallbackAddress.trim());
      } else {
        setGpsMessage("Current Location");
      }
    },
    [persistLocalLocation]
  );

  const evaluateDistanceStatus = useCallback(
    async (
      lat: number,
      lng: number,
      fallbackAddress?: string,
      skipReverseGeocode = false
    ) => {
      setGpsCoords({ lat, lng });

      const route = await fetchDrivingRoute(
        Number(settings.shop_lat),
        Number(settings.shop_lng),
        lat,
        lng
      );
      setRoadDistanceKm(route.distanceKm);
      setRoadDurationMinutes(route.durationMinutes);

      const maxKm = Number(extSettings.max_extended_radius_km || 15);
      if (route.distanceKm > maxKm) {
        setGpsStatus("out_of_range");
        setGpsMessage("Delivery unavailable at this location");
      } else {
        setGpsStatus("ok");
        if (fallbackAddress && fallbackAddress.trim()) {
          setGpsMessage(fallbackAddress.trim());
        } else {
          setGpsMessage("Locating address...");
        }
        if (!skipReverseGeocode) {
          reverseGeocodeLocation(lat, lng, fallbackAddress);
        }
      }
    },
    [
      settings.shop_lat,
      settings.shop_lng,
      extSettings.max_extended_radius_km,
      reverseGeocodeLocation,
    ]
  );

  const saveGpsToProfile = useCallback(
    async (userId: string, lat: number, lng: number, addressLabel?: string) => {
      try {
        const payload: Record<string, unknown> = {
          id: userId,
          gps_lat: lat,
          gps_lng: lng,
        };
        if (addressLabel && addressLabel.trim()) {
          payload.flat_address = addressLabel.trim();
        }
        await supabase.from("profiles").upsert(payload, { onConflict: "id" });
      } catch { }
    },
    [supabase]
  );

  const detectLocation = useCallback(
    (targetUser?: User | null) => {
      const activeUser = targetUser !== undefined ? targetUser : userRef.current;

      if (!navigator.geolocation) {
        setGpsStatus("error");
        setGpsMessage("GPS not supported on this browser");
        return;
      }

      setGpsStatus("loading");
      setGpsMessage("Detecting exact location...");
      setShowLocationPrompt(false);

      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          await evaluateDistanceStatus(lat, lng);

          if (activeUser) {
            await saveGpsToProfile(activeUser.id, lat, lng);
          }
        },
        () => {
          setGpsStatus("error");
          setGpsMessage("Tap to set your location");
        },
        { enableHighAccuracy: true, timeout: 10000 }
      );
    },
    [evaluateDistanceStatus, saveGpsToProfile]
  );

  const handleSaveCustomLocation = useCallback(
    async (lat: number, lng: number, label: string) => {
      setShowLocationPrompt(false);
      persistLocalLocation(lat, lng, label, true);
      await evaluateDistanceStatus(lat, lng, label, true);

      if (userRef.current) {
        try {
          const { data: syncedProfile } = await supabase
            .from("profiles")
            .select("flat_address, landmark")
            .eq("id", userRef.current.id)
            .maybeSingle();

          if (syncedProfile?.flat_address) {
            setFlatAddress(syncedProfile.flat_address);
            setLandmark(syncedProfile.landmark || "");
            return;
          }
        } catch { }

        if (!flatAddress.trim()) {
          setFlatAddress(label);
        }
        await saveGpsToProfile(
          userRef.current.id,
          lat,
          lng,
          !flatAddress.trim() ? label : undefined
        );
      } else if (!flatAddress.trim()) {
        setFlatAddress(label);
      }
    },
    [
      supabase,
      persistLocalLocation,
      flatAddress,
      evaluateDistanceStatus,
      saveGpsToProfile,
    ]
  );

  const fetchReferralSummary = useCallback(async () => {
    try {
      const res = await fetch("/api/referrals");
      if (res.ok) {
        const data = (await res.json()) as ReferralSummary;
        setReferralSummary(data);
      }
    } catch { }
  }, []);

  const fetchMyOrders = useCallback(async () => {
    const activeUser = userRef.current;
    if (!activeUser) {
      setUserOrders([]);
      return;
    }
    try {
      const { data, error } = await supabase
        .from("orders")
        .select("*, order_items(*)")
        .eq("user_id", activeUser.id)
        .order("created_at", { ascending: false })
        .limit(20);

      if (!error && Array.isArray(data)) {
        const ownOrdersOnly = (data as (Order & { user_id?: string })[]).filter(
          (ord) => ord.user_id === activeUser.id
        );
        setUserOrders(ownOrdersOnly);
      } else {
        setUserOrders([]);
      }
    } finally {
      setLoadingOrders(false);
    }
  }, [supabase]);

  const fetchMyTickets = useCallback(async () => {
    const activeUser = userRef.current;
    if (!activeUser) return;
    try {
      const { data, error } = await supabase
        .from("support_tickets")
        .select("*")
        .eq("user_id", activeUser.id)
        .order("updated_at", { ascending: false });

      if (!error && Array.isArray(data)) {
        const list = data as SupportTicket[];
        setTickets(list);
        setActiveTicket((prev) =>
          prev ? list.find((t) => t.id === prev.id) || prev : null
        );
      }
    } finally {
      setLoadingTickets(false);
    }
  }, [supabase]);

  const clearUserSpecificState = useCallback(() => {
    gpsTriggeredForUserRef.current = null;
    setUserOrders([]);
    setOrderPlacedBanner(null);
    setReferralSummary(null);
    setTickets([]);
    setActiveTicket(null);
    setTicketMessages([]);
    setCustomerName("");
    setCustomerPhone("");
    setFlatAddress("");
    setLandmark("");
    setGpsCoords(null);
    setRoadDistanceKm(null);
    setRoadDurationMinutes(null);
    setGpsStatus("idle");
    setGpsMessage("");
    setShowLocationPrompt(false);
    setSupportOpenSignal(0);
  }, []);

  const loadProfileForUser = useCallback(
    async (currentUser: User) => {
      const { data: profile } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", currentUser.id)
        .single();

      const localSaved = readLocalLocation();

      if (profile) {
        setCustomerName(profile.full_name || "");
        setCustomerPhone(profile.phone || "");
        setFlatAddress(profile.flat_address || localSaved?.label || "");
        setLandmark(profile.landmark || "");

        if (localSaved?.isCustom) {
          await evaluateDistanceStatus(
            localSaved.lat,
            localSaved.lng,
            localSaved.label,
            true
          );
          setShowLocationPrompt(false);
        } else if (typeof profile.gps_lat === "number" && typeof profile.gps_lng === "number") {
          await evaluateDistanceStatus(
            profile.gps_lat,
            profile.gps_lng,
            profile.flat_address || localSaved?.label || undefined
          );
          setShowLocationPrompt(false);
        } else if (localSaved) {
          await evaluateDistanceStatus(
            localSaved.lat,
            localSaved.lng,
            localSaved.label,
            true
          );
          setShowLocationPrompt(false);
        } else if (gpsTriggeredForUserRef.current !== currentUser.id) {
          gpsTriggeredForUserRef.current = currentUser.id;
          setShowLocationPrompt(true);
          detectLocation(currentUser);
        }
      } else {
        setCustomerName(currentUser.user_metadata?.full_name || "");
        setCustomerPhone(currentUser.user_metadata?.phone || "");
        setFlatAddress(localSaved?.label || "");
        setLandmark("");
        if (localSaved) {
          await evaluateDistanceStatus(
            localSaved.lat,
            localSaved.lng,
            localSaved.label,
            true
          );
          setShowLocationPrompt(false);
        } else if (gpsTriggeredForUserRef.current !== currentUser.id) {
          gpsTriggeredForUserRef.current = currentUser.id;
          setShowLocationPrompt(true);
          detectLocation(currentUser);
        }
      }

      fetchReferralSummary();
      fetchMyOrders();
      fetchMyTickets();
    },
    [
      supabase,
      readLocalLocation,
      evaluateDistanceStatus,
      detectLocation,
      fetchReferralSummary,
      fetchMyOrders,
      fetchMyTickets,
    ]
  );

  const refreshAppData = useCallback(async () => {
    if (refreshInFlightRef.current) return;
    refreshInFlightRef.current = true;

    try {
      startTransition(() => {
        router.refresh();
      });

      const activeUser = userRef.current;
      const catalogPromise = Promise.all([
        supabase
          .from("products")
          .select("*")
          .eq("is_in_stock", true)
          .order("created_at", { ascending: true }),
        supabase.from("store_settings").select("*").eq("id", 1).single(),
      ]);

      const userTasks: Promise<unknown>[] = [];
      if (activeUser) {
        userTasks.push(
          fetchMyOrders(),
          fetchMyTickets(),
          fetchReferralSummary(),
          Promise.resolve(
            supabase
              .from("profiles")
              .select("full_name, phone, flat_address, landmark")
              .eq("id", activeUser.id)
              .single()
          ).then(({ data: profile }) => {
            if (profile) {
              if (profile.full_name) setCustomerName(profile.full_name);
              if (profile.phone) setCustomerPhone(profile.phone);
              if (profile.flat_address) setFlatAddress(profile.flat_address);
              if (profile.landmark) setLandmark(profile.landmark);
            }
          })
        );
      }

      const [[prodRes, settingsRes]] = await Promise.all([
        catalogPromise,
        Promise.allSettled(userTasks),
      ]);

      const nextProducts =
        !prodRes.error && Array.isArray(prodRes.data)
          ? (prodRes.data as Product[])
          : null;
      const nextSettings =
        !settingsRes.error && settingsRes.data
          ? (settingsRes.data as StoreSettings)
          : null;

      if (nextProducts || nextSettings) {
        setFreshCatalog((prev) => ({
          products: nextProducts ?? prev?.products ?? initialProducts,
          settings: nextSettings ?? prev?.settings ?? initialSettings,
        }));
      }

      if (activeUser && typeof window !== "undefined") {
        window.dispatchEvent(new Event("prepit-order-reviewed"));
      }
    } catch {
      // Retain existing state if network is temporarily unavailable
    } finally {
      refreshInFlightRef.current = false;
    }
  }, [
    router,
    supabase,
    fetchMyOrders,
    fetchMyTickets,
    fetchReferralSummary,
    initialProducts,
    initialSettings,
  ]);

  useEffect(() => {
    let active = true;

    const initSession = async () => {
      const {
        data: { user: currentUser },
      } = await supabase.auth.getUser();

      if (!active) return;
      userRef.current = currentUser;
      setUser(currentUser);
      setAuthChecked(true);

      if (currentUser) {
        await loadProfileForUser(currentUser);
      } else {
        clearUserSpecificState();
        const localSaved = readLocalLocation();
        if (localSaved) {
          await evaluateDistanceStatus(
            localSaved.lat,
            localSaved.lng,
            localSaved.label,
            true
          );
        } else {
          detectLocation(null);
        }
      }
    };

    initSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
      const nextUser = session?.user ?? null;
      const prevId = userRef.current?.id;
      userRef.current = nextUser;
      setUser(nextUser);
      setAuthChecked(true);

      if (prevId !== nextUser?.id) {
        clearUserSpecificState();
        if (nextUser) {
          await loadProfileForUser(nextUser);
        } else {
          const localSaved = readLocalLocation();
          if (localSaved) {
            await evaluateDistanceStatus(
              localSaved.lat,
              localSaved.lng,
              localSaved.label,
              true
            );
          } else {
            detectLocation(null);
          }
        }
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [
    supabase,
    clearUserSpecificState,
    loadProfileForUser,
    readLocalLocation,
    evaluateDistanceStatus,
    detectLocation,
  ]);

  const hasActiveOngoingOrder = useMemo(
    () => userOrders.some((o) => o.status !== "Delivered"),
    [userOrders]
  );

  useEffect(() => {
    if (!user || (!hasActiveOngoingOrder && activeTab !== "orders")) return;

    const channel = supabase
      .channel(`user-orders-${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "orders",
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          const updated = payload.new as Order & { user_id?: string };
          if (updated.user_id !== user.id) return;
          setUserOrders((prev) =>
            prev.map((o) =>
              o.id === updated.id ? { ...o, ...updated } : o
            )
          );
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase, user, hasActiveOngoingOrder, activeTab]);

  useEffect(() => {
    if (activeTab !== "orders" || !user || !hasActiveOngoingOrder) return;
    const timer = setInterval(() => {
      fetchMyOrders();
    }, 8000);
    return () => clearInterval(timer);
  }, [activeTab, user, hasActiveOngoingOrder, fetchMyOrders]);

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
            chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
          }, 80);
        }
      } finally {
        setLoadingMessages(false);
      }
    },
    [supabase]
  );

  const handleOpenSupportForOrder = useCallback(
    (orderId: string) => {
      if (!user) {
        router.push("/login");
        return;
      }
      setSearch("");
      setActiveTicket(null);
      setNewTicketOrderId(orderId);
      setSupportOpenSignal((n) => n + 1);
      switchTab("account", { resetScroll: false, keepSupportSignal: true });
    },
    [user, router, switchTab]
  );

  const handleOpenSupportFromHeader = useCallback(() => {
    if (!user) {
      router.push("/login");
      return;
    }
    setSearch("");
    setActiveTicket(null);
    setSupportOpenSignal((n) => n + 1);
    switchTab("account", { resetScroll: false, keepSupportSignal: true });
  }, [user, router, switchTab]);

  const handleSelectTicket = (ticket: SupportTicket) => {
    setActiveTicket(ticket);
    setLoadingMessages(true);
    fetchTicketMessages(ticket.id);
  };

  const handleEndChat = async (ticket: SupportTicket) => {
    if (ticket.status !== "Resolved") {
      const { error } = await supabase
        .from("support_tickets")
        .update({
          status: "Resolved",
          updated_at: new Date().toISOString(),
        })
        .eq("id", ticket.id);

      if (!error) {
        await fetchMyTickets();
      }
    }
    setActiveTicket(null);
    setTicketMessages([]);
  };

  useEffect(() => {
    if (activeTab !== "account" || !user) return;

    const channel = supabase
      .channel(`customer-support-${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "support_messages",
        },
        (payload) => {
          const msg = payload.new as SupportMessage;
          if (activeTicket && msg.ticket_id === activeTicket.id) {
            setTicketMessages((prev) =>
              prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]
            );
            setTimeout(() => {
              chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
            }, 60);
          }
          fetchMyTickets();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "support_tickets",
          filter: `user_id=eq.${user.id}`,
        },
        () => {
          fetchMyTickets();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [activeTab, user, activeTicket, supabase, fetchMyTickets]);

  const handleCreateComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !newTicketMessage.trim()) return;

    setCreatingTicket(true);
    try {
      const ticketId = crypto.randomUUID();
      const complaintCode = generateComplaintCode();
      const displayName =
        customerName.trim() ||
        user.user_metadata?.full_name ||
        user.email?.split("@")[0] ||
        "Customer";

      const { error: ticketErr } = await supabase.from("support_tickets").insert({
        id: ticketId,
        complaint_code: complaintCode,
        user_id: user.id,
        order_id: newTicketOrderId || null,
        customer_name: displayName,
        customer_phone: customerPhone.trim() || null,
        issue_type: newIssueType,
        status: "Open",
      });

      if (ticketErr) throw ticketErr;

      const { error: msgErr } = await supabase.from("support_messages").insert({
        id: crypto.randomUUID(),
        ticket_id: ticketId,
        sender_role: "customer",
        sender_name: displayName,
        message: newTicketMessage.trim(),
      });

      if (msgErr) throw msgErr;

      const createdTicket: SupportTicket = {
        id: ticketId,
        complaint_code: complaintCode,
        user_id: user.id,
        order_id: newTicketOrderId || null,
        customer_name: displayName,
        customer_phone: customerPhone.trim() || null,
        issue_type: newIssueType,
        status: "Open",
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      setNewTicketMessage("");
      setNewTicketOrderId("");
      await fetchMyTickets();
      handleSelectTicket(createdTicket);
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Could not raise complaint.");
    } finally {
      setCreatingTicket(false);
    }
  };

  const handleSendCustomerReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !activeTicket || !chatReplyText.trim()) return;

    setSendingReply(true);
    const text = chatReplyText.trim();
    setChatReplyText("");

    try {
      const displayName =
        customerName.trim() ||
        user.user_metadata?.full_name ||
        user.email?.split("@")[0] ||
        "Customer";

      const { error } = await supabase.from("support_messages").insert({
        id: crypto.randomUUID(),
        ticket_id: activeTicket.id,
        sender_role: "customer",
        sender_name: displayName,
        message: text,
      });

      if (error) throw error;
      fetchTicketMessages(activeTicket.id);
    } catch (err: unknown) {
      setChatReplyText(text);
      alert(err instanceof Error ? err.message : "Could not send message.");
    } finally {
      setSendingReply(false);
    }
  };

  const handleApplyReferralCode = async () => {
    if (!user) {
      router.push("/login");
      return;
    }
    if (!referralInput.trim()) return;

    setApplyingReferral(true);
    setReferralFeedback(null);
    try {
      const res = await fetch("/api/referrals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ referral_code: referralInput.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setReferralFeedback({
          type: "err",
          text: data.error || "Could not apply referral code.",
        });
      } else {
        setReferralFeedback({
          type: "ok",
          text: `Linked with ${data.referrer_name}. Complete your first order to unlock their reward!`,
        });
        fetchReferralSummary();
      }
    } catch {
      setReferralFeedback({ type: "err", text: "Network error applying code." });
    } finally {
      setApplyingReferral(false);
    }
  };

  const handleCopyReferralCode = () => {
    if (!referralSummary?.referral_code) return;
    navigator.clipboard?.writeText(referralSummary.referral_code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleShareReferralWhatsApp = () => {
    if (!referralSummary?.referral_code) return;
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const pct = referralSummary.discount_percent || 20;
    const shareText = `Order farm-fresh, RO-washed pre-cut vegetables on Prepit! Use my referral code *${referralSummary.referral_code}* on your first order so I get ${pct}% off my next basket: ${origin}/?ref=${referralSummary.referral_code}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, "_blank");
  };

  const handleSignOut = useCallback(async () => {
    clearUserSpecificState();
    await supabase.auth.signOut();
    userRef.current = null;
    setUser(null);
    switchTab("home", { resetScroll: true });
    router.refresh();
  }, [clearUserSpecificState, supabase.auth, switchTab, router]);

  const categories = useMemo(() => {
    const cats = Array.from(new Set(products.map((p) => p.category)));
    return ["All", ...cats];
  }, [products]);

  const searchResults = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return [];
    return products.filter(
      (p) =>
        p.name_en.toLowerCase().includes(q) || p.name_local.toLowerCase().includes(q)
    );
  }, [products, search]);

  const homeFilteredProducts = useMemo(() => {
    if (activeCategory === "All") return products;
    return products.filter((p) => p.category === activeCategory);
  }, [products, activeCategory]);

  const activeDetailProducts = useMemo(() => {
    if (search.trim().length > 0) return searchResults;
    return homeFilteredProducts;
  }, [search, searchResults, homeFilteredProducts]);

  const resolvedActiveProduct = useMemo(() => {
    if (!activeProduct) return null;
    return products.find((p) => p.id === activeProduct.id) ?? activeProduct;
  }, [activeProduct, products]);

  const kitProducts = useMemo(() => {
    return products.filter((p) =>
      selectedDish.keywords.some((kw) => p.name_en.toLowerCase().includes(kw))
    );
  }, [products, selectedDish]);

  const kitTotalPrice = useMemo(() => {
    return kitProducts.reduce((sum, p) => {
      const cut = p.cut_styles.find((c) => c !== "Whole") || "Whole";
      const charge = cut !== "Whole" ? Number(p.cutting_charge) : 0;
      return sum + Number(p.base_price_250g) + charge;
    }, 0);
  }, [kitProducts]);

  const getProductWeight = useCallback(
    (productId: string) => selectedWeights[productId] || 250,
    [selectedWeights]
  );
  const getProductCut = useCallback(
    (product: Product) => {
      if (selectedCuts[product.id]) return selectedCuts[product.id];
      return product.cut_styles.find((c) => c !== "Whole") || product.cut_styles[0] || "Whole";
    },
    [selectedCuts]
  );

  const calculateUnitPrice = useCallback(
    (product: Product, grams: number, cut: string) =>
      calculateItemUnitPrice(product, grams, cut),
    []
  );

  const addToCart = useCallback(
    (product: Product, customGrams?: number, customCut?: string) => {
      const grams = customGrams || getProductWeight(product.id);
      const cut = customCut || getProductCut(product);
      const unitPrice = calculateItemUnitPrice(product, grams, cut);
      const key = `${product.id}_${grams}_${cut}`;

      try {
        playAddChime(muted);
        if (typeof navigator !== "undefined" && navigator.vibrate) {
          navigator.vibrate(15);
        }
      } catch { }

      setCart((prev) => {
        const existing = prev.find((item) => item.key === key);
        if (existing) {
          return prev.map((item) =>
            item.key === key ? { ...item, quantity: item.quantity + 1 } : item
          );
        }
        return [
          ...prev,
          { key, product, weight_grams: grams, cut_style: cut, quantity: 1, unit_price: unitPrice },
        ];
      });
    },
    [getProductWeight, getProductCut, muted]
  );

  const updateQty = useCallback((key: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => (item.key === key ? { ...item, quantity: item.quantity + delta } : item))
        .filter((item) => item.quantity > 0)
    );
  }, []);

  const addKitToCart = useCallback(() => {
    try {
      playAddChime(muted);
    } catch { }

    setCart((prev) => {
      const next = [...prev];
      kitProducts.forEach((p) => {
        const cut = p.cut_styles.find((c) => c !== "Whole") || "Whole";
        const unitPrice = calculateItemUnitPrice(p, 250, cut);
        const key = `${p.id}_250_${cut}`;
        const idx = next.findIndex((item) => item.key === key);
        if (idx >= 0) {
          next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
        } else {
          next.push({
            key,
            product: p,
            weight_grams: 250,
            cut_style: cut,
            quantity: 1,
            unit_price: unitPrice,
          });
        }
      });
      return next;
    });
    setIsCartOpen(true);
  }, [kitProducts, muted]);

  const handleReorderOrder = useCallback(
    (order: Order) => {
      const orderItems = order.order_items || [];
      if (orderItems.length === 0) return;

      let addedCount = 0;
      setCart((prev) => {
        const next = [...prev];
        for (const item of orderItems) {
          const matchedProduct =
            products.find((p) => p.id === item.product_id) ||
            products.find(
              (p) => p.name_en.toLowerCase() === item.product_name.toLowerCase()
            );

          if (!matchedProduct || matchedProduct.is_in_stock === false) continue;

          const unitPrice = calculateItemUnitPrice(
            matchedProduct,
            item.weight_grams,
            item.cut_style
          );
          const key = `${matchedProduct.id}_${item.weight_grams}_${item.cut_style}`;
          const existingIdx = next.findIndex((c) => c.key === key);

          if (existingIdx >= 0) {
            next[existingIdx] = {
              ...next[existingIdx],
              quantity: next[existingIdx].quantity + item.quantity,
            };
          } else {
            next.push({
              key,
              product: matchedProduct,
              weight_grams: item.weight_grams,
              cut_style: item.cut_style,
              quantity: item.quantity,
              unit_price: unitPrice,
            });
          }
          addedCount += 1;
        }
        return next;
      });

      if (addedCount > 0) {
        try {
          playAddChime(muted);
        } catch { }
        setIsCartOpen(true);
      } else {
        alert("Items from this past order are currently out of stock today.");
      }
    },
    [products, muted]
  );

  const handleSelectShowcaseTile = useCallback(
    (categoryMatch: string) => {
      try {
        playChopSound(muted);
      } catch { }
      const exists = categories.includes(categoryMatch);
      setActiveCategory(exists ? categoryMatch : "All");
      switchTab("categories", { resetScroll: true });
    },
    [categories, muted, switchTab]
  );

  const handleSelectDish = useCallback(
    (dish: DishKitOption) => {
      try {
        playChopSound(muted);
      } catch { }
      setSelectedDish(dish);
    },
    [muted]
  );

  const handleSelectWeight = useCallback((productId: string, grams: number) => {
    setSelectedWeights((prev) => ({ ...prev, [productId]: grams }));
  }, []);

  const handleSelectModalCut = useCallback((product: Product, cut: string) => {
    setSelectedCuts((prev) => ({ ...prev, [product.id]: cut }));
  }, []);

  const handleCloseProductModal = useCallback(() => {
    setActiveProduct(null);
  }, []);

  const handleSelectCut = useCallback(
    (product: Product, cut: string) => {
      try {
        playChopSound(muted);
      } catch { }
      setSelectedCuts((prev) => ({ ...prev, [product.id]: cut }));
    },
    [muted]
  );

  const handleAddSingleProduct = useCallback(
    (product: Product) => addToCart(product),
    [addToCart]
  );

  const handleNavigateHome = useCallback(() => switchTab("home"), [switchTab]);
  const handleNavigateOrders = useCallback(() => switchTab("orders"), [switchTab]);
  const handleRefreshOrders = useCallback(() => {
    setLoadingOrders(true);
    fetchMyOrders();
  }, [fetchMyOrders]);
  const handleOpenLocationModal = useCallback(() => setIsLocationModalOpen(true), []);
  const handleClearActiveTicket = useCallback(() => setActiveTicket(null), []);

  const subtotal = cart.reduce((sum, item) => sum + item.unit_price * item.quantity, 0);
  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
  const freeMin = Number(settings.free_delivery_min || 149);

  const deliveryQuote = useMemo(
    () =>
      calculateDeliveryQuote({
        subtotal,
        distanceKm: roadDistanceKm,
        durationMinutes: roadDurationMinutes,
        deliverySlot,
        freeDeliveryMin: freeMin,
        baseLocalFee: Number(settings.delivery_fee || 20),
        selfDeliveryMaxKm: Number(extSettings.self_delivery_radius_km || 5),
        maxAllowedKm: Number(extSettings.max_extended_radius_km || 15),
        parcelBaseFare: Number(extSettings.parcel_base_fare || 30),
        parcelPerKmRate: Number(extSettings.parcel_per_km_rate || 10),
      }),
    [
      subtotal,
      roadDistanceKm,
      roadDurationMinutes,
      deliverySlot,
      freeMin,
      settings.delivery_fee,
      extSettings.self_delivery_radius_km,
      extSettings.max_extended_radius_km,
      extSettings.parcel_base_fare,
      extSettings.parcel_per_km_rate,
    ]
  );

  const deliveryFee = deliveryQuote.deliveryFee;
  const isExtendedDelivery = deliveryQuote.isExtendedZone;

  const hasReferralCredit = (referralSummary?.available_referral_discounts ?? 0) > 0;
  const referralPercent = Number(
    referralSummary?.discount_percent ?? settings.referral_discount_percent ?? 20
  );
  const referralDiscountAmount =
    hasReferralCredit && subtotal > 0 ? Math.round((subtotal * referralPercent) / 100) : 0;
  const grandTotal = Math.max(0, subtotal - referralDiscountAmount) + deliveryFee;
  const amountNeededForFree = Math.max(0, freeMin - subtotal);

  const freeGiftEnabled = Boolean(settings.free_gift_enabled);
  const freeGiftMin = Number(settings.free_gift_min_amount || 399);
  const freeGiftItemName =
    settings.free_gift_item_name || "Fresh Coriander & Curry Leaves (100g)";
  const amountNeededForFreeGift = Math.max(0, freeGiftMin - subtotal);
  const hasUnlockedFreeGift = freeGiftEnabled && subtotal >= freeGiftMin;

  const openTicketsCount = useMemo(
    () => tickets.filter((t) => t.status !== "Resolved").length,
    [tickets]
  );

  useEffect(() => {
    if (isExtendedDelivery) {
      if (unlockedFreeDelivery) setUnlockedFreeDelivery(false);
      return;
    }
    if (subtotal >= freeMin && !unlockedFreeDelivery && subtotal > 0) {
      setUnlockedFreeDelivery(true);
      confetti({ particleCount: 40, spread: 50, origin: { y: 0.7 } });
    } else if (subtotal < freeMin && unlockedFreeDelivery) {
      setUnlockedFreeDelivery(false);
    }
  }, [isExtendedDelivery, subtotal, freeMin, unlockedFreeDelivery]);

  useEffect(() => {
    if (hasUnlockedFreeGift && !unlockedFreeGift) {
      setUnlockedFreeGift(true);
      confetti({ particleCount: 55, spread: 60, origin: { y: 0.65 } });
    } else if (!hasUnlockedFreeGift && unlockedFreeGift) {
      setUnlockedFreeGift(false);
    }
  }, [hasUnlockedFreeGift, unlockedFreeGift]);

  const toggleNote = (note: string) => {
    setSelectedNotes((prev) =>
      prev.includes(note) ? prev.filter((n) => n !== note) : [...prev, note]
    );
  };

  const placeOrder = async () => {
    if (!user) {
      router.push("/login");
      return;
    }

    if (!customerName.trim() || !customerPhone.trim() || !flatAddress.trim()) {
      alert("Please fill in your Name, Phone Number, and Flat/House Address.");
      return;
    }
    if (gpsStatus === "out_of_range" || !deliveryQuote.inRange) {
      alert("Sorry, delivery is currently unavailable at your location.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer_name: customerName.trim(),
          customer_phone: customerPhone.trim(),
          flat_address: flatAddress.trim(),
          landmark: landmark.trim() || null,
          gps_lat: gpsCoords?.lat ?? null,
          gps_lng: gpsCoords?.lng ?? null,
          distance_km: roadDistanceKm,
          delivery_fee: deliveryFee,
          delivery_slot: deliverySlot,
          cooking_notes: selectedNotes.length > 0 ? selectedNotes.join(", ") : null,
          referral_code: referralInput.trim() || null,
          items: cart.map((item) => ({
            product_id: item.product.id,
            weight_grams: item.weight_grams,
            cut_style: item.cut_style,
            quantity: item.quantity,
          })),
        }),
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "Could not place order. Please try again.");
      }

      try {
        playOrderSuccessSound(muted);
      } catch { }

      confetti({ particleCount: 70, spread: 65, origin: { y: 0.6 } });
      setCart([]);
      setIsCartOpen(false);
      setOrderPlacedBanner({
        id: String(result.orderId).slice(0, 8).toUpperCase(),
        total: result.total,
        userId: user.id,
        complimentaryItem: result.complimentaryItem || null,
        discountApplied: result.discountApplied || 0,
      });
      fetchMyOrders();
      fetchReferralSummary();
      switchTab("orders", { resetScroll: true });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Could not place order. Please try again.";
      alert(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const renderProductCard = (product: Product) => {
    const grams = getProductWeight(product.id);
    const cut = getProductCut(product);
    const price = calculateUnitPrice(product, grams, cut);
    const activeKey = `${product.id}_${grams}_${cut}`;
    const existingCartItem = cart.find((item) => item.key === activeKey);
    const palette = getProducePalette(product);

    return (
      <article
        key={product.id}
        className="group prepit-glass-card prepit-card-3d rounded-[20px] sm:rounded-[24px] p-2.5 sm:p-3.5 flex flex-col justify-between"
      >
        <div>
          <button
            type="button"
            onClick={() => openProductShowcase(product)}
            aria-label={`Inspect ${product.name_en} details`}
            className="relative aspect-[4/3] w-full rounded-2xl border border-white/80 flex items-center justify-center overflow-hidden mb-2.5 cursor-pointer text-left"
            style={{
              background: `radial-gradient(circle at 50% 45%, ${palette.cardGlow}, rgba(241, 247, 244, 0.85))`,
            }}
          >
            <div className="absolute bottom-2.5 w-20 h-3 rounded-full bg-[#0D4F3C]/10 blur-[2px]" />
            {product.image_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={product.image_url}
                alt={product.name_en}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
            ) : (
              <VeggieIllustration
                name={product.name_en}
                className="w-20 h-20 sm:w-24 sm:h-24 group-hover:scale-110 transition-transform duration-500"
              />
            )}
            <span className="absolute top-2 right-2 w-7 h-7 rounded-full bg-white/85 backdrop-blur-md text-[#141C18] opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center shadow-xs">
              <IconExpandShowcase className="w-3.5 h-3.5" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => openProductShowcase(product)}
            className="w-full text-left group/title"
          >
            <h3 className="font-display font-extrabold text-[15px] text-[#141C18] group-hover/title:text-[#0D4F3C] leading-snug line-clamp-1 tracking-tight transition-colors">
              {product.name_en}
            </h3>
            <p className="text-[11px] font-medium text-[#5C6B63] line-clamp-1">
              {product.name_local}
            </p>
          </button>

          <div className="grid grid-cols-3 gap-1 mt-2.5 bg-[#FBF9F5]/85 p-1 rounded-full border border-[#E6E2D8]">
            {WEIGHT_OPTIONS.map((w) => {
              const isSelected = grams === w.grams;
              return (
                <motion.button
                  type="button"
                  key={w.grams}
                  whileTap={{ scale: 0.94 }}
                  onClick={() => {
                    playWeightTick(
                      muted,
                      w.grams === 250 ? 0.95 : w.grams === 500 ? 1.05 : 1.15
                    );
                    setSelectedWeights((prev) => ({
                      ...prev,
                      [product.id]: w.grams,
                    }));
                  }}
                  className={`relative py-1 rounded-full text-[10px] sm:text-[11px] font-extrabold transition-colors tabular-nums ${isSelected ? "text-[#D9F99D]" : "text-[#5C6B63] hover:text-[#141C18]"
                    }`}
                >
                  {isSelected && (
                    <motion.span
                      layoutId={`home-weight-${product.id}`}
                      transition={IOS_SPRING}
                      className="absolute inset-0 bg-[#0D4F3C] rounded-full shadow-xs"
                    />
                  )}
                  <span className="relative z-10">{w.label}</span>
                </motion.button>
              );
            })}
          </div>

          <div className="relative mt-2">
            <IconCleaverSlice className="w-3.5 h-3.5 text-[#0D4F3C] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              value={cut}
              onChange={(e) => {
                try {
                  playChopSound(muted);
                } catch { }
                setSelectedCuts((prev) => ({
                  ...prev,
                  [product.id]: e.target.value,
                }));
              }}
              aria-label={`Select cut style for ${product.name_en}`}
              className="w-full appearance-none bg-[#FBF9F5]/90 hover:bg-[#F1F7F4]/70 border border-[#DCE3DD] rounded-xl pl-7 pr-7 py-1.5 text-[11px] font-bold text-[#141C18] focus:outline-none focus:border-[#0D4F3C] transition-colors cursor-pointer"
            >
              {product.cut_styles.map((style) => (
                <option key={style} value={style}>
                  {style}
                  {style !== "Whole" && Number(product.cutting_charge) > 0
                    ? ` (+₹${Math.round(Number(product.cutting_charge) * (grams / 250))})`
                    : ""}
                </option>
              ))}
            </select>
            <IconChevronDown className="w-3.5 h-3.5 text-[#5C6B63] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        <div className="mt-3 pt-2.5 border-t border-[#F0ECE3] flex items-center justify-between gap-1.5 sm:gap-2">
          <div>
            <span className="font-display font-extrabold text-sm sm:text-base text-[#141C18] tabular-nums tracking-tight">
              ₹{price}
            </span>
            <span className="block text-[10px] font-semibold text-[#5C6B63]">
              {grams >= 1000 ? "1 kg" : `${grams}g`}
            </span>
          </div>

          <AnimatePresence mode="wait" initial={false}>
            {existingCartItem ? (
              <motion.div
                key="stepper"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={IOS_SPRING}
                className="inline-flex items-center bg-[#0D4F3C] text-white rounded-full overflow-hidden shadow-[0_6px_14px_-4px_rgba(13,79,60,0.45)] tabular-nums"
              >
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.85 }}
                  onClick={() => {
                    playCartSnap(muted, false);
                    updateQty(activeKey, -1);
                  }}
                  aria-label="Decrease quantity"
                  className="px-2 sm:px-2.5 py-1.5 sm:py-2 hover:bg-[#072A20] transition-colors"
                >
                  <IconMinus className="w-3.5 h-3.5" />
                </motion.button>
                <motion.span
                  key={existingCartItem.quantity}
                  initial={{ scale: 1.25 }}
                  animate={{ scale: 1 }}
                  transition={IOS_SPRING}
                  className="px-1 sm:px-1.5 text-xs font-extrabold text-[#D9F99D]"
                >
                  {existingCartItem.quantity}
                </motion.span>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.85 }}
                  onClick={() => {
                    playCartSnap(muted, true);
                    updateQty(activeKey, 1);
                  }}
                  aria-label="Increase quantity"
                  className="px-2 sm:px-2.5 py-1.5 sm:py-2 hover:bg-[#072A20] transition-colors"
                >
                  <IconPlus className="w-3.5 h-3.5" />
                </motion.button>
              </motion.div>
            ) : (
              <motion.button
                key="add-btn"
                type="button"
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.92 }}
                whileTap={{ scale: 0.92 }}
                transition={IOS_SPRING}
                onClick={() => addToCart(product)}
                className="bg-[#0D4F3C] hover:bg-[#072A20] text-[#D9F99D] font-extrabold text-xs px-3 sm:px-4 py-1.5 sm:py-2 rounded-full shadow-[0_6px_16px_-6px_rgba(13,79,60,0.45)] transition-colors"
              >
                + ADD
              </motion.button>
            )}
          </AnimatePresence>
        </div>
      </article>
    );
  };

  const resolvedLocationText =
    gpsStatus === "loading"
      ? "Detecting exact location..."
      : gpsMessage || flatAddress || "Set your delivery location";

  const showCartProgressCard = !isExtendedDelivery || freeGiftEnabled;

  return (
    <div className="h-[100dvh] flex flex-col prepit-ambient-canvas text-[#141C18] overflow-hidden">
      <BrandSplash shopName={settings.shop_name || "Prepit"} />

      {/* Isolated scrollable content viewport so fixed navigation responds on a single tap during active scrolling */}
      <div
        ref={scrollContainerRef}
        className="prepit-scroll-container flex-1 min-h-0 overflow-y-auto overflow-x-clip overscroll-y-contain pb-36"
      >

      {/* Sticky Frosted Glass Atelier Header */}
      <header className="sticky top-0 z-30 bg-[#FBF9F5]/80 backdrop-blur-xl text-[#141C18] border-b border-white/85 shadow-[0_8px_28px_-14px_rgba(7,42,32,0.14)] transition-colors duration-300">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5">
          <div className="flex items-start sm:items-center justify-between gap-2 sm:gap-3">
            <div className="flex items-center gap-3 sm:gap-5 flex-1 min-w-0">
              {/* Brand Logo + Title stacked above Location Detection */}
              <div className="flex flex-col items-start gap-1.5 min-w-0 max-w-full">
                <div className="flex items-center gap-2 sm:gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSearch("");
                      switchTab("home");
                    }}
                    className="flex items-center gap-2 shrink-0 group cursor-pointer"
                  >
                    <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#0D4F3C] text-[#D9F99D] flex items-center justify-center shadow-md shadow-[#0D4F3C]/20 group-hover:scale-105 transition-transform">
                      <IconCleaverSlice className="w-4 h-4 sm:w-5 sm:h-5" />
                    </span>
                    <span className="font-display font-extrabold text-base sm:text-xl tracking-tight text-[#141C18]">
                      {settings.shop_name || "Prepit"}
                    </span>
                  </button>

                  <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#0D4F3C]/10 text-[#0D4F3C] shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#0D4F3C] animate-pulse" />
                    <IconExpressTimer className="w-3 h-3" />
                    <span>45 Mins</span>
                  </span>
                </div>

                {/* Top-bar GPS Selector Pill placed just below Logo & Title */}
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={() => setIsLocationModalOpen(true)}
                  className="prepit-glass-pill flex items-center gap-1 sm:gap-1.5 text-left px-2.5 sm:px-3 py-1 rounded-full max-w-full sm:max-w-[300px] min-w-0 group"
                >
                  <IconDoorstepPin
                    className={`w-3.5 h-3.5 shrink-0 ${gpsStatus === "out_of_range" ? "text-red-500" : "text-[#0D4F3C]"
                      }`}
                  />
                  <span
                    className={`text-[11px] font-bold truncate ${gpsStatus === "out_of_range" ? "text-red-700" : "text-[#141C18]"
                      }`}
                  >
                    {resolvedLocationText}
                  </span>
                  <IconChevronDown className="w-3 h-3 shrink-0 text-[#5C6B63]" />
                </motion.button>
              </div>

              {/* Desktop Frosted Search Bar */}
              <div className="hidden md:flex items-center flex-1 max-w-sm relative">
                <IconSearchProduce className="w-4 h-4 text-[#5C6B63] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder='Search "Onion", "Tomato", "Bhindi"...'
                  className="w-full bg-white/80 backdrop-blur-md text-[#141C18] border border-white rounded-full pl-10 pr-8 py-2 text-xs font-medium placeholder:text-[#7D8C84] focus:outline-none focus:ring-2 focus:ring-[#0D4F3C]/25 shadow-sm transition-all"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    aria-label="Clear search"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5C6B63] hover:text-[#141C18]"
                  >
                    <IconClose className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Right Controls: Sound Mute Toggle, Support, Profile */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 self-start sm:self-center">
              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={toggleMuted}
                aria-label={muted ? "Unmute UI sounds" : "Mute UI sounds"}
                title={muted ? "Sound muted (tap to enable)" : "Sound active (tap to mute)"}
                className="prepit-glass-pill w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center text-[#0D4F3C] hover:bg-white transition-colors"
              >
                {muted ? (
                  <IconSoundMuted className="w-[18px] h-[18px] sm:w-5 sm:h-5 text-[#5C6B63]" />
                ) : (
                  <IconSoundWave className="w-[18px] h-[18px] sm:w-5 sm:h-5" />
                )}
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={handleOpenSupportFromHeader}
                aria-label="Customer Support"
                title="Help & Support"
                className="prepit-glass-pill relative w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center text-[#0D4F3C] hover:bg-white transition-colors"
              >
                <IconSupportHeadset className="w-[18px] h-[18px] sm:w-5 sm:h-5" />
                {openTicketsCount > 0 && (
                  <span className="absolute top-0 right-0 w-2.5 h-2.5 rounded-full bg-[#DC2626] ring-2 ring-white" />
                )}
              </motion.button>

              {authChecked &&
                (user ? (
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.92 }}
                    onClick={() => switchTab("account")}
                    aria-label="Open Profile"
                    title="Profile"
                    className="w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center bg-[#0D4F3C] text-[#D9F99D] shadow-sm hover:bg-[#072A20] transition-colors"
                  >
                    <IconProfileUser className="w-[18px] h-[18px] sm:w-[22px] sm:h-[22px]" />
                  </motion.button>
                ) : (
                  <Link
                    href="/login"
                    className="inline-flex items-center gap-1 text-xs font-extrabold h-9 sm:h-10 px-3 sm:px-4 rounded-full bg-[#0D4F3C] text-[#D9F99D] shadow-sm hover:bg-[#072A20] transition-colors"
                  >
                    <IconSignIn className="w-4 h-4" />
                    <span>Login</span>
                  </Link>
                ))}
            </div>
          </div>

          {/* Mobile Search Bar */}
          <div className="relative mt-2 md:hidden">
            <IconSearchProduce className="w-4 h-4 text-[#5C6B63] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder='Search "Onion", "Tomato", "Bendakaya", "Carrot"...'
              className="w-full bg-white/85 text-[#141C18] border border-white rounded-full pl-10 pr-9 py-2 text-sm font-medium placeholder:text-[#7D8C84] focus:outline-none focus:ring-2 focus:ring-[#0D4F3C]/25 shadow-sm transition-colors"
            />
            {search && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.9 }}
                onClick={() => setSearch("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5C6B63] hover:text-[#141C18]"
              >
                <IconClose className="w-4 h-4" />
              </motion.button>
            )}
          </div>
        </div>
      </header>

      {/* Instant Search Overlay Results Across Any Tab (non-blocking, preserves active tab state) */}
      {search.trim().length > 0 && (
        <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 prepit-tab-panel-active">
          <div className="flex items-center justify-between mb-3">
            <p className="text-xs font-extrabold text-[#5C6B63]">
              Showing {searchResults.length} results for &ldquo;{search.trim()}&rdquo;
            </p>
            <button
              type="button"
              onClick={() => setSearch("")}
              className="text-xs font-extrabold text-[#0D4F3C] underline"
            >
              Clear Search
            </button>
          </div>

          {searchResults.length === 0 ? (
            <div className="text-center py-14 prepit-glass-card rounded-3xl">
              <p className="text-sm font-bold text-[#2D3B34]">
                No vegetables matched &ldquo;{search}&rdquo;
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-5">
              {searchResults.map((product) => renderProductCard(product))}
            </div>
          )}
        </main>
      )}

      {/* TAB 1: HOME (stays mounted for 0ms switching & preserved scroll) */}
      <div
        className={!search.trim() && activeTab === "home" ? "prepit-tab-panel-active" : "hidden"}
        aria-hidden={Boolean(search.trim()) || activeTab !== "home"}
      >
                <div className="max-w-7xl mx-auto px-4 sm:px-6">
                  <AnimatePresence>
                    {user && showLocationPrompt && gpsStatus !== "ok" && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={IOS_PAGE_TRANSITION}
                        className="mt-3 prepit-glass-card rounded-2xl px-4 py-2.5 flex items-center justify-between gap-2 overflow-hidden"
                      >
                        <p className="text-xs font-semibold text-[#0D4F3C]">
                          Set your delivery location for accurate doorstep delivery.
                        </p>
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.94 }}
                          onClick={() => setIsLocationModalOpen(true)}
                          className="shrink-0 inline-flex items-center gap-1 bg-[#0D4F3C] hover:bg-[#072A20] text-[#D9F99D] text-xs font-bold px-3.5 py-1.5 rounded-full"
                        >
                          <IconGpsTarget className="w-3 h-3" />
                          <span>Set Location</span>
                        </motion.button>
                      </motion.div>
                    )}

                    {user && orderPlacedBanner && orderPlacedBanner.userId === user.id && (
                      <motion.div
                        initial={{ opacity: 0, y: -8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={IOS_SPRING}
                        className="mt-3 bg-[#ECFCCB] border border-[#BEF264] rounded-2xl p-3.5 flex items-center justify-between gap-3 shadow-xs"
                      >
                        <div className="flex items-center gap-2.5">
                          <IconCheckCircle className="w-5 h-5 text-[#0D4F3C] shrink-0" />
                          <div>
                            <h3 className="font-extrabold text-sm text-[#141C18]">
                              Order #{orderPlacedBanner.id} Confirmed
                            </h3>
                            <p className="text-xs text-[#0D4F3C] font-semibold tabular-nums">
                              ₹{orderPlacedBanner.total} • Kitchen prep started
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.94 }}
                            onClick={() => switchTab("orders")}
                            className="bg-[#0D4F3C] text-[#D9F99D] font-extrabold text-xs px-3 py-1.5 rounded-full"
                          >
                            Track Live
                          </motion.button>
                          <button
                            type="button"
                            onClick={() => setOrderPlacedBanner(null)}
                            className="text-[#0D4F3C] p-1"
                          >
                            <IconClose className="w-4 h-4" />
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Single Proof-Led Hero Stage & Asymmetric Prep Section */}
                <StorefrontHero
                  isActive={!search.trim() && activeTab === "home"}
                  settings={settings}
                  productsCount={products.length}
                  kitProducts={kitProducts}
                  dishKits={DISH_KITS}
                  selectedDish={selectedDish}
                  onSelectDish={handleSelectDish}
                  kitTotalPrice={kitTotalPrice}
                  onAddKit={addKitToCart}
                  onSelectTile={handleSelectShowcaseTile}
                />

                {/* Fresh Cuts Catalog Section */}
                <div className="max-w-7xl mx-auto px-4 sm:px-6 mt-8" id="produce-grid">
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-3">
                    <div>
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#0D4F3C]">
                        Precision Produce
                      </span>
                      <h2 className="font-display font-extrabold text-lg sm:text-2xl text-[#141C18] tracking-tight">
                        Fresh Cuts Ready to Chop
                      </h2>
                      <p className="text-xs font-medium text-[#5C6B63]">
                        Tap any vegetable to open its chromatic prep studio, or add directly below
                      </p>
                    </div>
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.95 }}
                      onClick={() => switchTab("categories")}
                      className="self-start sm:self-auto inline-flex items-center gap-1 text-xs font-extrabold text-[#0D4F3C] prepit-glass-pill px-4 py-2 rounded-full"
                    >
                      <span>See All Categories</span>
                      <IconChevronRight className="w-3.5 h-3.5" />
                    </motion.button>
                  </div>

                  {/* Gliding Category Filter Chips */}
                  <div className="flex items-center gap-2 overflow-x-auto pb-4">
                    {categories.map((cat) => {
                      const isActive = activeCategory === cat;
                      return (
                        <motion.button
                          type="button"
                          key={cat}
                          whileTap={{ scale: 0.94 }}
                          onClick={() => {
                            playWeightTick(muted, 1.05);
                            setActiveCategory(cat);
                          }}
                          className={`relative inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-extrabold whitespace-nowrap transition-colors ${isActive
                              ? "text-[#D9F99D] shadow-[0_6px_14px_-4px_rgba(13,79,60,0.4)]"
                              : "prepit-glass-pill text-[#2D3B34] hover:text-[#0D4F3C]"
                            }`}
                        >
                          {isActive && (
                            <motion.span
                              layoutId="home-cat-pill"
                              transition={IOS_SPRING}
                              className="absolute inset-0 bg-[#0D4F3C] rounded-full"
                            />
                          )}
                          <span className="relative z-10 inline-flex items-center gap-1.5">
                            {cat === "All" && <IconLayersAll className="w-3.5 h-3.5" />}
                            <span>{cat}</span>
                          </span>
                        </motion.button>
                      );
                    })}
                  </div>

                  {/* 4-Column Responsive Frosted Glass Produce Grid (NO Framer layout prop on cards) */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-5">
                    {homeFilteredProducts.map((product) => renderProductCard(product))}
                  </div>

                  {/* Storefront Footer */}
                  <footer className="mt-10 pt-6 border-t border-[#E6E2D8] text-center space-y-2.5">
                    <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs font-extrabold text-[#0D4F3C]">
                      <Link href="/about" className="hover:underline">
                        Our Kitchen &amp; Hygiene
                      </Link>
                      <Link href="/pricing" className="hover:underline">
                        Rates &amp; Weight Guide
                      </Link>
                      <a
                        href="https://github.com/Mavraiken/Prepit"
                        target="_blank"
                        rel="noreferrer"
                        className="text-[#5C6B63] hover:text-[#141C18] hover:underline"
                      >
                        A Mavraiken Development
                      </a>
                    </div>
                    <p className="text-[11px] font-medium text-[#7D8C84]">
                      {settings.shop_name || "Prepit"} • Rinsed in 3-stage RO water &amp; chopped only after you order.
                    </p>
                  </footer>
                </div>
      </div>

      {/* TAB 2: CATEGORIES (lazy-mounted on first visit, stays mounted thereafter) */}
      {mountedTabs.categories && (
        <div
          className={!search.trim() && activeTab === "categories" ? "prepit-tab-panel-active" : "hidden"}
          aria-hidden={Boolean(search.trim()) || activeTab !== "categories"}
        >
          <CategoryBrowser
            products={products}
            categories={categories}
            activeCategory={activeCategory}
            onSelectCategory={setActiveCategory}
            selectedWeights={selectedWeights}
            onSelectWeight={handleSelectWeight}
            selectedCuts={selectedCuts}
            onSelectCut={handleSelectCut}
            cart={cart}
            onAddToCart={handleAddSingleProduct}
            onUpdateQty={updateQty}
            onOpenProduct={openProductShowcase}
            muted={muted}
          />
        </div>
      )}

      {/* TAB 3: LIVE ORDERS & ORDER HISTORY (lazy-mounted on first visit, stays mounted thereafter) */}
      {mountedTabs.orders && (
        <div
          className={!search.trim() && activeTab === "orders" ? "prepit-tab-panel-active" : "hidden"}
          aria-hidden={Boolean(search.trim()) || activeTab !== "orders"}
        >
          <OrdersHistory
            key={user?.id ?? "guest"}
            isActive={!search.trim() && activeTab === "orders"}
            user={user}
            orders={userOrders}
            products={products}
            loadingOrders={loadingOrders}
            onRefreshOrders={handleRefreshOrders}
            onNavigateHome={handleNavigateHome}
            onReorderOrder={handleReorderOrder}
            onOpenSupportForOrder={handleOpenSupportForOrder}
          />
        </div>
      )}

      {/* TAB 4: PROFILE & ACCOUNT (lazy-mounted on first visit, stays mounted thereafter) */}
      {mountedTabs.account && (
        <div
          className={!search.trim() && activeTab === "account" ? "prepit-tab-panel-active" : "hidden"}
          aria-hidden={Boolean(search.trim()) || activeTab !== "account"}
        >
          <AccountProfile
            key={user?.id ?? "guest"}
            user={user}
            settings={settings}
            customerName={customerName}
            onChangeCustomerName={setCustomerName}
            customerPhone={customerPhone}
            onChangeCustomerPhone={setCustomerPhone}
            flatAddress={flatAddress}
            onChangeFlatAddress={setFlatAddress}
            landmark={landmark}
            onChangeLandmark={setLandmark}
            gpsStatus={gpsStatus}
            gpsMessage={gpsMessage}
            gpsCoords={gpsCoords}
            onDetectLocation={handleOpenLocationModal}
            muted={muted}
            onToggleMuted={toggleMuted}
            onSignOut={handleSignOut}
            onNavigateHome={handleNavigateHome}
            onNavigateOrders={handleNavigateOrders}
            freeMin={freeMin}
            referralPercent={referralPercent}
            referralSummary={referralSummary}
            copiedCode={copiedCode}
            onCopyReferralCode={handleCopyReferralCode}
            onShareReferralWhatsApp={handleShareReferralWhatsApp}
            referralInput={referralInput}
            onChangeReferralInput={setReferralInput}
            onApplyReferralCode={handleApplyReferralCode}
            applyingReferral={applyingReferral}
            referralFeedback={referralFeedback}
            tickets={tickets}
            loadingTickets={loadingTickets}
            activeTicket={activeTicket}
            onSelectTicket={handleSelectTicket}
            onClearActiveTicket={handleClearActiveTicket}
            onEndChat={handleEndChat}
            ticketMessages={ticketMessages}
            loadingMessages={loadingMessages}
            chatBottomRef={chatBottomRef}
            chatReplyText={chatReplyText}
            onChangeChatReplyText={setChatReplyText}
            onSendCustomerReply={handleSendCustomerReply}
            sendingReply={sendingReply}
            issueCategories={ISSUE_CATEGORIES}
            newIssueType={newIssueType}
            onChangeNewIssueType={setNewIssueType}
            userOrders={userOrders}
            newTicketOrderId={newTicketOrderId}
            onChangeNewTicketOrderId={setNewTicketOrderId}
            newTicketMessage={newTicketMessage}
            onChangeNewTicketMessage={setNewTicketMessage}
            onCreateComplaint={handleCreateComplaint}
            creatingTicket={creatingTicket}
            supportOpenSignal={supportOpenSignal}
            onResetSupportSignal={handleResetSupportSignal}
          />
        </div>
      )}
      </div>

      {/* Active Orders Live Dock & Post-Delivery Review Sheet */}
      <ActiveOrdersDock
        user={user}
        hideDock={activeTab === "orders"}
        onOpenOrdersTab={() => switchTab("orders")}
        hasCartBarAbove={totalItems > 0 && !isCartOpen}
      />

      {/* Floating Cart + Free-Gift Progress Pill */}
      <AnimatePresence>
        {totalItems > 0 && !isCartOpen && (
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.96 }}
            transition={IOS_SHEET_SPRING}
            className="fixed bottom-[calc(5.15rem+env(safe-area-inset-bottom))] left-3 right-3 z-40 max-w-xl mx-auto"
          >
            <div className="bg-[#0D4F3C]/95 backdrop-blur-xl text-white rounded-2xl shadow-[0_18px_38px_-10px_rgba(7,42,32,0.65)] border border-[#D9F99D]/25 overflow-hidden">
              {freeGiftEnabled && (
                <div className="px-3.5 py-1.5 bg-[#13664E]/90 border-b border-[#1E7E62] flex items-center justify-between text-[11px] font-bold text-[#D9F99D] tabular-nums">
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <IconGiftPack className="w-3.5 h-3.5 shrink-0" />
                    {hasUnlockedFreeGift
                      ? `Free ${freeGiftItemName} unlocked`
                      : `Shop ₹${amountNeededForFreeGift} more → Get FREE ${freeGiftItemName}`}
                  </span>
                  <span>{Math.min(100, Math.round((subtotal / freeGiftMin) * 100))}%</span>
                </div>
              )}

              <motion.button
                type="button"
                whileTap={{ scale: 0.98 }}
                onClick={() => {
                  playCartSnap(muted, true);
                  setIsCartOpen(true);
                }}
                className="w-full px-4 py-2.5 hover:bg-[#072A20] flex items-center justify-between transition-colors"
              >
                <div className="flex items-center gap-2.5 text-left tabular-nums">
                  <div className="w-9 h-9 rounded-xl bg-[#13664E] border border-[#1E7E62] flex items-center justify-center text-[#D9F99D]">
                    <IconMandiBasket className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-[11px] text-[#D1FAE5] font-semibold">
                      {totalItems} {totalItems === 1 ? "item" : "items"} •{" "}
                      {referralDiscountAmount > 0
                        ? `${referralPercent}% referral off`
                        : isExtendedDelivery
                          ? `Doorstep delivery ₹${deliveryFee}`
                          : amountNeededForFree > 0
                            ? `₹${amountNeededForFree} to free delivery`
                            : "Free delivery"}
                    </p>
                    <p className="font-display font-extrabold text-sm text-white leading-tight">
                      ₹{grandTotal}
                    </p>
                  </div>
                </div>

                <span className="inline-flex items-center gap-1 bg-[#D9F99D] text-[#072A20] font-extrabold text-xs px-4 py-2 rounded-full shadow-xs">
                  <span>View Basket</span>
                  <IconArrowRight className="w-3.5 h-3.5" />
                </span>
              </motion.button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Frosted Glass Bottom Navigation Dock */}
      <BottomNavDock
        activeTab={activeTab}
        isSearching={Boolean(search.trim())}
        hasActiveOngoingOrder={hasActiveOngoingOrder}
        openTicketsCount={openTicketsCount}
        hasReferralCredit={hasReferralCredit}
        onSelectTab={handleBottomNavActivate}
        onDoubleTapHome={refreshAppData}
      />

      {/* Slide-Up Frosted Glass Cart & Checkout Sheet */}
      <AnimatePresence>
        {isCartOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={(e) => {
              if (e.target === e.currentTarget) setIsCartOpen(false);
            }}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#072A20]/55 backdrop-blur-md sm:p-4"
          >
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={IOS_SHEET_SPRING}
              className="prepit-glass-card bg-[#FBF9F5]/90 w-full max-w-lg rounded-t-[30px] sm:rounded-[30px] max-h-[92dvh] overflow-y-auto px-4 sm:px-5 pt-3 pb-[calc(1.5rem+env(safe-area-inset-bottom))] shadow-2xl border border-white/85"
            >
              <div className="w-10 h-1 rounded-full bg-[#DCE3DD] mx-auto mb-3 sm:hidden" />

              <div className="flex items-center justify-between pb-3 border-b border-[#E6E2D8]">
                <div>
                  <h2 className="font-display font-extrabold text-xl text-[#141C18]">
                    Your Prep Basket
                  </h2>
                  <p className="text-[11px] font-medium text-[#5C6B63]">
                    Freshly chopped after you confirm
                  </p>
                </div>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  onClick={() => setIsCartOpen(false)}
                  className="p-2 rounded-full bg-white/85 border border-[#DCE3DD] text-[#2D3B34] hover:bg-[#F1F7F4]"
                >
                  <IconClose className="w-4 h-4" />
                </motion.button>
              </div>

              {cart.length === 0 ? (
                <div className="py-12 text-center">
                  <p className="text-sm font-medium text-[#5C6B63]">Your basket is empty.</p>
                </div>
              ) : (
                <>
                  {/* Delivery & Complimentary Gift Progress Card */}
                  {showCartProgressCard && (
                    <div className="mt-3 bg-white/80 border border-white rounded-2xl p-3 space-y-2.5 shadow-xs">
                      {!isExtendedDelivery && (
                        <div>
                          <div className="flex items-center justify-between text-xs font-bold text-[#0D4F3C] mb-1 tabular-nums">
                            <span className="flex items-center gap-1.5">
                              <IconDeliveryVan className="w-4 h-4 text-[#0D4F3C]" />
                              {amountNeededForFree > 0
                                ? `Add ₹${amountNeededForFree} more for FREE delivery`
                                : "Free delivery unlocked"}
                            </span>
                            <span>{Math.min(100, Math.round((subtotal / freeMin) * 100))}%</span>
                          </div>
                          <div className="w-full h-1.5 bg-[#E6E2D8] rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#0D4F3C] transition-all duration-300"
                              style={{ width: `${Math.min(100, (subtotal / freeMin) * 100)}%` }}
                            />
                          </div>
                        </div>
                      )}

                      {freeGiftEnabled && (
                        <div className={!isExtendedDelivery ? "pt-2 border-t border-[#F0ECE3]" : ""}>
                          <div className="flex items-center justify-between text-xs font-bold text-[#0D4F3C] mb-1 tabular-nums">
                            <span className="flex items-center gap-1.5 truncate">
                              <IconGiftPack className="w-3.5 h-3.5 text-[#0D4F3C] shrink-0" />
                              <span className="truncate">
                                {hasUnlockedFreeGift
                                  ? `Unlocked: ${freeGiftItemName}`
                                  : `Add ₹${amountNeededForFreeGift} for FREE ${freeGiftItemName}`}
                              </span>
                            </span>
                            <span>{Math.min(100, Math.round((subtotal / freeGiftMin) * 100))}%</span>
                          </div>
                          <div className="w-full h-1.5 bg-[#E6E2D8] rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#13664E] transition-all duration-300"
                              style={{
                                width: `${Math.min(100, (subtotal / freeGiftMin) * 100)}%`,
                              }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Cart Item Rows + Auto Free Gift Row */}
                  <div className="mt-4 space-y-2.5">
                    {cart.map((item) => (
                      <div
                        key={item.key}
                        className="flex items-center justify-between bg-white/80 border border-white rounded-2xl p-3 shadow-xs"
                      >
                        <div>
                          <p className="font-extrabold text-sm text-[#141C18]">
                            {item.product.name_en}
                          </p>
                          <p className="text-xs text-[#5C6B63]">
                            {item.weight_grams >= 1000
                              ? `${item.weight_grams / 1000}kg`
                              : `${item.weight_grams}g`}{" "}
                            •{" "}
                            <span className="text-[#0D4F3C] font-bold">{item.cut_style}</span>
                          </p>
                        </div>

                        <div className="flex items-center gap-3 tabular-nums">
                          <span className="font-extrabold text-sm">
                            ₹{item.unit_price * item.quantity}
                          </span>
                          <div className="flex items-center gap-1.5 bg-[#F1F7F4] border border-[#CFE3D8] rounded-full px-2 py-1">
                            <motion.button
                              type="button"
                              whileTap={{ scale: 0.85 }}
                              onClick={() => {
                                playCartSnap(muted, false);
                                updateQty(item.key, -1);
                              }}
                              className="p-0.5 text-[#2D3B34] hover:text-red-600"
                            >
                              <IconMinus className="w-3.5 h-3.5" />
                            </motion.button>
                            <span className="text-xs font-extrabold w-4 text-center">
                              {item.quantity}
                            </span>
                            <motion.button
                              type="button"
                              whileTap={{ scale: 0.85 }}
                              onClick={() => {
                                playCartSnap(muted, true);
                                updateQty(item.key, 1);
                              }}
                              className="p-0.5 text-[#2D3B34] hover:text-[#0D4F3C]"
                            >
                              <IconPlus className="w-3.5 h-3.5" />
                            </motion.button>
                          </div>
                        </div>
                      </div>
                    ))}

                    {hasUnlockedFreeGift && (
                      <div className="flex items-center justify-between bg-[#ECFCCB] border border-[#BEF264] rounded-2xl p-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-8 h-8 rounded-xl bg-[#0D4F3C] text-[#D9F99D] flex items-center justify-center shrink-0">
                            <IconGiftPack className="w-4 h-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="font-extrabold text-xs text-[#141C18] truncate">
                              {freeGiftItemName}
                            </p>
                            <p className="text-[11px] font-semibold text-[#0D4F3C]">
                              Complimentary kitchen gift
                            </p>
                          </div>
                        </div>
                        <span className="text-xs font-extrabold bg-[#0D4F3C] text-[#D9F99D] px-2.5 py-1 rounded-lg shrink-0">
                          FREE
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Delivery Time Slot Switcher */}
                  <div className="mt-5">
                    <label className="text-xs font-extrabold text-[#141C18] flex items-center gap-1.5 mb-2">
                      <IconExpressTimer className="w-3.5 h-3.5 text-[#0D4F3C]" />
                      <span>Delivery Time Slot</span>
                    </label>
                    <div className="grid grid-cols-3 gap-1.5 bg-white/80 p-1 rounded-full border border-[#DCE3DD]">
                      {["Morning 7–9 AM", "Evening 5–7 PM", "Express 45 Min"].map((slot) => {
                        const isSelected = deliverySlot === slot;
                        return (
                          <motion.button
                            key={slot}
                            type="button"
                            whileTap={{ scale: 0.95 }}
                            onClick={() => {
                              playWeightTick(muted, 1.05);
                              setDeliverySlot(slot);
                            }}
                            className={`relative py-2 px-1.5 rounded-full text-[11px] font-bold text-center transition-colors ${isSelected ? "text-[#D9F99D]" : "text-[#2D3B34]"
                              }`}
                          >
                            {isSelected && (
                              <motion.span
                                layoutId="cart-delivery-slot"
                                transition={IOS_SPRING}
                                className="absolute inset-0 bg-[#0D4F3C] rounded-full"
                              />
                            )}
                            <span className="relative z-10">{slot}</span>
                          </motion.button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="mt-4">
                    <label className="text-xs font-extrabold text-[#141C18] block mb-2">
                      Kitchen &amp; Delivery Notes (Optional)
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {COOKING_NOTES.map((note) => {
                        const active = selectedNotes.includes(note);
                        return (
                          <motion.button
                            key={note}
                            type="button"
                            whileTap={{ scale: 0.94 }}
                            onClick={() => {
                              playWeightTick(muted, 1.08);
                              toggleNote(note);
                            }}
                            className={`px-3 py-1 rounded-full text-[11px] font-bold border transition-colors ${active
                                ? "bg-[#ECFCCB] text-[#0D4F3C] border-[#BEF264]"
                                : "bg-white/80 text-[#5C6B63] border-[#DCE3DD]"
                              }`}
                          >
                            {active ? "✓ " : "+ "}
                            {note}
                          </motion.button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="mt-5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-extrabold text-[#141C18]">
                        Delivery Address
                      </label>
                      <button
                        type="button"
                        onClick={() => setIsLocationModalOpen(true)}
                        className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#0D4F3C] bg-[#ECFCCB] border border-[#BEF264] px-2.5 py-0.5 rounded-full"
                      >
                        <IconDoorstepPin className="w-3 h-3" />
                        <span>{gpsStatus === "ok" ? "Change Pin" : "Set Pin"}</span>
                      </button>
                    </div>

                    {gpsMessage && (
                      <p
                        className={`text-xs px-3 py-2 rounded-xl border font-semibold ${gpsStatus === "out_of_range"
                            ? "bg-red-50 text-red-700 border-red-200"
                            : "bg-[#F1F7F4] text-[#0D4F3C] border-[#CFE3D8]"
                          }`}
                      >
                        {gpsMessage}
                      </p>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder="Your Name *"
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        className="bg-white/85 border border-[#DCE3DD] rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-[#0D4F3C]"
                      />
                      <input
                        type="tel"
                        placeholder="Phone Number *"
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        className="bg-white/85 border border-[#DCE3DD] rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-[#0D4F3C]"
                      />
                    </div>

                    <input
                      type="text"
                      placeholder="Flat / House No., Building Name *"
                      value={flatAddress}
                      onChange={(e) => setFlatAddress(e.target.value)}
                      className="w-full bg-white/85 border border-[#DCE3DD] rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-[#0D4F3C]"
                    />

                    <input
                      type="text"
                      placeholder="Nearby Landmark (e.g., Near Apollo Pharmacy)"
                      value={landmark}
                      onChange={(e) => setLandmark(e.target.value)}
                      className="w-full bg-white/85 border border-[#DCE3DD] rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-[#0D4F3C]"
                    />
                  </div>

                  {/* Bill Breakdown */}
                  <div className="mt-5 bg-white/80 border border-white rounded-2xl p-3.5 space-y-1.5 text-xs tabular-nums shadow-xs">
                    <div className="flex justify-between text-[#5C6B63] font-medium">
                      <span>Vegetables &amp; Precision Cutting</span>
                      <span>₹{subtotal}</span>
                    </div>
                    {referralDiscountAmount > 0 && (
                      <div className="flex justify-between text-[#0D4F3C] font-extrabold">
                        <span>Referral Reward ({referralPercent}% OFF)</span>
                        <span>- ₹{referralDiscountAmount}</span>
                      </div>
                    )}
                    {hasUnlockedFreeGift && (
                      <div className="flex justify-between text-[#0D4F3C] font-bold">
                        <span>{freeGiftItemName}</span>
                        <span>FREE</span>
                      </div>
                    )}
                    <div className="flex justify-between text-[#5C6B63] font-medium">
                      <span>Doorstep Delivery</span>
                      <span>{deliveryFee === 0 ? "FREE" : `₹${deliveryFee}`}</span>
                    </div>
                    <div className="flex justify-between font-extrabold text-sm text-[#141C18] pt-2 border-t border-[#F0ECE3]">
                      <span>Total Payable (Cash / UPI at Door)</span>
                      <span>₹{grandTotal}</span>
                    </div>
                  </div>

                  {!user ? (
                    <Link
                      href="/login"
                      className="w-full mt-4 bg-[#0D4F3C] hover:bg-[#072A20] text-[#D9F99D] font-extrabold text-sm py-3.5 rounded-full transition flex items-center justify-center gap-2 tabular-nums"
                    >
                      <IconSignIn className="w-4 h-4" />
                      <span>Login / Sign Up to Place Order • ₹{grandTotal}</span>
                    </Link>
                  ) : (
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.97 }}
                      onClick={placeOrder}
                      disabled={submitting || gpsStatus === "out_of_range" || !deliveryQuote.inRange}
                      className="w-full mt-4 bg-[#0D4F3C] hover:bg-[#072A20] disabled:bg-zinc-300 text-white font-extrabold text-sm py-3.5 rounded-full shadow-[0_14px_28px_-8px_rgba(13,79,60,0.5)] transition-colors flex items-center justify-center gap-2 tabular-nums"
                    >
                      {submitting ? (
                        <span>Sending to Kitchen...</span>
                      ) : (
                        <>
                          <span>Place Order</span>
                          <span className="bg-[#D9F99D] text-[#072A20] px-2.5 py-0.5 rounded-full">
                            ₹{grandTotal}
                          </span>
                        </>
                      )}
                    </motion.button>
                  )}
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Chromatic Product Detail Studio Modal */}
      <ProductDetailModal
        product={resolvedActiveProduct}
        products={activeDetailProducts}
        onSelectProduct={setActiveProduct}
        onClose={handleCloseProductModal}
        selectedWeights={selectedWeights}
        selectedGrams={resolvedActiveProduct ? getProductWeight(resolvedActiveProduct.id) : 250}
        onSelectWeight={handleSelectWeight}
        selectedCuts={selectedCuts}
        selectedCut={resolvedActiveProduct ? getProductCut(resolvedActiveProduct) : "Whole"}
        onSelectCut={handleSelectModalCut}
        cart={cart}
        onAddToCart={handleAddSingleProduct}
        onUpdateQty={updateQty}
        muted={muted}
        onToggleMuted={toggleMuted}
      />

      {/* Location Picker Modal (Current GPS + Search + Draggable Map Pin) */}
      <LocationPickerModal
        isOpen={isLocationModalOpen}
        onClose={() => setIsLocationModalOpen(false)}
        currentLabel={resolvedLocationText}
        gpsStatus={gpsStatus}
        initialCoords={gpsCoords}
        onUseCurrentLocation={() => {
          try {
            localStorage.removeItem(SAVED_LOCATION_STORAGE_KEY);
          } catch { }
          detectLocation();
        }}
        onSaveCustomLocation={handleSaveCustomLocation}
      />
    </div>
  );
}