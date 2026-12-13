"use client";

import { useRef } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import { ArrowDown, Sparkles } from "lucide-react";

export default function ScrollChopHero({ freshnessStamp }: { freshnessStamp: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start start", "end start"],
  });

  // Smooth scroll-linked animations for knife & vegetable slices
  const knifeY = useTransform(scrollYProgress, [0, 0.45], [-20, 58]);
  const knifeRotate = useTransform(scrollYProgress, [0, 0.45], [-14, 0]);
  const leftHalfX = useTransform(scrollYProgress, [0.35, 0.75], [0, -24]);
  const rightHalfX = useTransform(scrollYProgress, [0.35, 0.75], [0, 24]);
  const sliceOpacity = useTransform(scrollYProgress, [0.32, 0.5], [0, 1]);

  const scrollToShop = () => {
    document.getElementById("shop-section")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <section
      ref={containerRef}
      className="relative overflow-hidden bg-gradient-to-b from-green-50 via-white to-[#F9FAFB] pt-4 pb-8 px-4 border-b border-green-100"
    >
      {/* Top Freshness Pill */}
      <div className="max-w-md mx-auto flex justify-center mb-4">
        <div className="inline-flex items-center gap-1.5 bg-green-100/90 text-green-800 text-xs font-medium px-3 py-1.5 rounded-full border border-green-200 shadow-xs">
          <span className="h-2 w-2 rounded-full bg-green-600 animate-pulse" />
          <span>{freshnessStamp}</span>
        </div>
      </div>

      {/* Brand Header & Quick Jump */}
      <div className="max-w-md mx-auto text-center">
        <div className="inline-flex items-center gap-1.5 text-orange-600 font-semibold text-xs uppercase tracking-wider mb-1">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Zero Peeling • Zero Chopping</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-gray-900 tracking-tight">
          You cook. <span className="text-green-600">We prep.</span>
        </h1>
        <p className="text-sm text-gray-600 mt-1.5 max-w-xs mx-auto">
          Hygienically washed & freshly chopped after you order. Delivered straight to your kitchen.
        </p>

        {/* Direct Jump Button for Repeat Customers */}
        <div className="mt-4 flex justify-center">
          <button
            onClick={scrollToShop}
            className="inline-flex items-center gap-2 bg-green-600 hover:bg-green-700 active:scale-95 transition text-white font-semibold text-sm px-5 py-2.5 rounded-full shadow-md shadow-green-600/20"
          >
            <span>Order Fresh Veggies</span>
            <ArrowDown className="w-4 h-4 animate-bounce" />
          </button>
        </div>
      </div>

      {/* Interactive Scroll-to-Chop Board Illustration */}
      <div className="max-w-xs mx-auto mt-6 select-none">
        <div className="relative h-44 flex items-center justify-center">
          <svg viewBox="0 0 320 180" className="w-full h-full overflow-visible">
            {/* Wooden Chopping Board */}
            <rect x="25" y="118" width="270" height="24" rx="10" fill="#D97706" />
            <rect x="25" y="114" width="270" height="18" rx="9" fill="#F59E0B" />
            <circle cx="45" cy="123" r="4" fill="#B45309" />

            {/* Left Half of Fresh Tomato/Veggie */}
            <motion.g style={{ x: leftHalfX }}>
              <path
                d="M160 66 C132 66, 114 84, 114 104 C114 113, 125 116, 160 116 Z"
                fill="#EF4444"
              />
              <path d="M160 66 C148 60, 140 64, 145 72 Z" fill="#16A34A" />
            </motion.g>

            {/* Right Half of Fresh Tomato/Veggie */}
            <motion.g style={{ x: rightHalfX }}>
              <path
                d="M160 66 C188 66, 206 84, 206 104 C206 113, 195 116, 160 116 Z"
                fill="#DC2626"
              />
              <path d="M160 66 C172 60, 180 64, 175 72 Z" fill="#15803D" />
            </motion.g>

            {/* Fresh Chopped Cubes Appearing on Slice */}
            <motion.g style={{ opacity: sliceOpacity }}>
              <rect x="148" y="102" width="10" height="10" rx="2" fill="#FCA5A5" />
              <rect x="162" y="104" width="9" height="9" rx="2" fill="#F87171" />
              <rect x="155" y="92" width="8" height="8" rx="2" fill="#FECACA" />
            </motion.g>

            {/* Animated Chef Knife */}
            <motion.g style={{ y: knifeY, rotate: knifeRotate, originX: "230px", originY: "42px" }}>
              {/* Blade */}
              <path
                d="M115 44 L210 44 L210 64 C170 66, 130 60, 115 44 Z"
                fill="#E5E7EB"
                stroke="#9CA3AF"
                strokeWidth="1.5"
              />
              {/* Handle */}
              <rect x="210" y="38" width="64" height="14" rx="6" fill="#1F2937" />
              <circle cx="224" cy="45" r="2" fill="#9CA3AF" />
              <circle cx="244" cy="45" r="2" fill="#9CA3AF" />
            </motion.g>
          </svg>
        </div>
        <p className="text-center text-[11px] text-gray-400 -mt-2">
          Scroll down to slice & shop ↓
        </p>
      </div>
    </section>
  );
}