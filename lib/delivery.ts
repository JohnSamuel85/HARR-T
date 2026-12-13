export interface DeliveryQuote {
  inRange: boolean;
  isExtendedZone: boolean; // true when > 5 km and <= 15 km (internal use only)
  distanceKm: number; // internal use only, never show on customer UI
  durationMinutes: number; // internal use only
  surgeMultiplier: number; // internal use only
  deliveryFee: number;
}

export interface DrivingRouteStats {
  distanceKm: number;
  durationMinutes: number;
}

export function getStraightLineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export async function fetchDrivingRoute(
  shopLat: number,
  shopLng: number,
  custLat: number,
  custLng: number
): Promise<DrivingRouteStats> {
  const straightKm = getStraightLineKm(shopLat, shopLng, custLat, custLng);

  // If coordinates are identical or within 250 meters, avoid road U-turn detours
  if (straightKm <= 0.25) {
    return {
      distanceKm: Number(straightKm.toFixed(2)),
      durationMinutes: 2,
    };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(
      `https://router.project-osrm.org/route/v1/driving/${shopLng},${shopLat};${custLng},${custLat}?overview=false`,
      { signal: controller.signal }
    );
    clearTimeout(timer);

    if (res.ok) {
      const data = await res.json();
      const route = data?.routes?.[0];
      const meters = route?.distance;
      const seconds = route?.duration;

      if (typeof meters === "number" && meters > 0) {
        const distanceKm = Number((meters / 1000).toFixed(2));
        // OSRM free-flow time adjusted by 1.35x for real city two-wheeler traffic
        const rawMinutes =
          typeof seconds === "number" && seconds > 0
            ? (seconds * 1.35) / 60
            : distanceKm * 2.6;
        const durationMinutes = Number(
          Math.max(distanceKm * 2.1, rawMinutes).toFixed(1)
        );
        return { distanceKm, durationMinutes };
      }
    }
  } catch {}

  // Fallback: 1.25x straight-line buffer for city road turns
  const fallbackKm = Number((straightKm * 1.25).toFixed(2));
  return {
    distanceKm: fallbackKm,
    durationMinutes: Number((fallbackKm * 2.7).toFixed(1)),
  };
}

export async function fetchDrivingKm(
  shopLat: number,
  shopLng: number,
  custLat: number,
  custLng: number
): Promise<number> {
  const route = await fetchDrivingRoute(shopLat, shopLng, custLat, custLng);
  return route.distanceKm;
}

function getCurrentIstHour(): number {
  try {
    const hourStr = new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Kolkata",
      hour: "numeric",
      hour12: false,
    }).format(new Date());
    const parsed = Number(hourStr);
    if (Number.isFinite(parsed)) return parsed % 24;
  } catch {}
  // Fallback UTC + 5:30
  const istDate = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  return istDate.getUTCHours();
}

export function getPeakDemandMultiplier(deliverySlot?: string): number {
  const slot = (deliverySlot || "").toLowerCase();

  // Scheduled delivery windows reflect expected courier demand at dispatch time
  if (slot.includes("morning") || slot.includes("7–9") || slot.includes("7-9")) {
    return 1.08;
  }
  if (slot.includes("evening") || slot.includes("5–7") || slot.includes("5-7")) {
    return 1.18;
  }

  // Express / immediate orders use live Hyderabad (IST) rush-hour demand
  const hour = getCurrentIstHour();
  if (hour >= 17 && hour <= 21) return 1.2; // Evening office & dinner rush (+20%)
  if (hour >= 8 && hour <= 10) return 1.15; // Morning office rush (+15%)
  if (hour >= 12 && hour <= 14) return 1.05; // Afternoon lunch peak (+5%)
  return 1.0;
}

export function calculateDeliveryQuote({
  subtotal,
  distanceKm,
  durationMinutes = null,
  deliverySlot,
  freeDeliveryMin = 149,
  baseLocalFee = 20,
  selfDeliveryMaxKm = 5,
  maxAllowedKm = 15,
  parcelBaseFare = 30,
  parcelPerKmRate = 10,
}: {
  subtotal: number;
  distanceKm: number | null;
  durationMinutes?: number | null;
  deliverySlot?: string;
  freeDeliveryMin?: number;
  baseLocalFee?: number;
  selfDeliveryMaxKm?: number;
  maxAllowedKm?: number;
  parcelBaseFare?: number;
  parcelPerKmRate?: number;
}): DeliveryQuote {
  if (distanceKm === null || !Number.isFinite(distanceKm)) {
    const fee = subtotal >= freeDeliveryMin || subtotal === 0 ? 0 : baseLocalFee;
    return {
      inRange: true,
      isExtendedZone: false,
      distanceKm: 0,
      durationMinutes: 0,
      surgeMultiplier: 1,
      deliveryFee: fee,
    };
  }

  if (distanceKm > maxAllowedKm) {
    return {
      inRange: false,
      isExtendedZone: true,
      distanceKm,
      durationMinutes: durationMinutes ?? 0,
      surgeMultiplier: 1,
      deliveryFee: 0,
    };
  }

  // 0 to 5 km: Self-delivery with normal free-delivery minimum
  if (distanceKm <= selfDeliveryMaxKm) {
    const fee = subtotal >= freeDeliveryMin || subtotal === 0 ? 0 : baseLocalFee;
    return {
      inRange: true,
      isExtendedZone: false,
      distanceKm,
      durationMinutes: durationMinutes ?? Number((distanceKm * 2.5).toFixed(1)),
      surgeMultiplier: 1,
      deliveryFee: fee,
    };
  }

  // 5.01 km to 15 km: Traffic + Peak-Hour Uber/Rapido Parcel Equivalent
  if (subtotal === 0) {
    return {
      inRange: true,
      isExtendedZone: true,
      distanceKm,
      durationMinutes: durationMinutes ?? 0,
      surgeMultiplier: 1,
      deliveryFee: 0,
    };
  }

  const effectiveMinutes =
    typeof durationMinutes === "number" && Number.isFinite(durationMinutes) && durationMinutes > 0
      ? durationMinutes
      : distanceKm * 2.6;

  // Baseline smooth ride is ~2.3 mins/km; extra congestion minutes add ₹1.50/min
  const expectedFlowMinutes = distanceKm * 2.3;
  const trafficDelayMinutes = Math.max(0, effectiveMinutes - expectedFlowMinutes);
  const trafficSurcharge = trafficDelayMinutes * 1.5;

  const surgeMultiplier = getPeakDemandMultiplier(deliverySlot);
  const rawFare =
    (parcelBaseFare + distanceKm * parcelPerKmRate + trafficSurcharge) *
    surgeMultiplier;
  const roundedFare = Math.max(60, Math.round(rawFare / 5) * 5);

  return {
    inRange: true,
    isExtendedZone: true,
    distanceKm,
    durationMinutes: Number(effectiveMinutes.toFixed(1)),
    surgeMultiplier,
    deliveryFee: roundedFare,
  };
}