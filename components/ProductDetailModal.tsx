"use client";

import { useRef, useState, useEffect } from "react";
import {
  motion,
  AnimatePresence,
  useMotionValue,
  useSpring,
  useTransform,
} from "framer-motion";
import { Product, CartItem } from "@/lib/types";
import { getProducePalette } from "@/lib/producePalette";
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

export default function ProductDetailModal({
  product,
  onClose,
  selectedGrams,
  onSelectWeight,
  selectedCut,
  onSelectCut,
  cart,
  onAddToCart,
  onUpdateQty,
  muted,
  onToggleMuted,
}: {
  product: Product | null;
  onClose: () => void;
  selectedGrams: number;
  onSelectWeight: (productId: string, grams: number) => void;
  selectedCut: string;
  onSelectCut: (product: Product, cut: string) => void;
  cart: CartItem[];
  onAddToCart: (product: Product) => void;
  onUpdateQty: (key: string, delta: number) => void;
  muted: boolean;
  onToggleMuted: () => void;
}) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [isDark, setIsDark] = useState(false);

  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const smoothX = useSpring(mouseX, { stiffness: 200, damping: 24 });
  const smoothY = useSpring(mouseY, { stiffness: 200, damping: 24 });

  const rotateX = useTransform(smoothY, [-0.5, 0.5], [8, -8]);
  const rotateY = useTransform(smoothX, [-0.5, 0.5], [-10, 10]);
  const bloomX = useTransform(smoothX, [-0.5, 0.5], [-14, 14]);
  const bloomY = useTransform(smoothY, [-0.5, 0.5], [-10, 10]);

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

  useEffect(() => {
    if (!product) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [product, onClose]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    mouseX.set((e.clientX - rect.left) / rect.width - 0.5);
    mouseY.set((e.clientY - rect.top) / rect.height - 0.5);
  };

  const handlePointerLeave = () => {
    mouseX.set(0);
    mouseY.set(0);
  };

  const palette = product ? getProducePalette(product) : getProducePalette("greens");
  const mult = selectedGrams / 250;
  const basePrice = product ? Math.round(Number(product.base_price_250g) * mult) : 0;
  const cutFee =
    product && selectedCut !== "Whole"
      ? Math.round(Number(product.cutting_charge) * mult)
      : 0;
  const totalPrice = basePrice + cutFee;

  const activeKey = product ? `${product.id}_${selectedGrams}_${selectedCut}` : "";
  const existingCartItem = product
    ? cart.find((item) => item.key === activeKey)
    : undefined;

  return (
    <AnimatePresence>
      {product && (
        <motion.div
          key={`studio-${product.id}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        style={{
          background: isDark
            ? palette.ambientCanvasDark
            : palette.ambientCanvasLight,
        }}
        className="fixed inset-0 z-50 overflow-y-auto flex items-start sm:items-center justify-center p-2.5 sm:p-6 pb-[calc(1rem+env(safe-area-inset-bottom))] backdrop-blur-md"
      >
        <motion.div
          initial={{ opacity: 0, y: 24, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 18, scale: 0.96 }}
          transition={IOS_SHEET_SPRING}
          className="relative w-full max-w-5xl rounded-[28px] sm:rounded-[34px] p-4 sm:p-7 lg:p-9 my-auto overflow-hidden"
          style={{
            background: isDark
              ? "rgba(16, 22, 20, 0.72)"
              : "rgba(252, 248, 246, 0.74)",
            backdropFilter: "blur(28px)",
            WebkitBackdropFilter: "blur(28px)",
            border: isDark
              ? `1px solid rgba(255, 255, 255, 0.14)`
              : "1px solid rgba(255, 250, 244, 0.9)",
            boxShadow: `0 32px 72px -16px ${palette.shadowColor}, inset 0 1px 1px rgba(255,255,255,${isDark ? 0.12 : 0.92})`,
          }}
        >
          {/* Top Minimal Studio Bar */}
          <div className="flex items-center justify-between gap-3 mb-5">
            <div
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-bold border"
              style={{
                backgroundColor: isDark ? "rgba(255,255,255,0.08)" : palette.tint,
                borderColor: isDark
                  ? "rgba(255,255,255,0.14)"
                  : `${palette.primary}30`,
                color: isDark ? "#FFFFFF" : palette.secondary,
              }}
            >
              <IconSparkleLeaf className="w-3.5 h-3.5" />
              <span>{palette.originTag}</span>
            </div>

            <div className="flex items-center gap-2">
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
                  color: isDark ? "#F2F6F3" : palette.primary,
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
                      className="w-full h-full object-cover rounded-3xl shadow-2xl"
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
                          playWeightTick(muted, w.grams === 250 ? 0.95 : w.grams === 500 ? 1.05 : 1.15);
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

              {/* Primary CTA / Live Stepper */}
              <div className="pt-1 flex items-center gap-3">
                {existingCartItem ? (
                  <div className="w-full flex flex-wrap items-center justify-between gap-3">
                    <div
                      className="inline-flex items-center rounded-full p-1 border"
                      style={{
                        background: palette.ctaGradient,
                        borderColor: "rgba(255,255,255,0.22)",
                        boxShadow: `0 14px 28px -8px ${palette.shadowColor}`,
                      }}
                    >
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.88 }}
                        onClick={() => {
                          playCartSnap(muted, false);
                          onUpdateQty(activeKey, -1);
                        }}
                        aria-label="Decrease quantity"
                        className="w-11 h-11 rounded-full flex items-center justify-center text-white hover:bg-white/15 transition-colors"
                      >
                        <IconMinus className="w-4 h-4" />
                      </motion.button>
                      <span className="px-4 font-display font-extrabold text-base text-white tabular-nums">
                        {existingCartItem.quantity} in basket
                      </span>
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.88 }}
                        onClick={() => {
                          playCartSnap(muted, true);
                          onUpdateQty(activeKey, 1);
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
                          : palette.tint,
                        borderColor: isDark
                          ? "#D9F99D"
                          : `${palette.primary}35`,
                        color: isDark ? "#D9F99D" : palette.primary,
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
                    onClick={() => onAddToCart(product)}
                    className="w-full rounded-full py-4 px-6 flex items-center justify-center gap-2.5 font-display font-extrabold text-sm sm:text-base text-white cursor-pointer tabular-nums"
                    style={{
                      background: palette.ctaGradient,
                      boxShadow: `0 16px 32px -10px ${palette.shadowColor}, inset 0 1px 1px rgba(255,255,255,0.32)`,
                    }}
                  >
                    <IconPlus className="w-4 h-4" />
                    <span>Add to Prep Basket • ₹{totalPrice}</span>
                  </motion.button>
                )}
              </div>
            </div>
          </div>
        </motion.div>
      </motion.div>
      )}
    </AnimatePresence>
  );
}
