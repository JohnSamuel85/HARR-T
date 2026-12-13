"use client";

import { useEffect, useRef, useMemo } from "react";
import type * as LeafletNS from "leaflet";
import { getStraightLineKm } from "@/lib/delivery";
import { IconExpressTimer } from "./PrepitIcons";

export default function LiveOrderMap({
  riderLat,
  riderLng,
  customerLat,
  customerLng,
  riderName,
  riderPhone,
  status,
}: {
  riderLat: number | null;
  riderLng: number | null;
  customerLat: number | null;
  customerLng: number | null;
  riderName?: string | null;
  riderPhone?: string | null;
  status: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletNS.Map | null>(null);
  const riderMarkerRef = useRef<LeafletNS.Marker | null>(null);
  const homeMarkerRef = useRef<LeafletNS.Marker | null>(null);
  const routeLineRef = useRef<LeafletNS.Polyline | null>(null);

  const hasRider =
    typeof riderLat === "number" &&
    typeof riderLng === "number" &&
    Number.isFinite(riderLat) &&
    Number.isFinite(riderLng);

  const hasCustomer =
    typeof customerLat === "number" &&
    typeof customerLng === "number" &&
    Number.isFinite(customerLat) &&
    Number.isFinite(customerLng);

  const etaMinutes = useMemo(() => {
    if (!hasRider || !hasCustomer) return null;
    const roadKm =
      getStraightLineKm(riderLat!, riderLng!, customerLat!, customerLng!) * 1.25;
    if (roadKm < 0.25) return 2;
    return Math.max(3, Math.round((roadKm / 22) * 60));
  }, [hasRider, hasCustomer, riderLat, riderLng, customerLat, customerLng]);

  useEffect(() => {
    if (!containerRef.current || (!hasRider && !hasCustomer)) return;

    let cancelled = false;
    let resizeTimer: ReturnType<typeof setTimeout> | null = null;

    const initMap = async () => {
      const L = await import("leaflet");
      if (cancelled || !containerRef.current) return;

      const initialLat = hasRider ? riderLat! : customerLat!;
      const initialLng = hasRider ? riderLng! : customerLng!;

      if (!mapRef.current) {
        const map = L.map(containerRef.current, {
          center: [initialLat, initialLng],
          zoom: 16,
          zoomControl: false,
          attributionControl: false,
        });

        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
        }).addTo(map);

        mapRef.current = map;
      }

      const map = mapRef.current;

      const riderIcon = L.divIcon({
        className: "",
        iconSize: [42, 42],
        iconAnchor: [21, 21],
        html: `
          <div style="width:42px;height:42px;border-radius:999px;background:#0D4F3C;border:3px solid #D9F99D;display:flex;align-items:center;justify-content:center;box-shadow:0 8px 20px rgba(13,79,60,0.45);">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <circle cx="6.5" cy="17.5" r="2.5" stroke="#D9F99D" stroke-width="2"/>
              <circle cx="17.5" cy="17.5" r="2.5" stroke="#D9F99D" stroke-width="2"/>
              <path d="M9 17.5H13L15.5 11.5H11.5M14 8.5H17L18.5 12" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </div>
        `,
      });

      const homeIcon = L.divIcon({
        className: "",
        iconSize: [34, 34],
        iconAnchor: [17, 17],
        html: `
          <div style="width:34px;height:34px;border-radius:999px;background:#141C18;border:3px solid #FFFFFF;display:flex;align-items:center;justify-content:center;box-shadow:0 6px 16px rgba(20,28,24,0.35);">
            <div style="width:10px;height:10px;border-radius:999px;background:#D9F99D;"></div>
          </div>
        `,
      });

      if (hasRider) {
        if (!riderMarkerRef.current) {
          riderMarkerRef.current = L.marker([riderLat!, riderLng!], {
            icon: riderIcon,
          }).addTo(map);
        } else {
          riderMarkerRef.current.setLatLng([riderLat!, riderLng!]);
        }
      }

      if (hasCustomer) {
        if (!homeMarkerRef.current) {
          homeMarkerRef.current = L.marker([customerLat!, customerLng!], {
            icon: homeIcon,
          }).addTo(map);
        } else {
          homeMarkerRef.current.setLatLng([customerLat!, customerLng!]);
        }
      }

      if (hasRider && hasCustomer) {
        const points: [number, number][] = [
          [riderLat!, riderLng!],
          [customerLat!, customerLng!],
        ];
        if (!routeLineRef.current) {
          routeLineRef.current = L.polyline(points, {
            color: "#0D4F3C",
            weight: 4,
            dashArray: "8, 8",
            opacity: 0.85,
          }).addTo(map);
        } else {
          routeLineRef.current.setLatLngs(points);
        }

        const bounds = L.latLngBounds(points);
        map.fitBounds(bounds, { padding: [46, 46], maxZoom: 16 });
      } else {
        map.setView([initialLat, initialLng], 16);
      }

      resizeTimer = setTimeout(() => {
        map.invalidateSize();
      }, 250);
    };

    initMap();

    return () => {
      cancelled = true;
      if (resizeTimer) clearTimeout(resizeTimer);
    };
  }, [hasRider, hasCustomer, riderLat, riderLng, customerLat, customerLng]);

  useEffect(() => {
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        riderMarkerRef.current = null;
        homeMarkerRef.current = null;
        routeLineRef.current = null;
      }
    };
  }, []);

  if (!hasRider && !hasCustomer) return null;

  return (
    <div className="bg-white border-b border-[#E8E6DF] overflow-hidden">
      <div ref={containerRef} className="w-full h-56 sm:h-64 z-0" />

      <div className="px-4 py-3 bg-[#F1F7F4] border-t border-[#D4E7DD] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-full bg-[#0D4F3C] text-[#D9F99D] flex items-center justify-center shrink-0">
            <IconExpressTimer className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="font-extrabold text-xs text-[#141C18] truncate">
              {hasRider
                ? etaMinutes
                  ? `Arriving in ~${etaMinutes} mins`
                  : "Prepit Delivery Partner on the way"
                : status === "Out for Delivery"
                ? "Your fresh pack is heading to your doorstep"
                : "Doorstep pin confirmed for delivery"}
            </p>
            <p className="text-[11px] font-semibold text-[#5C6B63] truncate">
              {riderName
                ? `Prepit Partner: ${riderName}`
                : "Sealed fresh in food-grade pouches"}
            </p>
          </div>
        </div>

        {riderPhone && (
          <a
            href={`tel:${riderPhone}`}
            className="shrink-0 bg-[#0D4F3C] hover:bg-[#093B2C] text-[#D9F99D] font-extrabold text-xs px-3.5 py-2 rounded-full transition-colors"
          >
            Call Partner
          </a>
        )}
      </div>
    </div>
  );
}