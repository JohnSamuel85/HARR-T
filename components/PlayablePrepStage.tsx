"use client";

import { useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowDown, ShieldCheck, Sparkles, RotateCcw } from "lucide-react";
import { playChopSound } from "@/lib/sound";

type StageVeggie = "tomato" | "onion" | "carrot";

const STAGE_VEGGIES: { id: StageVeggie; label: string; color: string; accent: string }[] = [
  { id: "tomato", label: "Heirloom Tomato", color: "#DC2626", accent: "#FCA5A5" },
  { id: "onion", label: "Red Onion", color: "#9D174D", accent: "#FBCFE8" },
  { id: "carrot", label: "Ooty Carrot", color: "#EA580C", accent: "#FED7AA" },
];

export default function PlayablePrepStage({
  freshnessStamp,
  muted,
}: {
  freshnessStamp: string;
  muted: boolean;
}) {
  const [activeVeggie, setActiveVeggie] = useState<StageVeggie>("tomato");
  const [chopCount, setChopCount] = useState(0);
  const [isStriking, setIsStriking] = useState(false);
  const [slashLine, setSlashLine] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null);
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const boardRef = useRef<HTMLDivElement | null>(null);

  const currentMeta = STAGE_VEGGIES.find((v) => v.id === activeVeggie) || STAGE_VEGGIES[0];

  const triggerSlice = (customLine?: { x1: number; y1: number; x2: number; y2: number }) => {
    playChopSound(muted);
    setIsStriking(true);
    setChopCount((c) => c + 1);
    setSlashLine(customLine || { x1: 125, y1: 36, x2: 215, y2: 126 });

    if (typeof navigator !== "undefined" && navigator.vibrate) {
      navigator.vibrate(22);
    }

    setTimeout(() => {
      setIsStriking(false);
      setSlashLine(null);
    }, 380);
  };

  // Support both swipe-across-veggie AND quick tap
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = boardRef.current?.getBoundingClientRect();
    if (!rect) return;
    dragStartRef.current = {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = boardRef.current?.getBoundingClientRect();
    if (!rect || !dragStartRef.current) {
      triggerSlice();
      return;
    }
    const endX = e.clientX - rect.left;
    const endY = e.clientY - rect.top;
    const dx = endX - dragStartRef.current.x;
    const dy = endY - dragStartRef.current.y;
    const dist = Math.hypot(dx, dy);

    if (dist > 18) {
      // Scale pointer coordinates into SVG 340x180 viewBox
      const scaleX = 340 / rect.width;
      const scaleY = 180 / rect.height;
      triggerSlice({
        x1: dragStartRef.current.x * scaleX,
        y1: dragStartRef.current.y * scaleY,
        x2: endX * scaleX,
        y2: endY * scaleY,
      });
    } else {
      triggerSlice();
    }
    dragStartRef.current = null;
  };

  const scrollToShop = () => {
    document.getElementById("shop-section")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <section className="relative z-10 pt-5 pb-10 px-4 border-b border-stone-200/80">
      {/* Top Live Freshness Pill */}
      <div className="max-w-lg mx-auto flex justify-center mb-4">
        <div className="inline-flex items-center gap-2 bg-white/90 backdrop-blur-md text-emerald-950 text-[11px] font-semibold px-3.5 py-1.5 rounded-full border border-emerald-900/15 shadow-2xs">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-600" />
          </span>
          <span>{freshnessStamp}</span>
        </div>
      </div>

      {/* Editorial Hero Title */}
      <div className="max-w-lg mx-auto text-center">
        <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-amber-700 mb-1.5">
          Bespoke Culinary Prep
        </p>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-stone-900 tracking-tight leading-[1.1]">
          You cook.{" "}
          <span className="text-emerald-900 italic font-serif font-semibold">We prep.</span>
        </h1>
        <p className="text-xs sm:text-sm text-stone-600 mt-2.5 max-w-xs mx-auto leading-relaxed">
          Farm-selected produce, triple-washed in RO water and hand-cut only after you order.
        </p>

        <div className="mt-5 flex items-center justify-center gap-2.5">
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.96 }}
            onClick={scrollToShop}
            className="inline-flex items-center gap-2 bg-emerald-950 hover:bg-stone-900 text-white font-semibold text-xs sm:text-sm px-5 py-3 rounded-full shadow-lg shadow-emerald-950/20 transition"
          >
            <span>Explore Today&apos;s Harvest</span>
            <ArrowDown className="w-4 h-4 text-amber-400" />
          </motion.button>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-stone-700 bg-white/90 px-3.5 py-2.5 rounded-full border border-stone-200/90">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-800" />
            <span>Zero Preservatives</span>
          </div>
        </div>
      </div>

      {/* PLAYABLE SWIPE-TO-SLICE CUTTING BOARD */}
      <div className="max-w-md mx-auto mt-7">
        <div className="bg-white/85 backdrop-blur-xl rounded-3xl border border-stone-200/90 p-4 shadow-lg shadow-stone-900/5">
          {/* Board Top Bar: Veggie Switcher + Live Cut Counter */}
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-1">
              {STAGE_VEGGIES.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => {
                    setActiveVeggie(v.id);
                    setChopCount(0);
                  }}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition ${
                    activeVeggie === v.id
                      ? "bg-stone-900 text-white"
                      : "bg-stone-100 text-stone-600 hover:bg-stone-200"
                  }`}
                >
                  {v.label.split(" ")[1]}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-900 bg-emerald-50 border border-emerald-200/70 px-2.5 py-1 rounded-full">
                {chopCount === 0 ? "Swipe or Tap" : `${chopCount} Cuts`}
              </span>
              {chopCount > 0 && (
                <button
                  type="button"
                  onClick={() => setChopCount(0)}
                  aria-label="Reset board"
                  className="p-1 text-stone-400 hover:text-stone-700"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Interactive Touch/Drag Board Area */}
          <div
            ref={boardRef}
            onPointerDown={handlePointerDown}
            onPointerUp={handlePointerUp}
            className="relative h-44 rounded-2xl bg-gradient-to-b from-stone-50 to-amber-50/40 border border-stone-200/60 overflow-hidden cursor-crosshair touch-none select-none flex items-center justify-center"
          >
            <svg viewBox="0 0 340 180" className="w-full h-full overflow-visible">
              <defs>
                <linearGradient id="teakBoard" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#C8965E" />
                  <stop offset="50%" stopColor="#B68046" />
                  <stop offset="100%" stopColor="#9F6B34" />
                </linearGradient>
                <linearGradient id="damascusBlade" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#FFFFFF" />
                  <stop offset="60%" stopColor="#CBD5E1" />
                  <stop offset="100%" stopColor="#64748B" />
                </linearGradient>
              </defs>

              {/* Board Shadow */}
              <ellipse cx="170" cy="152" rx="138" ry="9" fill="#44403C" opacity="0.16" />

              {/* Artisan Teak Cutting Board */}
              <rect x="24" y="126" width="292" height="20" rx="8" fill="#784B21" />
              <rect x="24" y="121" width="292" height="16" rx="8" fill="url(#teakBoard)" />
              <rect
                x="34"
                y="125"
                width="272"
                height="8"
                rx="4"
                stroke="#784B21"
                strokeWidth="0.8"
                fill="none"
                opacity="0.35"
              />

              {/* VEGETABLE 1: HEIRLOOM TOMATO */}
              {activeVeggie === "tomato" && (
                <>
                  <motion.g
                    animate={isStriking ? { x: -20, rotate: -5 } : { x: 0, rotate: 0 }}
                    transition={{ type: "spring", stiffness: 380, damping: 16 }}
                  >
                    <path
                      d="M170 68 C136 68, 114 88, 114 110 C114 119, 128 121, 170 121 Z"
                      fill="#DC2626"
                    />
                    <path d="M170 68 C154 60, 144 65, 150 75 Z" fill="#15803D" />
                  </motion.g>
                  <motion.g
                    animate={isStriking ? { x: 20, rotate: 5 } : { x: 0, rotate: 0 }}
                    transition={{ type: "spring", stiffness: 380, damping: 16 }}
                  >
                    <path
                      d="M170 68 C204 68, 226 88, 226 110 C226 119, 212 121, 170 121 Z"
                      fill="#B91C1C"
                    />
                    <path d="M170 68 C186 60, 196 65, 190 75 Z" fill="#166534" />
                  </motion.g>
                </>
              )}

              {/* VEGETABLE 2: RED ONION */}
              {activeVeggie === "onion" && (
                <>
                  <motion.g
                    animate={isStriking ? { x: -20, rotate: -5 } : { x: 0, rotate: 0 }}
                    transition={{ type: "spring", stiffness: 380, damping: 16 }}
                  >
                    <path
                      d="M170 54 C170 54, 164 68, 152 76 C134 86, 128 102, 134 114 C138 120, 152 121, 170 121 Z"
                      fill="#9D174D"
                    />
                    <path
                      d="M166 72 C152 84, 148 102, 156 119"
                      stroke="#FBCFE8"
                      strokeWidth="1.5"
                      fill="none"
                      opacity="0.7"
                    />
                  </motion.g>
                  <motion.g
                    animate={isStriking ? { x: 20, rotate: 5 } : { x: 0, rotate: 0 }}
                    transition={{ type: "spring", stiffness: 380, damping: 16 }}
                  >
                    <path
                      d="M170 54 C170 54, 176 68, 188 76 C206 86, 212 102, 206 114 C202 120, 188 121, 170 121 Z"
                      fill="#831843"
                    />
                    <path
                      d="M174 72 C188 84, 192 102, 184 119"
                      stroke="#FBCFE8"
                      strokeWidth="1.5"
                      fill="none"
                      opacity="0.7"
                    />
                  </motion.g>
                </>
              )}

              {/* VEGETABLE 3: OOTY CARROT */}
              {activeVeggie === "carrot" && (
                <>
                  <motion.g
                    animate={isStriking ? { x: -18, rotate: -4 } : { x: 0, rotate: 0 }}
                    transition={{ type: "spring", stiffness: 380, damping: 16 }}
                  >
                    <path d="M108 106 L170 98 L170 121 L108 116 Z" fill="#EA580C" />
                    <path d="M108 110 L92 102 M108 112 L90 116" stroke="#16A34A" strokeWidth="3" strokeLinecap="round" />
                  </motion.g>
                  <motion.g
                    animate={isStriking ? { x: 18, rotate: 4 } : { x: 0, rotate: 0 }}
                    transition={{ type: "spring", stiffness: 380, damping: 16 }}
                  >
                    <path d="M170 98 L234 106 L234 114 L170 121 Z" fill="#C2410C" />
                  </motion.g>
                </>
              )}

              {/* Flying Precision Cubes on Every Chop */}
              <AnimatePresence>
                {isStriking && (
                  <motion.g
                    key={chopCount}
                    initial={{ opacity: 1, scale: 0.6 }}
                    animate={{ opacity: 0, scale: 1.2 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.38 }}
                  >
                    <motion.rect
                      x="156"
                      y="96"
                      width="9"
                      height="9"
                      rx="2"
                      fill={currentMeta.accent}
                      animate={{ x: -32, y: -28, rotate: -55 }}
                    />
                    <motion.rect
                      x="176"
                      y="98"
                      width="9"
                      height="9"
                      rx="2"
                      fill={currentMeta.color}
                      animate={{ x: 34, y: -24, rotate: 60 }}
                    />
                    <motion.circle
                      cx="170"
                      cy="88"
                      r="3.5"
                      fill={currentMeta.accent}
                      animate={{ y: -38 }}
                    />
                  </motion.g>
                )}
              </AnimatePresence>

              {/* Glowing Steel Slash Trail */}
              {slashLine && (
                <motion.line
                  x1={slashLine.x1}
                  y1={slashLine.y1}
                  x2={slashLine.x2}
                  y2={slashLine.y2}
                  stroke="#F59E0B"
                  strokeWidth="3"
                  strokeLinecap="round"
                  initial={{ pathLength: 0, opacity: 1 }}
                  animate={{ pathLength: 1, opacity: 0 }}
                  transition={{ duration: 0.32 }}
                />
              )}

              {/* Japanese Santoku Knife */}
              <motion.g
                animate={
                  isStriking
                    ? { y: 58, rotate: 0 }
                    : { y: [0, -3, 0], rotate: [-11, -9, -11] }
                }
                transition={
                  isStriking
                    ? { type: "spring", stiffness: 580, damping: 20 }
                    : { duration: 3.5, repeat: Infinity, ease: "easeInOut" }
                }
                style={{ originX: "252px", originY: "42px" }}
              >
                <path
                  d="M118 42 L224 42 L224 66 C182 68, 136 63, 118 42 Z"
                  fill="url(#damascusBlade)"
                  stroke="#475569"
                  strokeWidth="1.2"
                />
                <line
                  x1="138"
                  y1="57"
                  x2="212"
                  y2="57"
                  stroke="#94A3B8"
                  strokeWidth="1.5"
                  strokeDasharray="4 4"
                />
                <rect x="224" y="40" width="7" height="16" rx="2" fill="#334155" />
                <rect x="231" y="39" width="66" height="14" rx="6" fill="#1C1917" />
                <circle cx="248" cy="46" r="2" fill="#D97706" />
                <circle cx="274" cy="46" r="2" fill="#D97706" />
              </motion.g>
            </svg>
          </div>

          <p className="text-center text-[11px] font-medium text-stone-500 mt-2">
            Swipe across the vegetable or tap the board to test our precision cut
          </p>
        </div>
      </div>
    </section>
  );
}