"use client";

import {
  useRef,
  useState,
  useEffect,
  useLayoutEffect,
  useMemo,
  useCallback,
  memo,
  type MutableRefObject,
} from "react";
import {
  motion,
  AnimatePresence,
  useMotionValue,
  useSpring,
  useTransform,
  useMotionValueEvent,
  animate,
  type MotionValue,
} from "framer-motion";
import { Product, CartItem } from "@/lib/types";
import { getProducePalette, type ProducePalette } from "@/lib/producePalette";
import { IOS_SPRING, IOS_SHEET_SPRING } from "@/lib/motion";
import { VeggieIllustration } from "./VeggieArt";
import {
  IconClose,
  IconRoDrop,
  IconCleaverSlice,
  IconScaleNet,
  IconSparkleLeaf,
  IconSoundWave,
  IconSoundMuted,
  IconPlus,
  IconMinus,
  IconCutFineChop,
  IconCutCubes,
  IconCutSlices,
  IconCutJulienne,
  IconCutWhole,
  IconCheck,
} from "./PrepitIcons";
import { playWeightTick, playChopSound, playCartSnap } from "@/lib/sound";

const WEIGHT_OPTIONS = [
  { label: "250g", grams: 250, serves: "1–2 meals" },
  { label: "500g", grams: 500, serves: "Family batch" },
  { label: "1kg", grams: 1000, serves: "Prep pack" },
];

const DIRECTION_LOCK_PX = 8;
const SWIPE_COMMIT_MIN_PX = 14;
const SWIPE_VELOCITY_CLAMP = 2400;

type GestureLock = "idle" | "pending" | "horizontal" | "vertical";
type TrackAnimControls = ReturnType<typeof animate>;

function getCutMeta(cut: string): {
  desc: string;
  Icon: typeof IconCutFineChop;
} {
  const c = cut.toLowerCase();
  if (c.includes("fine") || c.includes("mince") || c.includes("chop")) {
    return { desc: "3mm uniform brunoise for tadka", Icon: IconCutFineChop };
  }
  if (c.includes("cube") || c.includes("dice")) {
    return { desc: "10mm even sauté & curry cubes", Icon: IconCutCubes };
  }
  if (c.includes("slice") || c.includes("ring") || c.includes("round")) {
    return { desc: "2mm crisp precision slices", Icon: IconCutSlices };
  }
  if (c.includes("julienne") || c.includes("strip")) {
    return { desc: "Slender stir-fry matchsticks", Icon: IconCutJulienne };
  }
  if (c.includes("whole") || c.includes("peel")) {
    return { desc: "RO-washed, peeled & root-trimmed", Icon: IconCutWhole };
  }
  return { desc: "Hand-prepped on stainless board", Icon: IconCleaverSlice };
}

function getDefaultCutForProduct(product: Product): string {
  return (
    product.cut_styles.find((c) => c !== "Whole") ||
    product.cut_styles[0] ||
    "Whole"
  );
}

function calculateProduceTotalPrice(
  product: Product,
  grams: number,
  cut: string
): number {
  const mult = grams / 250;
  const basePrice = Math.round(Number(product.base_price_250g) * mult);
  const cutFee =
    cut !== "Whole" ? Math.round(Number(product.cutting_charge) * mult) : 0;
  return basePrice + cutFee;
}

function resolveProductSelection(
  item: Product,
  isCurrent: boolean,
  selectedWeights: Record<string, number> | undefined,
  selectedGrams: number,
  selectedCuts: Record<string, string> | undefined,
  selectedCut: string
) {
  const grams =
    selectedWeights?.[item.id] ?? (isCurrent ? selectedGrams : 250);
  const cut =
    selectedCuts?.[item.id] ??
    (isCurrent ? selectedCut : getDefaultCutForProduct(item));
  const totalPrice = calculateProduceTotalPrice(item, grams, cut);
  const cartKey = `${item.id}_${grams}_${cut}`;

  return { grams, cut, totalPrice, cartKey };
}

function applyElasticResistance(overscroll: number, containerWidth: number): number {
  const maxElastic = Math.min(84, Math.max(44, containerWidth * 0.18));
  return maxElastic * (1 - Math.exp(-Math.abs(overscroll) / (maxElastic * 1.8)));
}

const AmbientPaletteLayer = memo(function AmbientPaletteLayer({
  palette,
  index,
  isBase,
  trackX,
  slideWidth,
  isDark,
}: {
  palette: ProducePalette;
  index: number;
  isBase: boolean;
  trackX: MotionValue<number>;
  slideWidth: number;
  isDark: boolean;
}) {
  const opacity = useTransform(trackX, (latestX) => {
    if (isBase) return 1;
    if (slideWidth <= 0) return 0;
    const pos = -latestX / slideWidth;
    const raw = pos - (index - 1);
    return raw <= 0 ? 0 : raw >= 1 ? 1 : raw;
  });

  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0"
      style={{
        opacity: isBase ? 1 : opacity,
        background: isDark
          ? palette.ambientCanvasDark
          : palette.ambientCanvasLight,
      }}
    />
  );
});

const ProductSlide = memo(function ProductSlide({
  product,
  palette,
  selectedGrams,
  selectedCut,
  isDark,
  isActive,
  isDraggingHorizontalRef,
  muted,
  onSelectWeight,
  onSelectCut,
}: {
  product: Product;
  palette: ProducePalette;
  selectedGrams: number;
  selectedCut: string;
  isDark: boolean;
  isActive: boolean;
  isDraggingHorizontalRef: MutableRefObject<boolean>;
  muted: boolean;
  onSelectWeight: (productId: string, grams: number) => void;
  onSelectCut: (product: Product, cut: string) => void;
}) {
  const stageRef = useRef<HTMLDivElement | null>(null);

  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const smoothX = useSpring(mouseX, { stiffness: 200, damping: 24 });
  const smoothY = useSpring(mouseY, { stiffness: 200, damping: 24 });

  const rotateX = useTransform(smoothY, [-0.5, 0.5], [8, -8]);
  const rotateY = useTransform(smoothX, [-0.5, 0.5], [-10, 10]);
  const bloomX = useTransform(smoothX, [-0.5, 0.5], [-14, 14]);
  const bloomY = useTransform(smoothY, [-0.5, 0.5], [-10, 10]);

  useEffect(() => {
    if (!isActive) {
      mouseX.set(0);
      mouseY.set(0);
    }
  }, [isActive, mouseX, mouseY]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (
      !stageRef.current ||
      !isActive ||
      isDraggingHorizontalRef.current ||
      e.pointerType !== "mouse" ||
      e.buttons !== 0
    ) {
      if (mouseX.get() !== 0 || mouseY.get() !== 0) {
        mouseX.set(0);
        mouseY.set(0);
      }
      return;
    }
    const rect = stageRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    mouseX.set((e.clientX - rect.left) / rect.width - 0.5);
    mouseY.set((e.clientY - rect.top) / rect.height - 0.5);
  };

  const handlePointerLeave = () => {
    mouseX.set(0);
    mouseY.set(0);
  };

  const mult = selectedGrams / 250;
  const totalPrice = calculateProduceTotalPrice(
    product,
    selectedGrams,
    selectedCut
  );

  return (
    <div className="px-4 pt-4 pb-6 sm:px-7 sm:pt-7 sm:pb-8 lg:px-9 lg:pt-9 lg:pb-8">
      {/* Top Minimal Studio Bar (right padding reserves exact slot for stationary Mute & Close controls) */}
      <div className="min-h-[40px] flex items-center justify-between gap-3 mb-5 pr-[96px]">
        <div
          className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-bold border max-w-full min-w-0"
          style={{
            backgroundColor: isDark ? "rgba(255,255,255,0.08)" : palette.tint,
            borderColor: isDark
              ? "rgba(255,255,255,0.14)"
              : `${palette.primary}30`,
            color: isDark ? "#FFFFFF" : palette.secondary,
          }}
        >
          <IconSparkleLeaf className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{palette.originTag}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-9 items-center">
        {/* Left Column: 3D Chromatic Stage & Dominant Produce Visual */}
        <div className="lg:col-span-5" style={{ perspective: 1100 }}>
          <motion.div
            ref={stageRef}
            onPointerMove={handlePointerMove}
            onPointerLeave={handlePointerLeave}
            style={{
              rotateX,
              rotateY,
              transformStyle: "preserve-3d",
              background: isDark ? palette.stageBgDark : palette.stageBgLight,
              border: isDark
                ? "1px solid rgba(255,255,255,0.14)"
                : "1px solid rgba(255,255,255,0.85)",
              boxShadow: `0 20px 44px -18px ${palette.shadowColor}, inset 0 1px 0 rgba(255,255,255,${isDark ? 0.14 : 0.9})`,
            }}
            className="relative rounded-[24px] p-5 sm:p-8 flex flex-col items-center justify-center min-h-[240px] sm:min-h-[390px] overflow-hidden touch-pan-y"
          >
            {/* Interactive Parallax Light Bloom */}
            <motion.div
              aria-hidden="true"
              style={{
                x: bloomX,
                y: bloomY,
                background: palette.bloomGradient,
              }}
              className="pointer-events-none absolute inset-4 rounded-full blur-xl"
            />

            {/* Top Floating Glass Chips */}
            <div className="absolute top-3.5 left-3.5 right-3.5 z-20 flex items-center justify-between gap-2">
              <span
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold backdrop-blur-md border"
                style={{
                  backgroundColor: isDark
                    ? "rgba(12, 18, 16, 0.72)"
                    : "rgba(255, 255, 255, 0.88)",
                  borderColor: isDark
                    ? "rgba(255,255,255,0.14)"
                    : "rgba(255,255,255,0.95)",
                  color: isDark ? "#F2F6F3" : "#141C18",
                }}
              >
                <IconRoDrop className="w-3.5 h-3.5 text-sky-500" />
                <span>3-Stage RO Washed</span>
              </span>

              <span
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider backdrop-blur-md border"
                style={{
                  backgroundColor: isDark
                    ? "rgba(12, 18, 16, 0.72)"
                    : "rgba(255, 255, 255, 0.82)",
                  borderColor: isDark
                    ? "rgba(255,255,255,0.14)"
                    : "rgba(255,255,255,0.95)",
                  color: isDark ? "#D9F99D" : palette.primary,
                }}
              >
                {product.category}
              </span>
            </div>

            {/* Dominant 3D Produce Visual */}
            <motion.div
              style={{ transform: "translateZ(28px)" }}
              animate={{ y: [-3, 3, -3] }}
              transition={{
                duration: 4.2,
                repeat: Infinity,
                ease: "easeInOut",
              }}
              className="relative z-10 w-44 h-44 sm:w-64 sm:h-64 flex items-center justify-center my-4"
            >
              {product.image_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={product.image_url}
                  alt={product.name_en}
                  draggable={false}
                  decoding="async"
                  loading="eager"
                  onDragStart={(e) => e.preventDefault()}
                  className="w-full h-full object-cover rounded-3xl shadow-2xl select-none"
                  style={{
                    boxShadow: `0 24px 40px -12px ${palette.shadowColor}`,
                  }}
                />
              ) : (
                <VeggieIllustration
                  name={product.name_en}
                  className="w-full h-full drop-shadow-[0_22px_30px_rgba(20,28,24,0.22)]"
                />
              )}
            </motion.div>

            {/* Studio Ground Reflection */}
            <div
              className="w-36 h-3.5 rounded-full blur-md -mt-1"
              style={{ backgroundColor: palette.shadowColor }}
            />
          </motion.div>
        </div>

        {/* Right Column: Editorial Typography, Tactile Weight & Cut Cards */}
        <div className="lg:col-span-7 flex flex-col gap-5">
          {/* Product Title & Price */}
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2
                className="font-display font-extrabold text-2xl sm:text-4xl tracking-tight leading-[1.1]"
                style={{ color: isDark ? "#F2F6F3" : "#141C18" }}
              >
                {product.name_en}
              </h2>
              <p
                className="text-sm sm:text-base font-semibold mt-1"
                style={{ color: isDark ? "#A9BBB1" : "#5C6B63" }}
              >
                {product.name_local}
              </p>
            </div>

            <div className="text-right tabular-nums">
              <motion.span
                key={totalPrice}
                initial={{ scale: 0.92, opacity: 0.7 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={IOS_SPRING}
                className="inline-block font-display font-extrabold text-2xl sm:text-3xl tracking-tight"
                style={{ color: isDark ? "#D9F99D" : palette.primary }}
              >
                ₹{totalPrice}
              </motion.span>
              <p
                className="text-[11px] font-semibold"
                style={{ color: isDark ? "#9EB3A7" : "#5C6B63" }}
              >
                for {selectedGrams >= 1000 ? "1 kg" : `${selectedGrams}g`} net weight
              </p>
            </div>
          </div>

          {/* Pack Weight Capsules */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span
                className="text-xs font-extrabold uppercase tracking-wider"
                style={{ color: isDark ? "#D1DFD7" : "#141C18" }}
              >
                Pack Weight
              </span>
              <span
                className="text-[11px] font-semibold"
                style={{ color: isDark ? "#9EB3A7" : "#5C6B63" }}
              >
                Net weighed after peeling
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              {WEIGHT_OPTIONS.map((w) => {
                const active = selectedGrams === w.grams;
                return (
                  <motion.button
                    key={w.grams}
                    type="button"
                    whileTap={{ scale: 0.95 }}
                    onClick={() => {
                      playWeightTick(
                        muted,
                        w.grams === 250 ? 0.95 : w.grams === 500 ? 1.05 : 1.15
                      );
                      onSelectWeight(product.id, w.grams);
                    }}
                    className="relative rounded-2xl py-2.5 px-3 text-center transition-all border"
                    style={{
                      background: active
                        ? isDark
                          ? "rgba(217, 249, 157, 0.14)"
                          : `${palette.primary}14`
                        : isDark
                        ? "rgba(255,255,255,0.05)"
                        : "rgba(255,255,255,0.62)",
                      borderColor: active
                        ? isDark
                          ? "#D9F99D"
                          : palette.borderAccent
                        : isDark
                        ? "rgba(255,255,255,0.12)"
                        : `${palette.primary}22`,
                      boxShadow: active
                        ? `0 8px 20px -8px ${palette.shadowColor}`
                        : "none",
                    }}
                  >
                    <span
                      className="block font-display font-extrabold text-sm tabular-nums"
                      style={{
                        color: active
                          ? isDark
                            ? "#D9F99D"
                            : palette.primary
                          : isDark
                          ? "#F2F6F3"
                          : "#141C18",
                      }}
                    >
                      {w.label}
                    </span>
                    <span
                      className="block text-[10px] font-semibold mt-0.5"
                      style={{ color: isDark ? "#9EB3A7" : "#5C6B63" }}
                    >
                      {w.serves}
                    </span>
                  </motion.button>
                );
              })}
            </div>
          </div>

          {/* Tactile Precision Cut Style Cards */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span
                className="text-xs font-extrabold uppercase tracking-wider"
                style={{ color: isDark ? "#D1DFD7" : "#141C18" }}
              >
                Precision Cut Style
              </span>
              <span
                className="text-[11px] font-semibold"
                style={{ color: isDark ? "#9EB3A7" : "#5C6B63" }}
              >
                Chopped fresh on order
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {product.cut_styles.map((style) => {
                const active = selectedCut === style;
                const fee =
                  style !== "Whole"
                    ? Math.round(Number(product.cutting_charge) * mult)
                    : 0;
                const { desc, Icon: CutIcon } = getCutMeta(style);

                return (
                  <motion.button
                    key={style}
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    onClick={() => {
                      playChopSound(muted);
                      onSelectCut(product, style);
                    }}
                    className="rounded-2xl p-3 text-left flex items-start justify-between gap-2.5 border transition-all"
                    style={{
                      background: active
                        ? isDark
                          ? "rgba(217, 249, 157, 0.12)"
                          : `${palette.primary}14`
                        : isDark
                        ? "rgba(255,255,255,0.05)"
                        : "rgba(255,255,255,0.62)",
                      borderColor: active
                        ? isDark
                          ? "#D9F99D"
                          : palette.borderAccent
                        : isDark
                        ? "rgba(255,255,255,0.12)"
                        : `${palette.primary}20`,
                      boxShadow: active
                        ? `0 8px 20px -8px ${palette.shadowColor}`
                        : "none",
                    }}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span
                        className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5"
                        style={{
                          backgroundColor: active
                            ? isDark
                              ? "#D9F99D"
                              : palette.primary
                            : isDark
                            ? "rgba(255,255,255,0.08)"
                            : palette.tint,
                          color: active
                            ? isDark
                              ? "#072A20"
                              : palette.onPrimary
                            : isDark
                            ? "#D9F99D"
                            : palette.primary,
                        }}
                      >
                        <CutIcon className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <span
                          className="block font-extrabold text-sm leading-tight truncate"
                          style={{ color: isDark ? "#F2F6F3" : "#141C18" }}
                        >
                          {style}
                        </span>
                        <span
                          className="block text-[11px] font-medium mt-0.5 line-clamp-1"
                          style={{ color: isDark ? "#9EB3A7" : "#5C6B63" }}
                        >
                          {desc}
                        </span>
                      </div>
                    </div>

                    <span
                      className="shrink-0 text-[11px] font-extrabold px-2 py-0.5 rounded-full tabular-nums"
                      style={{
                        backgroundColor: active
                          ? isDark
                            ? "#D9F99D"
                            : palette.primary
                          : isDark
                          ? "rgba(255,255,255,0.08)"
                          : "rgba(255,255,255,0.9)",
                        color: active
                          ? isDark
                            ? "#072A20"
                            : palette.onPrimary
                          : isDark
                          ? "#D1DFD7"
                          : "#5C6B63",
                      }}
                    >
                      {fee > 0 ? `+₹${fee}` : "Free"}
                    </span>
                  </motion.button>
                );
              })}
            </div>
          </div>

          {/* Kitchen Guarantee Micro-Pills */}
          <div className="flex flex-wrap items-center gap-2">
            {[
              { Icon: IconRoDrop, label: "3-Stage RO Wash" },
              { Icon: IconCleaverSlice, label: "Cut On Order" },
              { Icon: IconScaleNet, label: "Net Weighed After Peeling" },
            ].map((badge) => (
              <span
                key={badge.label}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold border"
                style={{
                  backgroundColor: isDark
                    ? "rgba(255,255,255,0.06)"
                    : "rgba(255,255,255,0.7)",
                  borderColor: isDark
                    ? "rgba(255,255,255,0.12)"
                    : `${palette.primary}20`,
                  color: isDark ? "#D1DFD7" : "#2D3B34",
                }}
              >
                <badge.Icon className="w-3.5 h-3.5" />
                <span>{badge.label}</span>
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
});

function ProductDetailStudioOverlay({
  product,
  products,
  onSelectProduct,
  onClose,
  selectedWeights,
  selectedGrams,
  onSelectWeight,
  selectedCuts,
  selectedCut,
  onSelectCut,
  cart,
  onAddToCart,
  onUpdateQty,
  muted,
  onToggleMuted,
}: {
  product: Product;
  products?: Product[];
  onSelectProduct?: (product: Product) => void;
  onClose: () => void;
  selectedWeights?: Record<string, number>;
  selectedGrams: number;
  onSelectWeight: (productId: string, grams: number) => void;
  selectedCuts?: Record<string, string>;
  selectedCut: string;
  onSelectCut: (product: Product, cut: string) => void;
  cart: CartItem[];
  onAddToCart: (product: Product) => void;
  onUpdateQty: (key: string, delta: number) => void;
  muted: boolean;
  onToggleMuted: () => void;
}) {
  const [isDark, setIsDark] = useState(() => {
    if (typeof document === "undefined") return false;
    return (
      document.documentElement.getAttribute("data-customer-theme") === "dark"
    );
  });

  const scrollBackdropRef = useRef<HTMLDivElement | null>(null);
  const scrollContentRef = useRef<HTMLDivElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const activeSlideRef = useRef<HTMLDivElement | null>(null);

  const productList = useMemo(() => {
    if (products && products.length > 0 && products.some((p) => p.id === product.id)) {
      return products;
    }
    return [product];
  }, [product, products]);

  const currentIndex = useMemo(() => {
    const idx = productList.findIndex((p) => p.id === product.id);
    return idx >= 0 ? idx : 0;
  }, [productList, product.id]);

  const productListRef = useRef(productList);
  useLayoutEffect(() => {
    productListRef.current = productList;
  }, [productList]);

  const [slideWidth, setSlideWidth] = useState(0);
  const slideWidthRef = useRef(0);
  const [visibleRange, setVisibleRange] = useState<{ floor: number; ceil: number }>({
    floor: currentIndex,
    ceil: currentIndex,
  });
  const [dragPreviewIndex, setDragPreviewIndex] = useState<number | null>(null);
  const isDraggingHorizontalRef = useRef(false);

  const trackX = useMotionValue(0);
  const activeAnimRef = useRef<TrackAnimControls | null>(null);
  const targetIndexRef = useRef(currentIndex);
  const pendingSwipeTargetIdRef = useRef<string | null>(null);
  const prevViewportHeightRef = useRef(0);
  const heightCleanupTimerRef = useRef<number | null>(null);
  const suppressClickUntilRef = useRef(0);
  const preloadedUrlsRef = useRef<Set<string>>(new Set());

  const swipeRef = useRef<{
    active: boolean;
    pointerId: number;
    pointerType: string;
    startX: number;
    startY: number;
    startTrackX: number;
    baseIndex: number;
    lock: GestureLock;
    samples: { x: number; t: number }[];
  }>({
    active: false,
    pointerId: -1,
    pointerType: "",
    startX: 0,
    startY: 0,
    startTrackX: 0,
    baseIndex: 0,
    lock: "idle",
    samples: [],
  });

  const windowListenersCleanupRef = useRef<(() => void) | null>(null);

  const detachWindowListeners = useCallback(() => {
    windowListenersCleanupRef.current?.();
    windowListenersCleanupRef.current = null;
  }, []);

  // Theme observer
  useEffect(() => {
    if (typeof document === "undefined") return;
    const checkDark = () =>
      setIsDark(
        document.documentElement.getAttribute("data-customer-theme") === "dark"
      );
    checkDark();
    const obs = new MutationObserver(checkDark);
    obs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-customer-theme"],
    });
    return () => obs.disconnect();
  }, []);

  // Lock body scroll while open
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  // Preload adjacent product images (+/- 2 positions)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const offsets = [-2, -1, 1, 2];
    for (const offset of offsets) {
      const idx = currentIndex + offset;
      if (idx < 0 || idx >= productList.length) continue;
      const url = productList[idx]?.image_url;
      if (!url || preloadedUrlsRef.current.has(url)) continue;
      preloadedUrlsRef.current.add(url);
      const img = new window.Image();
      img.decoding = "async";
      img.src = url;
    }
  }, [currentIndex, productList]);

  // Measure carousel viewport width and keep track aligned across resizes
  useLayoutEffect(() => {
    const viewportEl = viewportRef.current;
    if (!viewportEl) return;

    const syncWidth = () => {
      const nextWidth = viewportEl.clientWidth;
      if (nextWidth <= 0 || nextWidth === slideWidthRef.current) return;
      slideWidthRef.current = nextWidth;
      setSlideWidth(nextWidth);
      if (!swipeRef.current.active) {
        activeAnimRef.current?.stop();
        activeAnimRef.current = null;
        trackX.jump(-targetIndexRef.current * nextWidth);
      }
    };

    syncWidth();

    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(syncWidth);
    observer.observe(viewportEl);
    return () => observer.disconnect();
  }, [trackX]);

  // Track visible slide window during animations & drags
  useMotionValueEvent(trackX, "change", (latestX) => {
    const w = slideWidthRef.current;
    if (w <= 0) return;
    const maxIdx = Math.max(0, productListRef.current.length - 1);
    const pos = -latestX / w;
    const nextFloor = Math.max(0, Math.min(maxIdx, Math.floor(pos)));
    const nextCeil = Math.max(0, Math.min(maxIdx, Math.ceil(pos)));
    setVisibleRange((prev) =>
      prev.floor === nextFloor && prev.ceil === nextCeil
        ? prev
        : { floor: nextFloor, ceil: nextCeil }
    );
    if (isDraggingHorizontalRef.current) {
      const nearest = Math.max(0, Math.min(maxIdx, Math.round(pos)));
      setDragPreviewIndex((prev) => (prev === nearest ? prev : nearest));
    }
  });

  // Sync track position and smooth height adjustment when active product changes
  useLayoutEffect(() => {
    const viewportEl = viewportRef.current;
    const w = slideWidthRef.current;

    if (pendingSwipeTargetIdRef.current === product.id) {
      pendingSwipeTargetIdRef.current = null;
      targetIndexRef.current = currentIndex;
    } else {
      targetIndexRef.current = currentIndex;
      activeAnimRef.current?.stop();
      activeAnimRef.current = null;
      if (w > 0) {
        trackX.jump(-currentIndex * w);
      }
      setVisibleRange((prev) =>
        prev.floor === currentIndex && prev.ceil === currentIndex
          ? prev
          : { floor: currentIndex, ceil: currentIndex }
      );
    }
    if (!isDraggingHorizontalRef.current) {
      setDragPreviewIndex((prev) => (prev === null ? prev : null));
    }

    const fromHeight = prevViewportHeightRef.current;
    prevViewportHeightRef.current = 0;

    if (!viewportEl || fromHeight <= 0 || !activeSlideRef.current) {
      return;
    }

    if (heightCleanupTimerRef.current !== null) {
      window.clearTimeout(heightCleanupTimerRef.current);
      heightCleanupTimerRef.current = null;
    }

    viewportEl.style.transition = "";
    viewportEl.style.height = "";
    const toHeight = activeSlideRef.current.offsetHeight;

    if (toHeight > 0 && Math.abs(fromHeight - toHeight) > 2) {
      viewportEl.style.height = `${fromHeight}px`;
      void viewportEl.offsetHeight;
      viewportEl.style.transition =
        "height 260ms cubic-bezier(0.22, 1, 0.36, 1)";
      viewportEl.style.height = `${toHeight}px`;
      heightCleanupTimerRef.current = window.setTimeout(() => {
        viewportEl.style.height = "";
        viewportEl.style.transition = "";
        heightCleanupTimerRef.current = null;
      }, 280);
    }
  }, [product.id, currentIndex, trackX]);

  // Smoothly reset vertical scroll inside the card if scrolled down before swiping to next item
  const resetModalVerticalScrollIfNeeded = useCallback(() => {
    const scroller = scrollContentRef.current;
    if (scroller && scroller.scrollTop > 20) {
      scroller.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, []);

  const commitSlideChange = useCallback(
    (nextIndex: number, velocityX: number) => {
      const list = productListRef.current;
      const clampedIndex = Math.max(0, Math.min(list.length - 1, nextIndex));
      const w = slideWidthRef.current;
      const targetProduct = list[clampedIndex];
      if (!targetProduct) return;

      if (targetProduct.id !== product.id && onSelectProduct) {
        if (viewportRef.current) {
          prevViewportHeightRef.current = viewportRef.current.offsetHeight;
        }
        pendingSwipeTargetIdRef.current = targetProduct.id;
        targetIndexRef.current = clampedIndex;
        onSelectProduct(targetProduct);
        resetModalVerticalScrollIfNeeded();
      } else {
        targetIndexRef.current = clampedIndex;
      }

      if (w > 0) {
        activeAnimRef.current?.stop();
        const targetX = -clampedIndex * w;
        const ctrl = animate(trackX, targetX, {
          type: "spring",
          stiffness: 380,
          damping: 34,
          mass: 0.85,
          velocity: velocityX,
          onComplete: () => {
            if (activeAnimRef.current === ctrl) {
              activeAnimRef.current = null;
            }
          },
        });
        activeAnimRef.current = ctrl;
      }
    },
    [onSelectProduct, product.id, resetModalVerticalScrollIfNeeded, trackX]
  );

  // Keyboard navigation (Escape, ArrowLeft, ArrowRight)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === "ArrowRight") {
        const nextIdx = targetIndexRef.current + 1;
        if (nextIdx < productListRef.current.length) {
          e.preventDefault();
          commitSlideChange(nextIdx, 0);
        }
      } else if (e.key === "ArrowLeft") {
        const prevIdx = targetIndexRef.current - 1;
        if (prevIdx >= 0) {
          e.preventDefault();
          commitSlideChange(prevIdx, 0);
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, commitSlideChange]);

  // Non-passive touchmove lock to cleanly prevent vertical scroll once horizontal swipe engages
  useEffect(() => {
    const viewportEl = viewportRef.current;
    if (!viewportEl) return;

    let touchId: number | null = null;
    let startX = 0;
    let startY = 0;
    let touchLock: GestureLock = "idle";

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) {
        touchId = null;
        touchLock = "idle";
        return;
      }
      const target = e.target as HTMLElement | null;
      if (target?.closest?.('[data-no-swipe="true"]')) {
        touchId = null;
        touchLock = "idle";
        return;
      }
      const t = e.touches[0];
      touchId = t.identifier;
      startX = t.clientX;
      startY = t.clientY;
      touchLock = "pending";
    };

    const onTouchMove = (e: TouchEvent) => {
      if (touchId === null || e.touches.length !== 1) return;
      let t: Touch | null = null;
      for (let i = 0; i < e.touches.length; i += 1) {
        if (e.touches[i].identifier === touchId) {
          t = e.touches[i];
          break;
        }
      }
      if (!t) return;

      if (touchLock === "vertical") return;
      if (touchLock === "horizontal") {
        if (e.cancelable) e.preventDefault();
        e.stopPropagation();
        return;
      }

      const absX = Math.abs(t.clientX - startX);
      const absY = Math.abs(t.clientY - startY);

      if (absX < DIRECTION_LOCK_PX && absY < DIRECTION_LOCK_PX) return;

      if (absY > absX * 0.9) {
        touchLock = "vertical";
      } else if (absX > absY * 1.15 || Math.hypot(absX, absY) > 16) {
        if (absX > absY) {
          touchLock = "horizontal";
          if (e.cancelable) e.preventDefault();
          e.stopPropagation();
        } else {
          touchLock = "vertical";
        }
      }
    };

    const onTouchEndOrCancel = () => {
      touchId = null;
      touchLock = "idle";
    };

    viewportEl.addEventListener("touchstart", onTouchStart, { passive: true });
    viewportEl.addEventListener("touchmove", onTouchMove, { passive: false });
    viewportEl.addEventListener("touchend", onTouchEndOrCancel, {
      passive: true,
    });
    viewportEl.addEventListener("touchcancel", onTouchEndOrCancel, {
      passive: true,
    });

    return () => {
      viewportEl.removeEventListener("touchstart", onTouchStart);
      viewportEl.removeEventListener("touchmove", onTouchMove);
      viewportEl.removeEventListener("touchend", onTouchEndOrCancel);
      viewportEl.removeEventListener("touchcancel", onTouchEndOrCancel);
    };
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      activeAnimRef.current?.stop();
      activeAnimRef.current = null;
      detachWindowListeners();
      if (heightCleanupTimerRef.current !== null) {
        window.clearTimeout(heightCleanupTimerRef.current);
      }
    };
  }, [detachWindowListeners]);

  const finishSwipeGesture = useCallback(
    (endClientX: number, cancelled: boolean) => {
      const s = swipeRef.current;
      if (!s.active) return;

      const wasHorizontal = s.lock === "horizontal";
      const dx = endClientX - s.startX;
      const baseIndex = s.baseIndex;
      const samples = s.samples;

      s.active = false;
      s.lock = "idle";
      detachWindowListeners();
      isDraggingHorizontalRef.current = false;
      setDragPreviewIndex(null);
      viewportRef.current?.classList.remove("select-none");

      const w = slideWidthRef.current;
      const count = productListRef.current.length;

      if (!wasHorizontal) {
        if (w > 0 && Math.abs(trackX.get() - -baseIndex * w) > 0.5) {
          activeAnimRef.current?.stop();
          const ctrl = animate(trackX, -baseIndex * w, {
            type: "spring",
            stiffness: 420,
            damping: 32,
            mass: 0.85,
          });
          activeAnimRef.current = ctrl;
        }
        return;
      }

      suppressClickUntilRef.current = performance.now() + 340;

      if (w <= 0) return;

      const now = performance.now();
      const recent = samples.filter((pt) => now - pt.t <= 110);
      let velocityX = 0;
      if (!cancelled && recent.length >= 2) {
        const first = recent[0];
        const last = recent[recent.length - 1];
        const dt = last.t - first.t;
        if (dt >= 12) {
          velocityX = Math.max(
            -SWIPE_VELOCITY_CLAMP,
            Math.min(SWIPE_VELOCITY_CLAMP, ((last.x - first.x) / dt) * 1000)
          );
        }
      }

      const threshold = Math.min(100, Math.max(52, w * 0.22));
      const projectedDx = dx + velocityX * 0.14;
      let targetIndex = baseIndex;

      if (
        baseIndex < count - 1 &&
        dx < -SWIPE_COMMIT_MIN_PX &&
        (projectedDx < -threshold || dx < -threshold) &&
        velocityX <= 180
      ) {
        targetIndex = baseIndex + 1;
      } else if (
        baseIndex > 0 &&
        dx > SWIPE_COMMIT_MIN_PX &&
        (projectedDx > threshold || dx > threshold) &&
        velocityX >= -180
      ) {
        targetIndex = baseIndex - 1;
      }

      if (targetIndex !== baseIndex) {
        commitSlideChange(targetIndex, velocityX);
      } else {
        const isAtBoundary =
          (baseIndex === 0 && dx > 0) || (baseIndex === count - 1 && dx < 0);
        const snapVelocity = isAtBoundary ? velocityX * 0.25 : velocityX;
        activeAnimRef.current?.stop();
        const ctrl = animate(trackX, -baseIndex * w, {
          type: "spring",
          stiffness: 420,
          damping: 32,
          mass: 0.85,
          velocity: snapVelocity,
          onComplete: () => {
            if (activeAnimRef.current === ctrl) {
              activeAnimRef.current = null;
            }
          },
        });
        activeAnimRef.current = ctrl;
      }
    },
    [commitSlideChange, detachWindowListeners, trackX]
  );

  const handleSwipePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if ((e.target as HTMLElement | null)?.closest?.('[data-no-swipe="true"]')) {
      return;
    }

    // Any fresh tap/pointerdown immediately clears residual synthetic-click guard
    suppressClickUntilRef.current = 0;

    if (slideWidthRef.current <= 0 || swipeRef.current.active) return;

    activeAnimRef.current?.stop();
    activeAnimRef.current = null;

    const now = performance.now();
    swipeRef.current = {
      active: true,
      pointerId: e.pointerId,
      pointerType: e.pointerType,
      startX: e.clientX,
      startY: e.clientY,
      startTrackX: trackX.get(),
      baseIndex: targetIndexRef.current,
      lock: "pending",
      samples: [{ x: e.clientX, t: now }],
    };

    const onWindowPointerMove = (ev: PointerEvent) => {
      const s = swipeRef.current;
      if (!s.active || ev.pointerId !== s.pointerId) return;

      const dx = ev.clientX - s.startX;
      const dy = ev.clientY - s.startY;
      const w = slideWidthRef.current;
      if (w <= 0) return;

      if (s.lock === "vertical") return;

      if (s.lock === "pending") {
        const absX = Math.abs(dx);
        const absY = Math.abs(dy);
        if (absX < DIRECTION_LOCK_PX && absY < DIRECTION_LOCK_PX) return;

        if (absY > absX * 0.9) {
          s.lock = "vertical";
          s.active = false;
          detachWindowListeners();
          if (Math.abs(s.startTrackX - -s.baseIndex * w) > 0.5) {
            activeAnimRef.current?.stop();
            const ctrl = animate(trackX, -s.baseIndex * w, {
              type: "spring",
              stiffness: 420,
              damping: 32,
              mass: 0.85,
            });
            activeAnimRef.current = ctrl;
          }
          return;
        }

        const resolvedHorizontal =
          absX > absY * 1.15 ||
          (Math.hypot(absX, absY) > 16 && absX > absY);
        if (!resolvedHorizontal) {
          if (Math.hypot(absX, absY) > 16) {
            s.lock = "vertical";
            s.active = false;
            detachWindowListeners();
          }
          return;
        }

        s.lock = "horizontal";
        isDraggingHorizontalRef.current = true;
        viewportRef.current?.classList.add("select-none");
        if (s.pointerType === "mouse") {
          window.getSelection()?.removeAllRanges();
        }
      }

      if (s.lock === "horizontal") {
        const sampleNow = performance.now();
        s.samples.push({ x: ev.clientX, t: sampleNow });
        if (s.samples.length > 6) {
          s.samples.shift();
        }

        const count = productListRef.current.length;
        const minTrackX = -(count - 1) * w;
        const maxTrackX = 0;
        const rawTrackX = s.startTrackX + dx;

        if (rawTrackX > maxTrackX) {
          const over = rawTrackX - maxTrackX;
          trackX.set(maxTrackX + applyElasticResistance(over, w));
        } else if (rawTrackX < minTrackX) {
          const over = minTrackX - rawTrackX;
          trackX.set(minTrackX - applyElasticResistance(over, w));
        } else {
          trackX.set(rawTrackX);
        }
      }
    };

    const onWindowPointerUp = (ev: PointerEvent) => {
      if (ev.pointerId !== swipeRef.current.pointerId) return;
      finishSwipeGesture(ev.clientX, false);
    };

    const onWindowPointerCancel = (ev: PointerEvent) => {
      if (ev.pointerId !== swipeRef.current.pointerId) return;
      finishSwipeGesture(ev.clientX, true);
    };

    const onWindowBlur = () => {
      if (!swipeRef.current.active) return;
      const lastSample =
        swipeRef.current.samples[swipeRef.current.samples.length - 1];
      finishSwipeGesture(
        lastSample ? lastSample.x : swipeRef.current.startX,
        true
      );
    };

    window.addEventListener("pointermove", onWindowPointerMove);
    window.addEventListener("pointerup", onWindowPointerUp);
    window.addEventListener("pointercancel", onWindowPointerCancel);
    window.addEventListener("blur", onWindowBlur);

    windowListenersCleanupRef.current = () => {
      window.removeEventListener("pointermove", onWindowPointerMove);
      window.removeEventListener("pointerup", onWindowPointerUp);
      window.removeEventListener("pointercancel", onWindowPointerCancel);
      window.removeEventListener("blur", onWindowBlur);
    };
  };

  const handleSwipeClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (performance.now() < suppressClickUntilRef.current) {
      e.preventDefault();
      e.stopPropagation();
      suppressClickUntilRef.current = 0;
    }
  };

  const activePalette = getProducePalette(product);

  const renderedIndices = useMemo(() => {
    if (slideWidth <= 0) return [currentIndex];
    const minIdx = Math.max(
      0,
      Math.min(currentIndex, visibleRange.floor) - 1
    );
    const maxIdx = Math.min(
      productList.length - 1,
      Math.max(currentIndex, visibleRange.ceil) + 1
    );
    const indices: number[] = [];
    for (let i = minIdx; i <= maxIdx; i += 1) {
      indices.push(i);
    }
    return indices;
  }, [slideWidth, currentIndex, visibleRange.floor, visibleRange.ceil, productList.length]);

  const cartByKey = useMemo(() => {
    const map = new Map<string, CartItem>();
    for (const item of cart) {
      map.set(item.key, item);
    }
    return map;
  }, [cart]);

  const displayIndex = dragPreviewIndex ?? currentIndex;
  const displayProduct = productList[displayIndex] ?? product;
  const displayPalette = getProducePalette(displayProduct);
  const displayIsCurrent = displayProduct.id === product.id;
  const { totalPrice: displayTotalPrice, cartKey: displayCartKey } =
    resolveProductSelection(
      displayProduct,
      displayIsCurrent,
      selectedWeights,
      selectedGrams,
      selectedCuts,
      selectedCut
    );
  const displayCartItem = cartByKey.get(displayCartKey);

  return (
    <motion.div
      key="product-detail-studio-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-0 z-50 backdrop-blur-md overscroll-x-contain"
    >
      {/* Smooth GPU-interpolated ambient chromatic canvas layers */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        {renderedIndices.map((idx, posInStack) => {
          const item = productList[idx];
          if (!item) return null;
          return (
            <AmbientPaletteLayer
              key={`ambient-${item.id}`}
              palette={getProducePalette(item)}
              index={idx}
              isBase={posInStack === 0}
              trackX={trackX}
              slideWidth={slideWidth}
              isDark={isDark}
            />
          );
        })}
      </div>

      {/* Centering backdrop container */}
      <div
        ref={scrollBackdropRef}
        onClick={(e) => {
          if (performance.now() < suppressClickUntilRef.current) {
            suppressClickUntilRef.current = 0;
            return;
          }
          if (e.target === e.currentTarget) onClose();
        }}
        className="relative z-10 h-full w-full overflow-hidden flex items-center justify-center pt-[max(0.625rem,env(safe-area-inset-top))] sm:pt-[max(1.5rem,env(safe-area-inset-top))] pl-[max(0.625rem,env(safe-area-inset-left))] pr-[max(0.625rem,env(safe-area-inset-right))] sm:pl-[max(1.5rem,env(safe-area-inset-left))] sm:pr-[max(1.5rem,env(safe-area-inset-right))] pb-[calc(1rem+env(safe-area-inset-bottom))] sm:pb-[max(1.5rem,calc(1rem+env(safe-area-inset-bottom)))]"
      >
        <motion.div
          initial={{ opacity: 0, y: 24, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 18, scale: 0.96 }}
          transition={IOS_SHEET_SPRING}
          role="dialog"
          aria-modal="true"
          aria-label={displayProduct.name_en}
          className="relative w-full max-w-5xl max-h-full flex flex-col rounded-[28px] sm:rounded-[34px] my-auto overflow-hidden"
          style={{
            background: isDark
              ? "rgba(16, 22, 20, 0.72)"
              : "rgba(252, 248, 246, 0.74)",
            backdropFilter: "blur(28px)",
            WebkitBackdropFilter: "blur(28px)",
            border: isDark
              ? "1px solid rgba(255, 255, 255, 0.14)"
              : "1px solid rgba(255, 250, 244, 0.9)",
            boxShadow: `0 32px 72px -16px ${activePalette.shadowColor}, inset 0 1px 1px rgba(255,255,255,${isDark ? 0.12 : 0.92})`,
            transitionProperty: "box-shadow",
            transitionDuration: "320ms",
            transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
          }}
        >
          {/* Stationary Top-Right Studio Controls */}
          <div
            data-no-swipe="true"
            className="absolute top-4 right-4 sm:top-7 sm:right-7 lg:top-9 lg:right-9 z-30 flex items-center gap-2"
          >
            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={onToggleMuted}
              aria-label={muted ? "Unmute sound effects" : "Mute sound effects"}
              title={muted ? "Unmute sound effects" : "Mute sound effects"}
              className="w-10 h-10 rounded-full flex items-center justify-center border transition-colors"
              style={{
                backgroundColor: isDark
                  ? "rgba(255,255,255,0.08)"
                  : "rgba(255,255,255,0.82)",
                borderColor: isDark
                  ? "rgba(255,255,255,0.14)"
                  : "rgba(255,255,255,0.95)",
                color: isDark ? "#F2F6F3" : activePalette.primary,
              }}
            >
              {muted ? (
                <IconSoundMuted className="w-4 h-4" />
              ) : (
                <IconSoundWave className="w-4 h-4" />
              )}
            </motion.button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={onClose}
              aria-label="Close product showcase"
              className="w-10 h-10 rounded-full flex items-center justify-center border transition-colors"
              style={{
                backgroundColor: isDark
                  ? "rgba(255,255,255,0.08)"
                  : "rgba(255,255,255,0.82)",
                borderColor: isDark
                  ? "rgba(255,255,255,0.14)"
                  : "rgba(255,255,255,0.95)",
                color: isDark ? "#F2F6F3" : "#141C18",
              }}
            >
              <IconClose className="w-4 h-4" />
            </motion.button>
          </div>

          {/* Independently Scrollable Product Info Container */}
          <div
            ref={scrollContentRef}
            className="flex-1 min-h-0 w-full overflow-y-auto overscroll-contain prepit-scroll-container"
          >
            {/* Swipeable Horizontal Carousel Viewport */}
            <div
              ref={viewportRef}
              onPointerDown={handleSwipePointerDown}
              onClickCapture={handleSwipeClickCapture}
              className="relative w-full overflow-hidden touch-pan-y overscroll-x-contain"
            >
              <motion.div
                style={{ x: trackX }}
                className="relative w-full will-change-transform"
              >
                {renderedIndices.map((idx) => {
                  const item = productList[idx];
                  if (!item) return null;
                  const isCurrent = idx === currentIndex;
                  const itemPalette = getProducePalette(item);
                  const { grams: itemGrams, cut: itemCut } =
                    resolveProductSelection(
                      item,
                      isCurrent,
                      selectedWeights,
                      selectedGrams,
                      selectedCuts,
                      selectedCut
                    );

                  return (
                    <div
                      key={item.id}
                      ref={isCurrent ? activeSlideRef : undefined}
                      aria-hidden={!isCurrent}
                      inert={!isCurrent}
                      style={
                        isCurrent
                          ? {
                              transform:
                                slideWidth > 0
                                  ? `translate3d(${idx * 100}%, 0, 0)`
                                  : "translate3d(0, 0, 0)",
                            }
                          : {
                              position: "absolute",
                              top: 0,
                              left: 0,
                              width: "100%",
                              transform: `translate3d(${idx * 100}%, 0, 0)`,
                            }
                      }
                      className={
                        isCurrent
                          ? "relative w-full"
                          : "pointer-events-none select-none"
                      }
                    >
                      <ProductSlide
                        product={item}
                        palette={itemPalette}
                        selectedGrams={itemGrams}
                        selectedCut={itemCut}
                        isDark={isDark}
                        isActive={isCurrent}
                        isDraggingHorizontalRef={isDraggingHorizontalRef}
                        muted={muted}
                        onSelectWeight={onSelectWeight}
                        onSelectCut={onSelectCut}
                      />
                    </div>
                  );
                })}
              </motion.div>
            </div>
          </div>

          {/* Persistent Bottom Action Area inside the product detail card */}
          <div
            data-no-swipe="true"
            onPointerDownCapture={() => {
              suppressClickUntilRef.current = 0;
            }}
            className="shrink-0 relative z-20 px-4 pt-3 pb-4 sm:px-7 sm:pt-4 sm:pb-5 lg:px-9 lg:pt-4 lg:pb-6"
            style={{
              borderTop: isDark
                ? "1px solid rgba(255, 255, 255, 0.1)"
                : `1px solid ${displayPalette.primary}1A`,
              background: isDark
                ? "rgba(12, 18, 16, 0.42)"
                : "rgba(255, 252, 249, 0.48)",
            }}
          >
            {displayCartItem ? (
              <div className="w-full flex flex-wrap items-center justify-between gap-3">
                <div
                  className="inline-flex items-center rounded-full p-1 border"
                  style={{
                    background: displayPalette.ctaGradient,
                    borderColor: "rgba(255,255,255,0.22)",
                    boxShadow: `0 14px 28px -8px ${displayPalette.shadowColor}`,
                  }}
                >
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.88 }}
                    onClick={() => {
                      playCartSnap(muted, false);
                      onUpdateQty(displayCartKey, -1);
                    }}
                    aria-label="Decrease quantity"
                    className="w-11 h-11 rounded-full flex items-center justify-center text-white hover:bg-white/15 transition-colors"
                  >
                    <IconMinus className="w-4 h-4" />
                  </motion.button>
                  <span className="px-4 font-display font-extrabold text-base text-white tabular-nums">
                    {displayCartItem.quantity} in basket
                  </span>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.88 }}
                    onClick={() => {
                      playCartSnap(muted, true);
                      onUpdateQty(displayCartKey, 1);
                    }}
                    aria-label="Increase quantity"
                    className="w-11 h-11 rounded-full flex items-center justify-center text-white hover:bg-white/15 transition-colors"
                  >
                    <IconPlus className="w-4 h-4" />
                  </motion.button>
                </div>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={onClose}
                  className="inline-flex items-center gap-1.5 px-5 py-3.5 rounded-full font-extrabold text-xs border transition-colors"
                  style={{
                    backgroundColor: isDark
                      ? "rgba(217, 249, 157, 0.16)"
                      : displayPalette.tint,
                    borderColor: isDark
                      ? "#D9F99D"
                      : `${displayPalette.primary}35`,
                    color: isDark ? "#D9F99D" : displayPalette.primary,
                  }}
                >
                  <IconCheck className="w-4 h-4" />
                  <span>Done</span>
                </motion.button>
              </div>
            ) : (
              <motion.button
                type="button"
                whileTap={{ scale: 0.98 }}
                whileHover={{ y: -1 }}
                onClick={() => onAddToCart(displayProduct)}
                className="w-full rounded-full py-4 px-6 flex items-center justify-center gap-2.5 font-display font-extrabold text-sm sm:text-base text-white cursor-pointer tabular-nums"
                style={{
                  background: displayPalette.ctaGradient,
                  boxShadow: `0 16px 32px -10px ${displayPalette.shadowColor}, inset 0 1px 1px rgba(255,255,255,0.32)`,
                }}
              >
                <IconPlus className="w-4 h-4" />
                <span>Add to Prep Basket • ₹{displayTotalPrice}</span>
              </motion.button>
            )}
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}

export default function ProductDetailModal({
  product,
  products,
  onSelectProduct,
  onClose,
  selectedWeights,
  selectedGrams,
  onSelectWeight,
  selectedCuts,
  selectedCut,
  onSelectCut,
  cart,
  onAddToCart,
  onUpdateQty,
  muted,
  onToggleMuted,
}: {
  product: Product | null;
  products?: Product[];
  onSelectProduct?: (product: Product) => void;
  onClose: () => void;
  selectedWeights?: Record<string, number>;
  selectedGrams: number;
  onSelectWeight: (productId: string, grams: number) => void;
  selectedCuts?: Record<string, string>;
  selectedCut: string;
  onSelectCut: (product: Product, cut: string) => void;
  cart: CartItem[];
  onAddToCart: (product: Product) => void;
  onUpdateQty: (key: string, delta: number) => void;
  muted: boolean;
  onToggleMuted: () => void;
}) {
  return (
    <AnimatePresence>
      {product && (
        <ProductDetailStudioOverlay
          key="product-detail-studio-overlay"
          product={product}
          products={products}
          onSelectProduct={onSelectProduct}
          onClose={onClose}
          selectedWeights={selectedWeights}
          selectedGrams={selectedGrams}
          onSelectWeight={onSelectWeight}
          selectedCuts={selectedCuts}
          selectedCut={selectedCut}
          onSelectCut={onSelectCut}
          cart={cart}
          onAddToCart={onAddToCart}
          onUpdateQty={onUpdateQty}
          muted={muted}
          onToggleMuted={onToggleMuted}
        />
      )}
    </AnimatePresence>
  );
}
