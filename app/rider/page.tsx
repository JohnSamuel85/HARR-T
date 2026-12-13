"use client";

import { useState, useEffect, useRef, useCallback } from "react";

interface RiderOrder {
  id: string;
  customer_name: string;
  customer_phone: string;
  flat_address: string;
  landmark: string | null;
  delivery_slot: string;
  total_amount: number;
  status: string;
  gps_lat: number | null;
  gps_lng: number | null;
  delivery_mode?: string | null;
  distance_km?: number | null;
}

export default function RiderConsolePage() {
  const [pin, setPin] = useState("");
  const [authenticated, setAuthenticated] = useState(false);
  const [riderName, setRiderName] = useState("");
  const [riderPhone, setRiderPhone] = useState("");
  const [orders, setOrders] = useState<RiderOrder[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const [trackingOrderId, setTrackingOrderId] = useState<string | null>(null);
  const [lastPingTime, setLastPingTime] = useState<string>("");
  const watchIdRef = useRef<number | null>(null);
  const wakeLockRef = useRef<{ release?: () => Promise<void> } | null>(null);

  const fetchOrders = useCallback(async (activePin: string) => {
    setLoading(true);
    setErrorMsg("");
    try {
      const res = await fetch(`/api/rider?pin=${encodeURIComponent(activePin)}`);
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Wrong PIN");
        setAuthenticated(false);
        return;
      }
      setAuthenticated(true);
      setOrders(data.orders || []);
    } catch {
      setErrorMsg("Network error loading orders");
    } finally {
      setLoading(false);
    }
  }, []);

  const stopTracking = useCallback(() => {
    if (watchIdRef.current !== null && typeof navigator !== "undefined") {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    if (wakeLockRef.current?.release) {
      wakeLockRef.current.release().catch(() => {});
      wakeLockRef.current = null;
    }
    setTrackingOrderId(null);
  }, []);

  useEffect(() => {
    return () => stopTracking();
  }, [stopTracking]);

  const sendLocationPing = async (
    orderId: string,
    lat: number,
    lng: number
  ) => {
    try {
      await fetch("/api/rider", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pin,
          orderId,
          lat,
          lng,
          riderName,
          riderPhone,
        }),
      });
      setLastPingTime(
        new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })
      );
    } catch {}
  };

  const startLiveTrip = async (orderId: string) => {
    if (!navigator.geolocation) {
      alert("GPS is not supported on this phone browser.");
      return;
    }

    stopTracking();
    setTrackingOrderId(orderId);

    // Keep phone screen awake while riding so GPS stays active
    try {
      const navWithWake = navigator as Navigator & {
        wakeLock?: { request: (type: "screen") => Promise<{ release: () => Promise<void> }> };
      };
      if (navWithWake.wakeLock) {
        wakeLockRef.current = await navWithWake.wakeLock.request("screen");
      }
    } catch {}

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        sendLocationPing(orderId, pos.coords.latitude, pos.coords.longitude);
      },
      () => {
        setErrorMsg("Please allow Location permission in your browser.");
      },
      { enableHighAccuracy: true, maximumAge: 3000, timeout: 10000 }
    );
  };

  const handleMarkDelivered = async (orderId: string) => {
    stopTracking();
    await fetch("/api/rider", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin, orderId, markDelivered: true }),
    });
    fetchOrders(pin);
  };

  if (!authenticated) {
    return (
      <div className="min-h-screen bg-[#FBF9F5] flex items-center justify-center px-4">
        <div className="w-full max-w-sm bg-white rounded-[28px] border border-[#E6E2D8] p-6 shadow-md">
          <div className="w-11 h-11 rounded-2xl bg-[#0D4F3C] text-[#D9F99D] font-extrabold text-lg flex items-center justify-center mb-3">
            P
          </div>
          <h1 className="font-extrabold text-lg text-[#141C18]">
            Prepit Delivery Partner
          </h1>
          <p className="text-xs text-[#5C6B63] mt-1">
            Enter your 4-digit Rider PIN to start live doorstep GPS tracking.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              fetchOrders(pin);
            }}
            className="mt-4 space-y-3"
          >
            <input
              type="text"
              placeholder="Your Name (e.g., Uday)"
              value={riderName}
              onChange={(e) => setRiderName(e.target.value)}
              className="w-full bg-[#FBF9F5] border border-[#DCE3DD] rounded-xl px-3.5 py-2.5 text-sm font-semibold"
            />
            <input
              type="tel"
              placeholder="Your Mobile Number (Optional)"
              value={riderPhone}
              onChange={(e) => setRiderPhone(e.target.value)}
              className="w-full bg-[#FBF9F5] border border-[#DCE3DD] rounded-xl px-3.5 py-2.5 text-sm font-semibold"
            />
            <input
              type="password"
              inputMode="numeric"
              required
              placeholder="Rider PIN *"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              className="w-full bg-[#FBF9F5] border border-[#DCE3DD] rounded-xl px-3.5 py-2.5 text-sm font-extrabold tracking-widest"
            />
            {errorMsg && (
              <p className="text-xs font-bold text-red-600">{errorMsg}</p>
            )}
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#0D4F3C] text-[#D9F99D] font-extrabold text-sm py-3 rounded-xl"
            >
              {loading ? "Checking..." : "Open Active Deliveries"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FBF9F5] text-[#141C18] pb-16">
      <header className="bg-[#0D4F3C] text-white px-4 py-3.5 flex items-center justify-between">
        <div>
          <h1 className="font-extrabold text-base">Prepit Rider Console</h1>
          <p className="text-[11px] text-[#D1FAE5]">
            {trackingOrderId
              ? `Live GPS streaming • Last ping ${lastPingTime || "now"}`
              : "Tap Start Trip when leaving kitchen"}
          </p>
        </div>
        <button
          type="button"
          onClick={() => fetchOrders(pin)}
          className="text-xs font-extrabold bg-[#13664E] text-[#D9F99D] px-3 py-1.5 rounded-full"
        >
          Refresh
        </button>
      </header>

      <main className="max-w-lg mx-auto px-4 pt-4 space-y-3.5">
        {orders.length === 0 ? (
          <div className="bg-white rounded-3xl border border-[#E6E2D8] p-8 text-center">
            <p className="font-extrabold text-sm">No active deliveries right now</p>
          </div>
        ) : (
          orders.map((ord) => {
            const isTrackingThis = trackingOrderId === ord.id;
            const mapsUrl =
              typeof ord.gps_lat === "number" && typeof ord.gps_lng === "number"
                ? `https://www.google.com/maps/dir/?api=1&destination=${ord.gps_lat},${ord.gps_lng}`
                : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                    ord.flat_address
                  )}`;

            return (
              <div
                key={ord.id}
                className={`bg-white rounded-3xl border p-4 space-y-3 ${
                  isTrackingThis
                    ? "border-[#0D4F3C] ring-2 ring-[#D9F99D]"
                    : "border-[#E6E2D8]"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-extrabold text-[#0D4F3C] bg-[#F1F7F4] px-2.5 py-0.5 rounded-full">
                        #{ord.id.slice(0, 8).toUpperCase()}
                      </span>
                      {ord.delivery_mode === "extended" && (
                        <span className="text-[10px] font-extrabold bg-amber-100 text-amber-900 px-2 py-0.5 rounded-full">
                          Extended ({ord.distance_km ?? ">5"} km)
                        </span>
                      )}
                    </div>
                    <h2 className="font-extrabold text-base mt-1.5">
                      {ord.customer_name}
                    </h2>
                    <p className="text-xs text-[#5C6B63]">
                      {ord.flat_address}
                      {ord.landmark ? ` • ${ord.landmark}` : ""}
                    </p>
                  </div>
                  <span className="font-extrabold text-base text-[#0D4F3C]">
                    ₹{ord.total_amount}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <a
                    href={`tel:${ord.customer_phone}`}
                    className="text-center bg-[#F7F5EF] border border-[#E6E2D8] font-extrabold text-xs py-2.5 rounded-xl"
                  >
                    Call Customer
                  </a>
                  <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-center bg-[#F7F5EF] border border-[#E6E2D8] font-extrabold text-xs py-2.5 rounded-xl"
                  >
                    Open Navigation
                  </a>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  {isTrackingThis ? (
                    <button
                      type="button"
                      onClick={stopTracking}
                      className="bg-amber-600 text-white font-extrabold text-xs py-3 rounded-xl"
                    >
                      Pause GPS
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => startLiveTrip(ord.id)}
                      className="bg-[#0D4F3C] text-[#D9F99D] font-extrabold text-xs py-3 rounded-xl"
                    >
                      Start Live Trip
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleMarkDelivered(ord.id)}
                    className="bg-[#ECFCCB] text-[#0D4F3C] border border-[#BEF264] font-extrabold text-xs py-3 rounded-xl"
                  >
                    Mark Delivered
                  </button>
                </div>
              </div>
            );
          })
        )}
      </main>
    </div>
  );
}