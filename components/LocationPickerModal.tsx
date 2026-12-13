"use client";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import type * as LeafletNS from "leaflet";
import {
  ChevronLeft,
  ChevronRight,
  Search,
  LocateFixed,
  Plus,
  Minus,
  MapPin,
  Home,
  Briefcase,
  Share2,
  MoreVertical,
  MessageCircle,
  X,
  Check,
  Pencil,
  Trash2,
  Loader2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { IOS_SHEET_SPRING } from "@/lib/motion";

interface PlaceSuggestion {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
}

interface SavedAddress {
  id: string;
  label: string;
  address_type: "home" | "work" | "other";
  flat_address: string;
  landmark?: string | null;
  area_label: string;
  gps_lat: number;
  gps_lng: number;
  is_selected: boolean;
}

const DEFAULT_CENTER = { lat: 17.4482, lng: 78.5015 };
const LOCAL_ADDR_KEY = "prepit_saved_addresses_v1";

const STREET_TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const SATELLITE_TILE_URL =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";

function calcKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(a));
}

function formatDistanceBadge(km: number | null): string | null {
  if (km === null || !Number.isFinite(km) || km < 0) return null;
  if (km < 1) {
    return `${Math.max(1, Math.round(km * 1000))} m`;
  }
  return `${km.toFixed(1)} km`;
}

function getBestLocationFix(
  onFix: (lat: number, lng: number, accuracyMeters: number | null) => void,
  onFallback: () => void
) {
  if (!navigator.geolocation) {
    onFallback();
    return () => {};
  }

  let bestCoords: { lat: number; lng: number; acc: number | null } | null = null;
  let settled = false;
  let watchId: number | null = null;

  const finishWithBest = () => {
    if (settled) return;
    settled = true;
    if (watchId !== null) {
      navigator.geolocation.clearWatch(watchId);
    }
    if (bestCoords) {
      onFix(bestCoords.lat, bestCoords.lng, bestCoords.acc);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        const acc =
          typeof pos.coords.accuracy === "number" && Number.isFinite(pos.coords.accuracy)
            ? Math.round(pos.coords.accuracy)
            : null;
        onFix(lat, lng, acc);
      },
      () => onFallback(),
      { enableHighAccuracy: false, maximumAge: 60000, timeout: 8000 }
    );
  };

  try {
    watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        const acc =
          typeof pos.coords.accuracy === "number" && Number.isFinite(pos.coords.accuracy)
            ? Math.round(pos.coords.accuracy)
            : null;

        if (!bestCoords || (acc !== null && (bestCoords.acc === null || acc < bestCoords.acc))) {
          bestCoords = { lat, lng, acc };
        }
        if (acc !== null && acc <= 25) {
          finishWithBest();
        }
      },
      () => {
        if (!bestCoords) finishWithBest();
      },
      { enableHighAccuracy: true, maximumAge: 15000, timeout: 10000 }
    );
  } catch {
    finishWithBest();
  }

  const settleTimer = setTimeout(finishWithBest, 4000);

  return () => {
    clearTimeout(settleTimer);
    if (watchId !== null) {
      navigator.geolocation.clearWatch(watchId);
    }
  };
}

export default function LocationPickerModal({
  isOpen,
  onClose,
  currentLabel,
  gpsStatus,
  initialCoords,
  onUseCurrentLocation,
  onSaveCustomLocation,
}: {
  isOpen: boolean;
  onClose: () => void;
  currentLabel: string;
  gpsStatus: "idle" | "loading" | "ok" | "out_of_range" | "error";
  initialCoords?: { lat: number; lng: number } | null;
  onUseCurrentLocation: () => void;
  onSaveCustomLocation: (lat: number, lng: number, label: string) => Promise<void>;
}) {
  const supabase = useMemo(() => createClient(), []);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletNS.Map | null>(null);
  const tileLayerRef = useRef<LeafletNS.TileLayer | null>(null);
  const skipNextMoveGeocodeRef = useRef(false);
  const cancelWatchRef = useRef<(() => void) | null>(null);

  const [view, setView] = useState<"list" | "map">("list");
  const [userId, setUserId] = useState<string | null>(null);
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [loadingAddresses, setLoadingAddresses] = useState(false);
  const [userRefCoords, setUserRefCoords] = useState<{ lat: number; lng: number } | null>(
    initialCoords || null
  );

  // List-view UI state
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [selectingId, setSelectingId] = useState<string | null>(null);

  // Shared Search state
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [searching, setSearching] = useState(false);

  // Add / Edit Address (Map view) state
  const [editingAddress, setEditingAddress] = useState<SavedAddress | null>(null);
  const [mapStyle, setMapStyle] = useState<"satellite" | "street">("satellite");
  const mapStyleRef = useRef(mapStyle);
  mapStyleRef.current = mapStyle;

  const [pinCoords, setPinCoords] = useState<{ lat: number; lng: number }>(
    initialCoords || DEFAULT_CENTER
  );
  const [pinAccuracyMeters, setPinAccuracyMeters] = useState<number | null>(null);
  const [pinHint, setPinHint] = useState<string | null>(null);
  const [areaLabel, setAreaLabel] = useState("");
  const [flatAddress, setFlatAddress] = useState("");
  const [landmark, setLandmark] = useState("");
  const [addressType, setAddressType] = useState<"home" | "work" | "other">("home");
  const [customLabel, setCustomLabel] = useState("");
  const [resolvingPinAddress, setResolvingPinAddress] = useState(false);
  const [isMovingMap, setIsMovingMap] = useState(false);
  const [locatingOnMap, setLocatingOnMap] = useState(false);
  const [savingAddress, setSavingAddress] = useState(false);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2200);
  };

  const formatShortPlace = (displayName: string) =>
    displayName
      .split(",")
      .slice(0, 3)
      .map((part) => part.trim())
      .filter(Boolean)
      .join(", ");

  const formatFullDisplayAddress = (addr: SavedAddress) =>
    [addr.flat_address, addr.landmark, addr.area_label]
      .map((p) => (p || "").trim())
      .filter(Boolean)
      .join(", ");

  const reverseGeocodePin = useCallback(async (lat: number, lng: number) => {
    setResolvingPinAddress(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`,
        { headers: { Accept: "application/json" } }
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
          addr.city && addr.city !== part2 && addr.city !== part1 ? addr.city : "";

        const formatted = [part1, part2, part3].filter(Boolean).join(", ");
        if (formatted) {
          setAreaLabel(formatted);
          return;
        }
        if (typeof data?.display_name === "string" && data.display_name.trim()) {
          const shortDisplay = formatShortPlace(data.display_name);
          if (shortDisplay) {
            setAreaLabel(shortDisplay);
            return;
          }
        }
      }
      setAreaLabel(`Pinned Spot (${lat.toFixed(5)}, ${lng.toFixed(5)})`);
    } catch {
      setAreaLabel(`Pinned Spot (${lat.toFixed(5)}, ${lng.toFixed(5)})`);
    } finally {
      setResolvingPinAddress(false);
    }
  }, []);

  const loadSavedAddresses = useCallback(async () => {
    setLoadingAddresses(true);
    try {
      const { data: authData } = await supabase.auth.getUser();
      const uid = authData?.user?.id || null;
      setUserId(uid);

      if (uid) {
        const { data, error } = await supabase
          .from("saved_addresses")
          .select("*")
          .eq("user_id", uid)
          .order("is_selected", { ascending: false })
          .order("updated_at", { ascending: false });

        if (!error && Array.isArray(data)) {
          setSavedAddresses(data as SavedAddress[]);
          return;
        }
      }

      // Guest or fallback local storage
      try {
        const raw = localStorage.getItem(LOCAL_ADDR_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            setSavedAddresses(parsed as SavedAddress[]);
            return;
          }
        }
      } catch {}
      setSavedAddresses([]);
    } finally {
      setLoadingAddresses(false);
    }
  }, [supabase]);

  // Reset & load when modal opens
  useEffect(() => {
    if (!isOpen) {
      setView("list");
      setQuery("");
      setSuggestions([]);
      setOpenMenuId(null);
      setEditingAddress(null);
      setPinAccuracyMeters(null);
      setPinHint(null);
      if (cancelWatchRef.current) {
        cancelWatchRef.current();
        cancelWatchRef.current = null;
      }
      return;
    }

    loadSavedAddresses();

    if (initialCoords && Number.isFinite(initialCoords.lat) && Number.isFinite(initialCoords.lng)) {
      setUserRefCoords(initialCoords);
    } else if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setUserRefCoords({
            lat: Number(pos.coords.latitude.toFixed(6)),
            lng: Number(pos.coords.longitude.toFixed(6)),
          });
        },
        () => {},
        { enableHighAccuracy: false, maximumAge: 60000, timeout: 4000 }
      );
    }
  }, [isOpen, initialCoords, loadSavedAddresses]);

  // Initialize Leaflet map only when in "map" view
  useEffect(() => {
    if (!isOpen || view !== "map" || !mapContainerRef.current) return;

    let cancelled = false;
    let geocodeTimer: ReturnType<typeof setTimeout> | null = null;
    let resizeTimer1: ReturnType<typeof setTimeout> | null = null;
    let resizeTimer2: ReturnType<typeof setTimeout> | null = null;

    const startLat = pinCoords.lat;
    const startLng = pinCoords.lng;

    const setupMap = async () => {
      const L = await import("leaflet");
      if (cancelled || !mapContainerRef.current) return;

      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }

      const map = L.map(mapContainerRef.current, {
        center: [startLat, startLng],
        zoom: 18,
        zoomControl: false,
        attributionControl: false,
      });

      const layer = L.tileLayer(
        mapStyleRef.current === "satellite" ? SATELLITE_TILE_URL : STREET_TILE_URL,
        { maxZoom: 19 }
      ).addTo(map);

      tileLayerRef.current = layer;

      map.on("movestart", () => {
        setIsMovingMap(true);
      });

      map.on("moveend", () => {
        setIsMovingMap(false);
        const center = map.getCenter();
        const nextLat = Number(center.lat.toFixed(6));
        const nextLng = Number(center.lng.toFixed(6));
        setPinCoords({ lat: nextLat, lng: nextLng });

        if (skipNextMoveGeocodeRef.current) {
          skipNextMoveGeocodeRef.current = false;
          return;
        }

        if (geocodeTimer) clearTimeout(geocodeTimer);
        geocodeTimer = setTimeout(() => {
          reverseGeocodePin(nextLat, nextLng);
        }, 550);
      });

      map.on("click", (e: LeafletNS.LeafletMouseEvent) => {
        setPinAccuracyMeters(null);
        setPinHint(null);
        map.panTo(e.latlng, { animate: true });
      });

      mapRef.current = map;

      resizeTimer1 = setTimeout(() => map.invalidateSize(), 150);
      resizeTimer2 = setTimeout(() => map.invalidateSize(), 450);
    };

    setupMap();

    return () => {
      cancelled = true;
      if (geocodeTimer) clearTimeout(geocodeTimer);
      if (resizeTimer1) clearTimeout(resizeTimer1);
      if (resizeTimer2) clearTimeout(resizeTimer2);
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        tileLayerRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, view]);

  useEffect(() => {
    if (!tileLayerRef.current) return;
    tileLayerRef.current.setUrl(
      mapStyle === "satellite" ? SATELLITE_TILE_URL : STREET_TILE_URL
    );
  }, [mapStyle]);

  // Nominatim search for both list view and map view
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 3) {
      setSuggestions([]);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const searchTerm =
          trimmed.toLowerCase().includes("hyderabad") ||
          trimmed.toLowerCase().includes("secunderabad")
            ? trimmed
            : `${trimmed}, Hyderabad`;

        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(
            searchTerm
          )}&countrycodes=in&limit=5`,
          {
            signal: controller.signal,
            headers: { Accept: "application/json" },
          }
        );

        if (res.ok) {
          const data = (await res.json()) as PlaceSuggestion[];
          setSuggestions(Array.isArray(data) ? data : []);
        }
      } catch {
      } finally {
        setSearching(false);
      }
    }, 380);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const openAddNewAddress = (prefill?: { lat: number; lng: number; area: string }) => {
    const start = prefill
      ? { lat: prefill.lat, lng: prefill.lng }
      : initialCoords && Number.isFinite(initialCoords.lat) && Number.isFinite(initialCoords.lng)
      ? initialCoords
      : userRefCoords || DEFAULT_CENTER;

    setEditingAddress(null);
    setPinCoords(start);
    setFlatAddress("");
    setLandmark("");
    setAddressType("home");
    setCustomLabel("");
    setPinAccuracyMeters(null);
    setPinHint(null);
    setSuggestions([]);
    setQuery("");

    if (prefill?.area) {
      setAreaLabel(prefill.area);
    } else {
      const isPlaceholder =
        !currentLabel ||
        currentLabel === "Set your delivery location" ||
        currentLabel === "Detecting exact location..." ||
        currentLabel === "Locating address..." ||
        currentLabel === "Tap to set your location";

      if (!isPlaceholder) {
        setAreaLabel(currentLabel);
      } else {
        reverseGeocodePin(start.lat, start.lng);
      }
    }

    setView("map");
  };

  const openEditAddress = (addr: SavedAddress) => {
    setOpenMenuId(null);
    setEditingAddress(addr);
    setPinCoords({ lat: addr.gps_lat, lng: addr.gps_lng });
    setAreaLabel(addr.area_label);
    setFlatAddress(addr.flat_address);
    setLandmark(addr.landmark || "");
    setAddressType(addr.address_type || "other");
    setCustomLabel(
      addr.address_type === "other" && addr.label.toLowerCase() !== "other"
        ? addr.label
        : ""
    );
    setPinAccuracyMeters(null);
    setPinHint(null);
    setSuggestions([]);
    setQuery("");
    setView("map");
  };

  const handleSelectSuggestion = (item: PlaceSuggestion) => {
    const lat = Number(parseFloat(item.lat).toFixed(6));
    const lng = Number(parseFloat(item.lon).toFixed(6));
    const shortLabel = formatShortPlace(item.display_name);

    if (view === "list") {
      openAddNewAddress({ lat, lng, area: shortLabel });
      return;
    }

    setPinAccuracyMeters(null);
    setPinHint(null);
    setPinCoords({ lat, lng });
    setAreaLabel(shortLabel);
    setSuggestions([]);
    setQuery("");

    if (mapRef.current) {
      skipNextMoveGeocodeRef.current = true;
      mapRef.current.setView([lat, lng], 18, { animate: true });
    }
  };

  const handleLocateMeOnMap = () => {
    if (cancelWatchRef.current) {
      cancelWatchRef.current();
      cancelWatchRef.current = null;
    }

    setLocatingOnMap(true);
    setPinHint(null);

    cancelWatchRef.current = getBestLocationFix(
      (lat, lng, accuracyMeters) => {
        setLocatingOnMap(false);
        setPinCoords({ lat, lng });
        setPinAccuracyMeters(accuracyMeters);
        if (accuracyMeters && accuracyMeters > 100) {
          setPinHint("Approximate network spot, drag pin onto your exact building");
        }
        if (mapRef.current) {
          mapRef.current.setView([lat, lng], 18, { animate: true });
        } else {
          reverseGeocodePin(lat, lng);
        }
      },
      () => {
        setLocatingOnMap(false);
        setPinHint("No GPS hardware detected, drag map pin to your exact house");
      }
    );
  };

  const syncSelectedToProfile = async (addr: {
    flat_address: string;
    landmark?: string | null;
    gps_lat: number;
    gps_lng: number;
  }) => {
    if (!userId) return;
    try {
      await supabase
        .from("profiles")
        .update({
          flat_address: addr.flat_address,
          landmark: addr.landmark || null,
          gps_lat: addr.gps_lat,
          gps_lng: addr.gps_lng,
        })
        .eq("id", userId);
    } catch {}
  };

  const handleSelectSavedAddress = async (addr: SavedAddress) => {
    setOpenMenuId(null);
    setSelectingId(addr.id);
    try {
      if (userId) {
        await supabase
          .from("saved_addresses")
          .update({ is_selected: false })
          .eq("user_id", userId);
        await supabase
          .from("saved_addresses")
          .update({ is_selected: true, updated_at: new Date().toISOString() })
          .eq("id", addr.id);
        await syncSelectedToProfile(addr);
      } else {
        const updated = savedAddresses.map((a) => ({
          ...a,
          is_selected: a.id === addr.id,
        }));
        setSavedAddresses(updated);
        try {
          localStorage.setItem(LOCAL_ADDR_KEY, JSON.stringify(updated));
        } catch {}
      }

      const displayLabel = `${addr.label} • ${addr.area_label}`;
      await onSaveCustomLocation(addr.gps_lat, addr.gps_lng, displayLabel);
      onClose();
    } finally {
      setSelectingId(null);
    }
  };

  const handleSaveAddressFromMap = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanFlat = flatAddress.trim();
    const cleanLandmark = landmark.trim();
    const cleanArea =
      areaLabel.trim() ||
      `Pinned Spot (${pinCoords.lat.toFixed(5)}, ${pinCoords.lng.toFixed(5)})`;

    if (!cleanFlat) {
      alert("Please enter your House / Flat / Shop number.");
      return;
    }

    const finalLabel =
      addressType === "home"
        ? "Home"
        : addressType === "work"
        ? "Work"
        : customLabel.trim() || "Other";

    setSavingAddress(true);
    try {
      if (userId) {
        await supabase
          .from("saved_addresses")
          .update({ is_selected: false })
          .eq("user_id", userId);

        if (editingAddress) {
          const { error } = await supabase
            .from("saved_addresses")
            .update({
              label: finalLabel,
              address_type: addressType,
              flat_address: cleanFlat,
              landmark: cleanLandmark || null,
              area_label: cleanArea,
              gps_lat: pinCoords.lat,
              gps_lng: pinCoords.lng,
              is_selected: true,
              updated_at: new Date().toISOString(),
            })
            .eq("id", editingAddress.id);
          if (error) throw error;
        } else {
          const { error } = await supabase.from("saved_addresses").insert({
            user_id: userId,
            label: finalLabel,
            address_type: addressType,
            flat_address: cleanFlat,
            landmark: cleanLandmark || null,
            area_label: cleanArea,
            gps_lat: pinCoords.lat,
            gps_lng: pinCoords.lng,
            is_selected: true,
          });
          if (error) throw error;
        }

        await syncSelectedToProfile({
          flat_address: cleanFlat,
          landmark: cleanLandmark || null,
          gps_lat: pinCoords.lat,
          gps_lng: pinCoords.lng,
        });
      } else {
        const nextItem: SavedAddress = {
          id: editingAddress?.id || crypto.randomUUID(),
          label: finalLabel,
          address_type: addressType,
          flat_address: cleanFlat,
          landmark: cleanLandmark || null,
          area_label: cleanArea,
          gps_lat: pinCoords.lat,
          gps_lng: pinCoords.lng,
          is_selected: true,
        };

        const updated = [
          nextItem,
          ...savedAddresses
            .filter((a) => a.id !== nextItem.id)
            .map((a) => ({ ...a, is_selected: false })),
        ];
        setSavedAddresses(updated);
        try {
          localStorage.setItem(LOCAL_ADDR_KEY, JSON.stringify(updated));
        } catch {}
      }

      await onSaveCustomLocation(
        pinCoords.lat,
        pinCoords.lng,
        `${finalLabel} • ${cleanArea}`
      );
      onClose();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Could not save address.");
    } finally {
      setSavingAddress(false);
    }
  };

  const handleDeleteAddress = async (addr: SavedAddress) => {
    setOpenMenuId(null);
    if (!confirm(`Delete saved address "${addr.label}"?`)) return;

    setSavedAddresses((prev) => prev.filter((a) => a.id !== addr.id));

    if (userId) {
      await supabase.from("saved_addresses").delete().eq("id", addr.id);
    } else {
      try {
        const next = savedAddresses.filter((a) => a.id !== addr.id);
        localStorage.setItem(LOCAL_ADDR_KEY, JSON.stringify(next));
      } catch {}
    }
    showToast("Address deleted");
  };

  const handleShareAddress = async (addr: SavedAddress) => {
    const fullText = `${addr.label}\n${formatFullDisplayAddress(
      addr
    )}\nhttps://www.google.com/maps?q=${addr.gps_lat},${addr.gps_lng}`;

    try {
      if (navigator.share) {
        await navigator.share({ title: addr.label, text: fullText });
        return;
      }
    } catch {}

    try {
      await navigator.clipboard.writeText(fullText);
      showToast("Address & pin link copied");
    } catch {
      window.open(
        `https://wa.me/?text=${encodeURIComponent(fullText)}`,
        "_blank",
        "noopener,noreferrer"
      );
    }
  };

  const handleRequestAddressFromFriend = () => {
    const msg =
      "Hi! Could you please share your delivery address (House/Flat No., Landmark) and your current location pin here for my Prepit order?";
    window.open(
      `https://wa.me/?text=${encodeURIComponent(msg)}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  const renderAddressIcon = (type: SavedAddress["address_type"]) => {
    if (type === "home") return <Home className="w-5 h-5 text-[#141C18]" strokeWidth={1.8} />;
    if (type === "work")
      return <Briefcase className="w-5 h-5 text-[#141C18]" strokeWidth={1.8} />;
    return <MapPin className="w-5 h-5 text-[#141C18]" strokeWidth={1.8} />;
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#141C18]/60 backdrop-blur-xs p-0 sm:p-4"
        >
          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={IOS_SHEET_SPRING}
            onClick={() => openMenuId && setOpenMenuId(null)}
            className="bg-[#F4F5F7] w-full max-w-md h-[92vh] sm:h-auto sm:max-h-[90vh] rounded-t-[28px] sm:rounded-[28px] flex flex-col overflow-hidden shadow-2xl border border-[#E6E2D8]"
          >
            {/* TOP WHITE HEADER */}
            <div className="bg-white px-4 pt-3.5 pb-3.5 border-b border-[#ECEEF2] shrink-0">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    if (view === "map") {
                      setView("list");
                      setQuery("");
                      setSuggestions([]);
                    } else {
                      onClose();
                    }
                  }}
                  aria-label={view === "map" ? "Back to Select Location" : "Close"}
                  className="w-9 h-9 rounded-full bg-white border border-[#E5E7EB] flex items-center justify-center text-[#141C18] shadow-2xs shrink-0 hover:bg-[#F7F8FA]"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <h2 className="font-extrabold text-[17px] text-[#141C18] tracking-tight">
                  {view === "list"
                    ? "Select Location"
                    : editingAddress
                    ? "Edit Address"
                    : "Add New Address"}
                </h2>
              </div>

              {/* Search Address Box */}
              <div className="relative mt-3.5">
                <Search className="w-4 h-4 text-[#5C6B63] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search Address"
                  className="w-full bg-white text-[#141C18] border border-[#D8DCE2] rounded-xl pl-10 pr-9 py-2.5 text-sm font-medium placeholder:text-[#8A94A0] focus:outline-none focus:border-[#0D4F3C]"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery("");
                      setSuggestions([]);
                    }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5C6B63]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {searching && (
                <p className="text-[11px] font-semibold text-[#5C6B63] mt-2 text-center">
                  Searching places...
                </p>
              )}

              {!searching && suggestions.length > 0 && (
                <div className="mt-2 bg-white border border-[#E5E7EB] rounded-2xl divide-y divide-[#F0F2F5] overflow-hidden shadow-md max-h-52 overflow-y-auto">
                  {suggestions.map((item) => {
                    const shortLabel = formatShortPlace(item.display_name);
                    return (
                      <button
                        key={item.place_id}
                        type="button"
                        onClick={() => handleSelectSuggestion(item)}
                        className="w-full text-left px-3.5 py-2.5 hover:bg-[#F7F9F8] flex items-start gap-2.5 transition-colors"
                      >
                        <MapPin className="w-4 h-4 text-[#0D4F3C] shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <p className="font-bold text-xs text-[#141C18] truncate">
                            {shortLabel}
                          </p>
                          <p className="text-[11px] text-[#6B7280] line-clamp-1">
                            {item.display_name}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* BODY CONTENT */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
              {toastMsg && (
                <div className="bg-[#141C18] text-white text-xs font-bold px-3.5 py-2 rounded-xl text-center">
                  {toastMsg}
                </div>
              )}

              {/* VIEW 1: SELECT LOCATION & SAVED ADDRESSES LIST */}
              {view === "list" && (
                <>
                  {/* Card 1: Use my Current Location + Add New Address */}
                  <div className="bg-white rounded-2xl border border-[#EAECF0] divide-y divide-[#F0F2F5] overflow-hidden shadow-2xs">
                    <button
                      type="button"
                      disabled={gpsStatus === "loading"}
                      onClick={() => {
                        onUseCurrentLocation();
                        onClose();
                      }}
                      className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[#F7FBF9] transition-colors text-left"
                    >
                      <span className="inline-flex items-center gap-3 text-[#0D4F3C] font-bold text-sm">
                        <LocateFixed className="w-5 h-5 shrink-0" />
                        <span>
                          {gpsStatus === "loading"
                            ? "Detecting Current Location..."
                            : "Use my Current Location"}
                        </span>
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openAddNewAddress()}
                      className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[#F7FBF9] transition-colors text-left"
                    >
                      <span className="inline-flex items-center gap-3 text-[#0D4F3C] font-bold text-sm">
                        <Plus className="w-5 h-5 shrink-0" />
                        <span>Add New Address</span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-[#6B7280] shrink-0" />
                    </button>
                  </div>

                  {/* Card 2: Request address from friend (WhatsApp) */}
                  <button
                    type="button"
                    onClick={handleRequestAddressFromFriend}
                    className="w-full bg-white rounded-2xl border border-[#EAECF0] px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[#F7FBF9] transition-colors shadow-2xs text-left"
                  >
                    <span className="inline-flex items-center gap-3 text-[#141C18] font-bold text-sm">
                      <MessageCircle className="w-5 h-5 text-[#16A34A] shrink-0" />
                      <span>Request address from friend</span>
                    </span>
                    <ChevronRight className="w-4 h-4 text-[#6B7280] shrink-0" />
                  </button>

                  {/* Saved Addresses Section */}
                  <div className="pt-1">
                    <h3 className="font-extrabold text-[15px] text-[#141C18] mb-2.5 px-0.5">
                      Saved Addresses
                    </h3>

                    {loadingAddresses ? (
                      <div className="bg-white rounded-2xl border border-[#EAECF0] p-6 flex items-center justify-center gap-2 text-xs font-semibold text-[#5C6B63]">
                        <Loader2 className="w-4 h-4 animate-spin text-[#0D4F3C]" />
                        <span>Loading saved addresses...</span>
                      </div>
                    ) : savedAddresses.length === 0 ? (
                      <div className="bg-white rounded-2xl border border-[#EAECF0] p-6 text-center space-y-2">
                        <p className="font-bold text-sm text-[#141C18]">
                          No saved addresses yet
                        </p>
                        <p className="text-xs text-[#6B7280]">
                          Tap <strong>Add New Address</strong> above to save Home, Work, or friend addresses for 1-tap ordering.
                        </p>
                      </div>
                    ) : (
                      <div className="bg-white rounded-2xl border border-[#EAECF0] divide-y divide-[#F0F2F5] shadow-2xs">
                        {savedAddresses.map((addr) => {
                          const km = userRefCoords
                            ? calcKm(
                                userRefCoords.lat,
                                userRefCoords.lng,
                                addr.gps_lat,
                                addr.gps_lng
                              )
                            : null;
                          const distText = formatDistanceBadge(km);
                          const isBusy = selectingId === addr.id;

                          return (
                            <div
                              key={addr.id}
                              className="relative px-4 py-3.5 flex items-start gap-3 hover:bg-[#FAFBF9] transition-colors"
                            >
                              {/* Clickable address body */}
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleSelectSavedAddress(addr)}
                                className="flex-1 min-w-0 flex items-start gap-3 text-left"
                              >
                                <div className="mt-0.5 shrink-0">
                                  {renderAddressIcon(addr.address_type)}
                                </div>

                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="font-extrabold text-sm text-[#141C18]">
                                      {addr.label}
                                    </span>

                                    {distText && (
                                      <span className="text-xs font-semibold text-[#6B7280] tabular-nums">
                                        • {distText}
                                      </span>
                                    )}

                                    {addr.is_selected && (
                                      <span className="text-[11px] font-bold bg-[#E6F7EE] text-[#15803D] px-2 py-0.5 rounded-md">
                                        Selected
                                      </span>
                                    )}

                                    {isBusy && (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0D4F3C]" />
                                    )}
                                  </div>

                                  <p className="text-xs font-medium text-[#6B7280] mt-1 line-clamp-2 leading-relaxed">
                                    {formatFullDisplayAddress(addr)}
                                  </p>
                                </div>
                              </button>

                              {/* Right Share & Three-Dots Actions */}
                              <div className="flex items-center gap-0.5 shrink-0 pt-1">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleShareAddress(addr);
                                  }}
                                  aria-label={`Share ${addr.label}`}
                                  className="p-1.5 rounded-full text-[#4B5563] hover:bg-[#F3F4F6]"
                                >
                                  <Share2 className="w-4 h-4" />
                                </button>

                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setOpenMenuId((prev) =>
                                      prev === addr.id ? null : addr.id
                                    );
                                  }}
                                  aria-label={`Options for ${addr.label}`}
                                  className="p-1.5 rounded-full text-[#4B5563] hover:bg-[#F3F4F6]"
                                >
                                  <MoreVertical className="w-4 h-4" />
                                </button>
                              </div>

                              {/* Edit / Delete Menu Popover */}
                              {openMenuId === addr.id && (
                                <div
                                  onClick={(e) => e.stopPropagation()}
                                  className="absolute right-4 top-11 z-20 w-36 bg-white border border-[#E5E7EB] rounded-xl shadow-lg py-1 overflow-hidden"
                                >
                                  <button
                                    type="button"
                                    onClick={() => openEditAddress(addr)}
                                    className="w-full px-3.5 py-2 text-left text-xs font-bold text-[#141C18] hover:bg-[#F4F5F7] flex items-center gap-2"
                                  >
                                    <Pencil className="w-3.5 h-3.5 text-[#0D4F3C]" />
                                    <span>Edit</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteAddress(addr)}
                                    className="w-full px-3.5 py-2 text-left text-xs font-bold text-red-600 hover:bg-red-50 flex items-center gap-2"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    <span>Delete</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </>
              )}

              {/* VIEW 2: ADD / EDIT ADDRESS WITH MAP PIN */}
              {view === "map" && (
                <form onSubmit={handleSaveAddressFromMap} className="space-y-3.5">
                  {/* Interactive Map Stage */}
                  <div className="relative rounded-2xl overflow-hidden border border-[#DCE3DD] bg-[#E8EFEA] h-56 sm:h-60">
                    <div ref={mapContainerRef} className="w-full h-full z-0" />

                    {/* Top Controls: Satellite vs Map */}
                    <div className="absolute top-2.5 inset-x-2.5 flex items-center justify-between gap-2 z-[800] pointer-events-none">
                      <span className="bg-[#141C18]/85 text-white text-[10px] font-extrabold px-2.5 py-1 rounded-full tabular-nums">
                        {locatingOnMap
                          ? "Locking GPS signal..."
                          : pinAccuracyMeters !== null
                          ? `GPS ±${pinAccuracyMeters}m • Drag to adjust`
                          : "Drag map onto exact house"}
                      </span>

                      <div className="pointer-events-auto inline-flex bg-white/95 rounded-full p-0.5 border border-[#DCE3DD] shadow-sm">
                        <button
                          type="button"
                          onClick={() => setMapStyle("satellite")}
                          className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold transition-colors ${
                            mapStyle === "satellite"
                              ? "bg-[#0D4F3C] text-[#D9F99D]"
                              : "text-[#5C6B63]"
                          }`}
                        >
                          Satellite
                        </button>
                        <button
                          type="button"
                          onClick={() => setMapStyle("street")}
                          className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold transition-colors ${
                            mapStyle === "street"
                              ? "bg-[#0D4F3C] text-[#D9F99D]"
                              : "text-[#5C6B63]"
                          }`}
                        >
                          Map
                        </button>
                      </div>
                    </div>

                    {/* Center Pin */}
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-[800]">
                      <div className="flex flex-col items-center -mt-7">
                        <div
                          className={`px-2.5 py-1 rounded-full bg-[#0D4F3C] text-[#D9F99D] text-[10px] font-extrabold shadow-md transition-transform duration-150 ${
                            isMovingMap ? "-translate-y-1.5 scale-105" : ""
                          }`}
                        >
                          Deliver Here
                        </div>
                        <div
                          className={`w-8 h-8 rounded-full bg-[#0D4F3C] border-[3px] border-white text-[#D9F99D] flex items-center justify-center shadow-lg mt-1 transition-transform duration-150 ${
                            isMovingMap ? "-translate-y-1.5" : ""
                          }`}
                        >
                          <MapPin className="w-4 h-4" />
                        </div>
                        <div className="w-2.5 h-2.5 rounded-full bg-[#141C18]/70 ring-2 ring-white mt-0.5" />
                      </div>
                    </div>

                    {/* Zoom Controls */}
                    <div className="absolute left-2.5 bottom-2.5 z-[800] flex flex-col gap-1.5">
                      <button
                        type="button"
                        onClick={() => mapRef.current?.zoomIn()}
                        aria-label="Zoom in"
                        className="w-8 h-8 rounded-xl bg-white border border-[#DCE3DD] text-[#141C18] flex items-center justify-center shadow-sm"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => mapRef.current?.zoomOut()}
                        aria-label="Zoom out"
                        className="w-8 h-8 rounded-xl bg-white border border-[#DCE3DD] text-[#141C18] flex items-center justify-center shadow-sm"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Locate Pin Button */}
                    <button
                      type="button"
                      onClick={handleLocateMeOnMap}
                      disabled={locatingOnMap}
                      className="absolute right-2.5 bottom-2.5 z-[800] bg-white hover:bg-[#F1F7F4] text-[#0D4F3C] border border-[#DCE3DD] font-extrabold text-[11px] px-3 py-2 rounded-xl shadow-sm inline-flex items-center gap-1.5"
                    >
                      <LocateFixed className="w-3.5 h-3.5" />
                      <span>{locatingOnMap ? "Locking..." : "Locate Me"}</span>
                    </button>
                  </div>

                  {pinHint && (
                    <p className="text-[11px] font-bold text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3 py-1.5">
                      {pinHint}
                    </p>
                  )}

                  {/* Detected Area Preview */}
                  <div className="bg-white border border-[#EAECF0] rounded-2xl px-3.5 py-2.5 flex items-start gap-2.5">
                    <MapPin className="w-4 h-4 text-[#0D4F3C] shrink-0 mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#6B7280]">
                        Pinned Area
                      </p>
                      <p className="text-xs font-extrabold text-[#141C18] truncate mt-0.5">
                        {resolvingPinAddress
                          ? "Finding street name..."
                          : areaLabel || "Move pin on map"}
                      </p>
                    </div>
                  </div>

                  {/* Doorstep Details Card */}
                  <div className="bg-white border border-[#EAECF0] rounded-2xl p-3.5 space-y-3">
                    <div>
                      <label className="text-[11px] font-extrabold text-[#141C18] block mb-1">
                        House / Flat / Shop No. &amp; Building *
                      </label>
                      <input
                        type="text"
                        required
                        value={flatAddress}
                        onChange={(e) => setFlatAddress(e.target.value)}
                        placeholder="e.g., 2-4-265, Flat 302, Sri Sai Residency"
                        className="w-full bg-[#F7F8FA] border border-[#DCE3DD] rounded-xl px-3 py-2.5 text-xs font-semibold text-[#141C18] focus:outline-none focus:border-[#0D4F3C]"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] font-extrabold text-[#141C18] block mb-1">
                        Landmark / Street (Optional)
                      </label>
                      <input
                        type="text"
                        value={landmark}
                        onChange={(e) => setLandmark(e.target.value)}
                        placeholder="e.g., Opp. KPN Fresh, Near Park"
                        className="w-full bg-[#F7F8FA] border border-[#DCE3DD] rounded-xl px-3 py-2.5 text-xs font-semibold text-[#141C18] focus:outline-none focus:border-[#0D4F3C]"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] font-extrabold text-[#141C18] block mb-1.5">
                        Save Address As
                      </label>
                      <div className="flex items-center gap-2">
                        {(
                          [
                            { id: "home", label: "Home", Icon: Home },
                            { id: "work", label: "Work", Icon: Briefcase },
                            { id: "other", label: "Other", Icon: MapPin },
                          ] as const
                        ).map(({ id, label, Icon }) => {
                          const active = addressType === id;
                          return (
                            <button
                              key={id}
                              type="button"
                              onClick={() => setAddressType(id)}
                              className={`flex-1 py-2 px-3 rounded-xl text-xs font-extrabold border inline-flex items-center justify-center gap-1.5 transition-colors ${
                                active
                                  ? "bg-[#0D4F3C] text-[#D9F99D] border-[#0D4F3C]"
                                  : "bg-[#F7F8FA] text-[#4B5563] border-[#DCE3DD]"
                              }`}
                            >
                              <Icon className="w-3.5 h-3.5" />
                              <span>{label}</span>
                            </button>
                          );
                        })}
                      </div>

                      {addressType === "other" && (
                        <input
                          type="text"
                          value={customLabel}
                          onChange={(e) => setCustomLabel(e.target.value)}
                          placeholder="Custom name (optional, e.g., Chandana, Mom's Home)"
                          className="w-full mt-2 bg-[#F7F8FA] border border-[#DCE3DD] rounded-xl px-3 py-2 text-xs font-semibold text-[#141C18] focus:outline-none focus:border-[#0D4F3C]"
                        />
                      )}
                    </div>
                  </div>

                  {/* Save Button */}
                  <button
                    type="submit"
                    disabled={savingAddress || resolvingPinAddress}
                    className="w-full bg-[#0D4F3C] hover:bg-[#093B2C] disabled:bg-zinc-300 text-[#D9F99D] font-extrabold text-xs py-3.5 px-4 rounded-2xl flex items-center justify-center gap-2 shadow-sm transition-colors"
                  >
                    {savingAddress ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Check className="w-4 h-4" />
                    )}
                    <span>
                      {savingAddress
                        ? "Saving Address..."
                        : editingAddress
                        ? "Update & Select Address"
                        : "Save & Select Address"}
                    </span>
                  </button>
                </form>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}