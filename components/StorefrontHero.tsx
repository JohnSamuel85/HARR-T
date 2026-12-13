"use client";

import { useRef, useLayoutEffect, memo, type CSSProperties } from "react";
import Link from "next/link";
import {
  motion,
  AnimatePresence,
  useMotionValue,
  useSpring,
  useTransform,
} from "framer-motion";
import { Product, StoreSettings } from "@/lib/types";
import { IOS_SPRING, IOS_PAGE_TRANSITION } from "@/lib/motion";
import { VeggieIllustration } from "./VeggieArt";
import {
  IconCleaverSlice,
  IconRoDrop,
  IconFreshShield,
  IconExpressTimer,
  IconPlus,
  IconChevronRight,
  IconCheck,
  IconScaleNet,
  IconSparkleLeaf,
} from "./PrepitIcons";

export interface DishKitOption {
  name: string;
  subtitle: string;
  keywords: string[];
}

const PRIMARY_AISLES = [
  {
    title: "Daily Veggies",
    note: "Whole morning mandi picks",
    tag: "6 AM Arrival",
    artName: "Tomato",
    categoryMatch: "Daily Veggies",
    stageBg: "bg-[#F1F7F4]",
  },
  {
    title: "Cut & Ready",
    note: "Diced, sliced & peeled fresh",
    tag: "Zero Prep",
    artName: "Lady Finger",
    categoryMatch: "Cut & Ready",
    stageBg: "bg-[#ECFCCB]",
  },
];

const QUICK_AISLE_PILLS = [
  { label: "Combo Kits", artName: "Carrot", categoryMatch: "Combo Kits" },
  { label: "Peeled Aromatics", artName: "Garlic", categoryMatch: "Add-ons" },
  { label: "Curry Cuts", artName: "Onion", categoryMatch: "Cut & Ready" },
  { label: "Gourds", artName: "Ridge Gourd", categoryMatch: "Daily Veggies" },
];

const FALLBACK_STAGE_ITEMS = [
  { id: "fallback-1", name_en: "Onion", image_url: null },
  { id: "fallback-2", name_en: "Tomato", image_url: null },
  { id: "fallback-3", name_en: "Carrot", image_url: null },
];

const AMBIENT_MOTES = [
  { id: "m1", kind: "leaf", left: "7%", size: 15, delay: 0, duration: 9.5, drift: 14, rotate: 35 },
  { id: "m2", kind: "drop", left: "21%", size: 11, delay: 1.8, duration: 8.2, drift: -10, rotate: 0 },
  { id: "m3", kind: "cube", left: "36%", size: 12, delay: 3.1, duration: 10.5, drift: 12, rotate: 45 },
  { id: "m4", kind: "leaf", left: "52%", size: 14, delay: 0.9, duration: 9.0, drift: -16, rotate: -28 },
  { id: "m5", kind: "drop", left: "67%", size: 12, delay: 2.4, duration: 7.8, drift: 11, rotate: 0 },
  { id: "m6", kind: "leaf", left: "81%", size: 16, delay: 4.0, duration: 10.2, drift: -14, rotate: 40 },
  { id: "m7", kind: "cube", left: "92%", size: 11, delay: 1.4, duration: 8.8, drift: -9, rotate: 30 },
] as const;

function syncHeroMotesPhase(
  container: HTMLDivElement | null,
  mountPerfMs: number | null
) {
  if (!container || mountPerfMs === null || typeof performance === "undefined") {
    return;
  }
  const elapsedSec = Math.max(0, (performance.now() - mountPerfMs) / 1000);
  const children = container.children;
  for (let i = 0; i < AMBIENT_MOTES.length; i += 1) {
    const el = children[i] as HTMLElement | undefined;
    const mote = AMBIENT_MOTES[i];
    if (!el) continue;
    if (elapsedSec < mote.delay) {
      el.style.animationDelay = `${(mote.delay - elapsedSec).toFixed(3)}s`;
    } else {
      const cyclePos = (elapsedSec - mote.delay) % mote.duration;
      el.style.animationDelay = `${(-cyclePos).toFixed(3)}s`;
    }
  }
}

function StorefrontHero({
  isActive = true,
  settings,
  productsCount,
  kitProducts,
  dishKits,
  selectedDish,
  onSelectDish,
  kitTotalPrice,
  onAddKit,
  onSelectTile,
}: {
  isActive?: boolean;
  settings: StoreSettings;
  productsCount: number;
  kitProducts: Product[];
  dishKits: DishKitOption[];
  selectedDish: DishKitOption;
  onSelectDish: (dish: DishKitOption) => void;
  kitTotalPrice: number;
  onAddKit: () => void;
  onSelectTile: (categoryMatch: string) => void;
}) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const motesContainerRef = useRef<HTMLDivElement | null>(null);
  const mountPerfRef = useRef<number | null>(null);
  const wasActiveRef = useRef(true);

  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const smoothX = useSpring(mouseX, { stiffness: 200, damping: 24 });
  const smoothY = useSpring(mouseY, { stiffness: 200, damping: 24 });

  const rotateX = useTransform(smoothY, [-0.5, 0.5], [4.5, -4.5]);
  const rotateY = useTransform(smoothX, [-0.5, 0.5], [-5.5, 5.5]);
  const orbShiftX = useTransform(smoothX, [-0.5, 0.5], [-10, 10]);
  const orbShiftY = useTransform(smoothY, [-0.5, 0.5], [-8, 8]);

  useLayoutEffect(() => {
    if (mountPerfRef.current === null && typeof performance !== "undefined") {
      mountPerfRef.current = performance.now();
    }
    if (!isActive) {
      wasActiveRef.current = false;
      mouseX.set(0);
      mouseY.set(0);
      return;
    }
    if (wasActiveRef.current) return;
    wasActiveRef.current = true;
    syncHeroMotesPhase(motesContainerRef.current, mountPerfRef.current);
  }, [isActive, mouseX, mouseY]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const normX = (e.clientX - rect.left) / rect.width - 0.5;
    const normY = (e.clientY - rect.top) / rect.height - 0.5;
    mouseX.set(normX);
    mouseY.set(normY);
  };

  const handlePointerLeave = () => {
    mouseX.set(0);
    mouseY.set(0);
  };

  const stageItems =
    kitProducts.length > 0 ? kitProducts.slice(0, 3) : FALLBACK_STAGE_ITEMS;

  return (
    <section className="relative overflow-x-clip">
      {/* Full-bleed Prepit Botanical Emerald Hero Background (Boxless Editorial Text) */}
      <div className="relative overflow-hidden bg-[#0D4F3C] text-white pt-4 sm:pt-6 pb-8 sm:pb-10 px-4 sm:px-6 rounded-b-[28px] sm:rounded-b-[34px] shadow-[0_18px_40px_-18px_rgba(13,79,60,0.55)]">
        {/* Brand Chopping-Board Dot Texture */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.08]"
          style={{
            backgroundImage: "radial-gradient(#D9F99D 1px, transparent 1px)",
            backgroundSize: "18px 18px",
          }}
        />

        <div className="relative z-10 max-w-7xl mx-auto space-y-6">
          {/* Live Morning Mandi Freshness Strip */}
          <div className="flex items-center justify-between gap-2 bg-[#13664E] border border-[#1E7E62] rounded-full px-4 py-1.5">
            <div className="flex items-center gap-2 min-w-0">
              <span className="relative flex h-2 w-2 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#D9F99D] opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-[#D9F99D]" />
              </span>
              <span className="text-[11px] sm:text-xs font-bold text-[#D9F99D] truncate">
                {settings.freshness_stamp ||
                  "Morning Mandi Arrival: Today, 6:15 AM"}
              </span>
            </div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-white bg-[#093B2C] px-2.5 py-0.5 rounded-full shrink-0 tabular-nums">
              {productsCount} Live Cuts
            </span>
          </div>

          {/* Boxless Editorial Hero Stage (retains exact text positioning on emerald backdrop) */}
          <div style={{ perspective: 1200 }}>
            <motion.div
              ref={stageRef}
              onPointerMove={handlePointerMove}
              onPointerLeave={handlePointerLeave}
              style={{ rotateX, rotateY, transformStyle: "preserve-3d" }}
              className="relative text-white px-1 py-2 sm:p-8 lg:p-10"
            >
              {/* Falling Freshness Botanical Motes (pure GPU compositor animation with continuous phase sync) */}
              <div
                ref={motesContainerRef}
                aria-hidden="true"
                style={{ contain: "layout style paint" }}
                className="pointer-events-none absolute inset-0 overflow-hidden z-0"
              >
                {AMBIENT_MOTES.map((mote) => (
                  <div
                    key={mote.id}
                    style={
                      {
                        left: mote.left,
                        "--mote-dur": `${mote.duration}s`,
                        "--mote-delay": `${mote.delay}s`,
                        "--mote-x1": `${mote.drift}px`,
                        "--mote-x2": `${-mote.drift * 0.5}px`,
                        "--mote-r1": `${mote.rotate}deg`,
                        "--mote-r2": `${-mote.rotate * 0.6}deg`,
                        "--mote-r3": `${mote.rotate}deg`,
                      } as CSSProperties
                    }
                    className="prepit-hero-mote absolute top-0 h-full flex items-start pointer-events-none"
                  >
                    {mote.kind === "leaf" && (
                      <svg width={mote.size} height={mote.size} viewBox="0 0 20 20" fill="none">
                        <path
                          d="M17 3C11 3 5.5 6.8 4 13.5C3.7 14.8 4.8 16 6.1 15.7C12.8 14.2 17 8.8 17 3Z"
                          fill="#D9F99D"
                          fillOpacity="0.65"
                        />
                      </svg>
                    )}
                    {mote.kind === "drop" && (
                      <svg width={mote.size} height={mote.size} viewBox="0 0 16 16" fill="none">
                        <path
                          d="M8 2C8 2 3.5 7 3.5 10.2C3.5 12.7 5.5 14.5 8 14.5C10.5 14.5 12.5 12.7 12.5 10.2C12.5 7 8 2 8 2Z"
                          fill="#A7F3D0"
                          fillOpacity="0.55"
                        />
                      </svg>
                    )}
                    {mote.kind === "cube" && (
                      <svg width={mote.size} height={mote.size} viewBox="0 0 16 16" fill="none">
                        <rect
                          x="3"
                          y="3"
                          width="10"
                          height="10"
                          rx="2.5"
                          stroke="#D9F99D"
                          strokeOpacity="0.5"
                          strokeWidth="1.5"
                        />
                      </svg>
                    )}
                  </div>
                ))}
              </div>

              <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
                {/* Left Editorial Column */}
                <div className="lg:col-span-7 space-y-4">
                  <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#D9F99D]/15 border border-[#D9F99D]/35 text-[#D9F99D] text-[11px] font-bold tracking-wide">
                    <span className="w-2 h-2 rounded-full bg-[#D9F99D] shadow-[0_0_10px_#D9F99D]" />
                    <span>On-Demand Kitchen Prep • 0 Hours Pre-Cut</span>
                  </div>

                  <h1 className="font-display font-extrabold text-3xl sm:text-4xl lg:text-5xl text-white leading-[1.06] tracking-[-0.025em]">
                    You cook. <span className="text-[#D9F99D]">We prep.</span>
                  </h1>

                  <p className="text-xs sm:text-sm text-[#D1FAE5]/90 font-medium leading-relaxed max-w-xl">
                    Whole morning-mandi produce stays unpeeled and uncut until your order hits our kitchen screen — triple-washed in RO water, spin-dried, and weighed after peeling.
                  </p>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <a
                      href="#produce-grid"
                      className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-[#D9F99D] text-[#0D4F3C] text-xs sm:text-sm font-extrabold shadow-lg shadow-[#D9F99D]/15 hover:brightness-105 active:scale-95 transition-all"
                    >
                      <span>Explore Daily Prep</span>
                      <IconChevronRight className="w-4 h-4" />
                    </a>
                    <Link
                      href="/about"
                      className="inline-flex items-center gap-1.5 px-4 py-3 rounded-full bg-white/10 border border-white/20 text-white text-xs sm:text-sm font-bold hover:bg-white/15 active:scale-95 transition-all"
                    >
                      <span>3-Stage RO Hygiene</span>
                    </Link>
                    <Link
                      href="/pricing"
                      className="text-xs font-bold text-[#D9F99D]/90 hover:text-[#D9F99D] underline underline-offset-4 px-1"
                    >
                      Net-Weight Rates →
                    </Link>
                  </div>
                </div>

                {/* Right Boxless Kitchen Telemetry Column */}
                <div className="lg:col-span-5">
                  <div className="p-4 sm:p-5 space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-[#D9F99D] animate-pulse" />
                        <span className="text-[11px] font-extrabold tracking-wider uppercase text-white/90">
                          Kitchen Telemetry
                        </span>
                      </div>
                      <span className="px-2.5 py-0.5 text-[10px] font-bold text-[#D9F99D] tabular-nums">
                        Avg. ~18 min prep
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 tabular-nums">
                      <div className="p-3">
                        <p className="text-[10px] font-semibold text-[#D1FAE5]/75">
                          Net Weight Policy
                        </p>
                        <p className="font-display text-base sm:text-lg font-extrabold text-white mt-0.5">
                          Post-Peeling
                        </p>
                      </div>
                      <div className="p-3">
                        <p className="text-[10px] font-semibold text-[#D1FAE5]/75">
                          Dispatch Window
                        </p>
                        <p className="font-display text-base sm:text-lg font-extrabold text-[#D9F99D] mt-0.5">
                          45 Mins
                        </p>
                      </div>
                    </div>

                    <ul className="space-y-2 text-xs text-[#D1FAE5]">
                      <li className="flex items-center gap-2">
                        <IconCheck className="w-3.5 h-3.5 text-[#D9F99D] shrink-0" />
                        <span>
                          <strong className="text-white">250g usable weight:</strong> peels &amp; stems removed first.
                        </span>
                      </li>
                      <li className="flex items-center gap-2">
                        <IconCheck className="w-3.5 h-3.5 text-[#D9F99D] shrink-0" />
                        <span>
                          <strong className="text-white">Spin-dried crispness:</strong> zero sticky bhindi or soggy greens.
                        </span>
                      </li>
                    </ul>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </div>

      {/* Asymmetric Bento Strip: Prep Style Tiles + 1-Tap Meal Prep Kit Studio */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 mt-6 grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch" id="meal-kits">
        {/* Left: Browse by Prep Style */}
        <div className="lg:col-span-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display font-extrabold text-base sm:text-lg text-[#141C18] tracking-tight">
                Browse by Prep Style
              </h2>
              <p className="text-[11px] font-medium text-[#5C6B63]">
                Whole mandi produce or custom-cut packs
              </p>
            </div>
            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-[#0D4F3C] bg-[#ECFCCB] border border-[#BEF264] px-2.5 py-1 rounded-full">
              <IconExpressTimer className="w-3.5 h-3.5" /> 45 Min
            </span>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-1 gap-3 flex-1">
            {PRIMARY_AISLES.map((tile) => (
              <motion.button
                key={tile.title}
                type="button"
                whileTap={{ scale: 0.97 }}
                transition={IOS_SPRING}
                onClick={() => onSelectTile(tile.categoryMatch)}
                className="group prepit-glass-card prepit-card-3d rounded-[20px] sm:rounded-[24px] p-3 sm:p-4 text-left flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2 sm:gap-3 hover:border-[#0D4F3C]/40"
              >
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-1 text-[9px] font-extrabold uppercase tracking-wider bg-[#ECFCCB] text-[#0D4F3C] border border-[#BEF264] px-2 py-0.5 rounded-full">
                    <IconSparkleLeaf className="w-2.5 h-2.5" />
                    {tile.tag}
                  </span>
                  <p className="font-display font-extrabold text-sm sm:text-base text-[#141C18] mt-1.5 leading-tight group-hover:text-[#0D4F3C] transition-colors">
                    {tile.title}
                  </p>
                  <p className="text-[11px] text-[#5C6B63] mt-0.5 line-clamp-1">
                    {tile.note}
                  </p>
                </div>

                <div
                  className={`w-12 h-12 sm:w-16 sm:h-16 rounded-2xl ${tile.stageBg} border border-[#E6E2D8] flex items-center justify-center shrink-0 self-end sm:self-auto`}
                >
                  <VeggieIllustration
                    name={tile.artName}
                    className="w-10 h-10 sm:w-13 sm:h-13 group-hover:scale-110 transition-transform duration-300"
                  />
                </div>
              </motion.button>
            ))}
          </div>

          {/* Horizontal Quick Aisle Shortcuts */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {QUICK_AISLE_PILLS.map((pill) => (
              <motion.button
                key={pill.label}
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={() => onSelectTile(pill.categoryMatch)}
                className="prepit-glass-pill inline-flex items-center gap-2 hover:bg-white rounded-full pl-2 pr-3 py-1.5 shrink-0 transition-all"
              >
                <VeggieIllustration name={pill.artName} className="w-6 h-6" />
                <span className="text-xs font-extrabold text-[#141C18]">
                  {pill.label}
                </span>
                <IconChevronRight className="w-3 h-3 text-[#5C6B63]" />
              </motion.button>
            ))}
          </div>
        </div>

        {/* Right: 1-Tap Meal Prep Kit Frosted Glass Module */}
        <div className="lg:col-span-7 prepit-glass-card rounded-[28px] p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
            <div className="sm:col-span-7">
              <div className="inline-flex items-center gap-1.5 bg-[#ECFCCB] text-[#0D4F3C] border border-[#BEF264] text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full">
                <IconCleaverSlice className="w-3.5 h-3.5" />
                <span>1-Tap Meal Prep Kits</span>
              </div>

              <h3 className="font-display mt-2.5 text-lg sm:text-2xl font-extrabold text-[#141C18] leading-[1.18] tracking-tight">
                Washed, Peeled &amp; Chopped for Your Kadhai.
              </h3>

              <p className="mt-1.5 text-xs text-[#5C6B63] font-medium leading-relaxed">
                Pick a dish base below to add all pre-cut ingredients in one tap—weighed honestly after peeling.
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-2 text-[10px] font-bold text-[#0D4F3C]">
                <span className="inline-flex items-center gap-1.5 bg-[#F1F7F4] border border-[#D4E7DD] px-2.5 py-1 rounded-full">
                  <IconRoDrop className="w-3.5 h-3.5" /> 3-Stage RO Wash
                </span>
                <span className="inline-flex items-center gap-1.5 bg-[#F1F7F4] border border-[#D4E7DD] px-2.5 py-1 rounded-full">
                  <IconScaleNet className="w-3.5 h-3.5" /> Net Weight After Peeling
                </span>
                <span className="inline-flex items-center gap-1.5 bg-[#F1F7F4] border border-[#D4E7DD] px-2.5 py-1 rounded-full">
                  <IconFreshShield className="w-3.5 h-3.5" /> Zero Preservatives
                </span>
              </div>
            </div>

            {/* Parallax Floating 3D Kit Orb Preview */}
            <motion.div
              style={{ x: orbShiftX, y: orbShiftY }}
              className="sm:col-span-5 flex items-center justify-center py-1"
            >
              <AnimatePresence mode="wait">
                <motion.div
                  key={selectedDish.name}
                  initial={{ opacity: 0, scale: 0.9, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.9, y: -10 }}
                  transition={IOS_SPRING}
                  className="relative w-full max-w-[220px] h-[140px] flex items-center justify-center"
                >
                  <div className="absolute bottom-1 w-44 h-10 rounded-full bg-[#0D4F3C]/10 blur-md" />

                  {stageItems.map((item, index) => {
                    const positions = [
                      "-translate-x-12 -translate-y-2 -rotate-6 z-10 scale-90",
                      "translate-x-0 -translate-y-4 rotate-0 z-20 scale-105",
                      "translate-x-12 -translate-y-1 rotate-6 z-10 scale-90",
                    ];
                    const posClass = positions[index] || positions[1];

                    return (
                      <div
                        key={item.id}
                        className={`absolute w-20 h-20 ${posClass}`}
                      >
                        <div
                          style={
                            {
                              "--bob-from": index === 1 ? "-2px" : "2px",
                              "--bob-to": index === 1 ? "4px" : "-3px",
                              "--bob-dur": `${3.2 + index * 0.4}s`,
                            } as CSSProperties
                          }
                          className="prepit-orb-bob w-full h-full rounded-2xl bg-white border border-white shadow-[0_14px_28px_-8px_rgba(7,42,32,0.24)] flex items-center justify-center overflow-hidden p-1.5"
                        >
                          {item.image_url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={item.image_url}
                              alt={item.name_en}
                              className="w-full h-full object-cover rounded-xl"
                            />
                          ) : (
                            <VeggieIllustration
                              name={item.name_en}
                              className="w-14 h-14"
                            />
                          )}
                        </div>
                      </div>
                    );
                  })}
                </motion.div>
              </AnimatePresence>
            </motion.div>
          </div>

          {/* Interactive Dish Kit Selector */}
          <div className="pt-3.5 border-t border-[#E6E2D8]/80 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#5C6B63]">
                Select Dish Base
              </span>
              <span className="text-[11px] font-bold text-[#0D4F3C] truncate">
                {selectedDish.subtitle}
              </span>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto bg-[#FBF9F5]/80 p-1 rounded-2xl border border-[#E6E2D8]">
              {dishKits.map((dish) => {
                const active = selectedDish.name === dish.name;
                return (
                  <motion.button
                    key={dish.name}
                    type="button"
                    whileTap={{ scale: 0.95 }}
                    onClick={() => onSelectDish(dish)}
                    className={`relative flex-1 py-2 px-3 rounded-xl text-[11px] font-extrabold text-center transition-colors whitespace-nowrap ${
                      active
                        ? "text-[#D9F99D]"
                        : "text-[#5C6B63] hover:text-[#141C18]"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="hero-dish-kit-pill"
                        transition={IOS_SPRING}
                        className="absolute inset-0 bg-[#0D4F3C] rounded-xl shadow-xs"
                      />
                    )}
                    <span className="relative z-10">{dish.name}</span>
                  </motion.button>
                );
              })}
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={selectedDish.name}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={IOS_PAGE_TRANSITION}
                className="flex items-center justify-between gap-3 bg-[#F1F7F4]/90 border border-[#D4E7DD] rounded-2xl px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-[#141C18] truncate">
                    {kitProducts.length > 0
                      ? kitProducts.map((p) => p.name_en).join(" + ")
                      : "Freshly Pre-Cut Combo Pack"}
                  </p>
                  <p className="text-[11px] font-semibold text-[#5C6B63] tabular-nums">
                    {kitProducts.length} pre-cut packs (250g each) •{" "}
                    <span className="text-[#0D4F3C] font-extrabold">
                      ₹{kitTotalPrice}
                    </span>
                  </p>
                </div>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.93 }}
                  disabled={kitProducts.length === 0}
                  onClick={onAddKit}
                  className="shrink-0 inline-flex items-center gap-1 bg-[#0D4F3C] hover:bg-[#072A20] disabled:opacity-50 text-[#D9F99D] font-extrabold text-xs px-4 py-2 rounded-full shadow-md shadow-[#0D4F3C]/20 transition-colors"
                >
                  <IconPlus className="w-3.5 h-3.5" />
                  <span>Add Kit</span>
                </motion.button>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}

export default memo(StorefrontHero);
