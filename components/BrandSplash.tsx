"use client";

import { useState, useEffect, useSyncExternalStore } from "react";
import { motion, AnimatePresence } from "framer-motion";

const SPLASH_SEEN_KEY = "prepit_splash_seen_v1";
const subscribeNoop = () => () => {};
const getSplashSeenSnapshot = () => {
  try {
    return sessionStorage.getItem(SPLASH_SEEN_KEY) === "1";
  } catch {
    return false;
  }
};
const getSplashSeenServerSnapshot = () => false;

export default function BrandSplash({ shopName = "Prepit" }: { shopName?: string }) {
  const alreadySeen = useSyncExternalStore(
    subscribeNoop,
    getSplashSeenSnapshot,
    getSplashSeenServerSnapshot
  );
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (alreadySeen) return;
    const timer = setTimeout(() => {
      try {
        sessionStorage.setItem(SPLASH_SEEN_KEY, "1");
      } catch { }
      setVisible(false);
    }, 780);
    return () => clearTimeout(timer);
  }, [alreadySeen]);

  if (alreadySeen) return null;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.02 }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-50 flex flex-col items-center justify-between px-6 py-10 overflow-hidden"
          style={{
            background:
              "radial-gradient(circle at 50% 18%, rgba(21, 94, 67, 0.55) 0%, transparent 55%), radial-gradient(circle at 50% 85%, rgba(13, 79, 60, 0.65) 0%, transparent 60%), linear-gradient(165deg, #051A12 0%, #0D4F3C 52%, #051A12 100%)",
          }}
        >
          <div className="h-8" aria-hidden="true" />

          <motion.div
            initial={{ scale: 0.92, opacity: 0, y: 8 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="relative flex flex-col items-center text-center"
          >
            {/* Ambient Lime Studio Halo */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-10 h-56 w-56 rounded-full"
              style={{
                background:
                  "radial-gradient(circle, rgba(217, 249, 157, 0.16) 0%, rgba(217, 249, 157, 0.04) 44%, transparent 72%)",
              }}
            />

            {/* Frosted Botanical-Emerald Glass Emblem Tile */}
            <div
              className="relative flex h-20 w-20 items-center justify-center rounded-2xl mb-4"
              style={{
                background:
                  "linear-gradient(145deg, rgba(255, 255, 255, 0.11) 0%, rgba(13, 79, 60, 0.4) 100%)",
                backdropFilter: "blur(20px)",
                WebkitBackdropFilter: "blur(20px)",
                border: "1px solid rgba(255, 255, 255, 0.18)",
                boxShadow:
                  "0 22px 46px -12px rgba(5, 26, 18, 0.72), inset 0 1px 0 0 rgba(255, 255, 255, 0.22)",
              }}
            >
              <svg
                aria-label="Prepit cleaver monogram"
                className="h-10 w-10"
                fill="none"
                viewBox="0 0 48 48"
              >
                <path
                  d="M15.2 29.8L31.4 13.6C32.4 12.6 34.0 12.6 35.0 13.6L37.8 16.4C38.8 17.4 38.8 19.0 37.8 20.0L24.2 33.6C23.0 34.8 21.1 34.8 19.9 33.6L15.2 29.8Z"
                  fill="rgba(217, 249, 157, 0.12)"
                  stroke="#FBF9F5"
                  strokeLinejoin="round"
                  strokeWidth="2.1"
                />
                <path
                  d="M15.8 29.2L9.8 35.2C9.0 36.0 9.0 37.3 9.8 38.1C10.6 38.9 11.9 38.9 12.7 38.1L18.7 32.1"
                  stroke="#D9F99D"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2.1"
                />
                <circle cx="32.8" cy="18.2" fill="#D9F99D" r="1.5" />
              </svg>
            </div>

            <span className="font-display font-extrabold text-3xl tracking-[-0.03em] text-[#FBF9F5]">
              {shopName}
            </span>
            <span className="font-display text-sm font-semibold text-[#D9F99D] mt-1 tracking-wide">
              You cook. We prep.
            </span>
            <span className="text-[11px] font-medium text-[#A7F3D0]/85 mt-1 tracking-wide">
              3-Stage RO Washed &amp; Chopped on Order
            </span>
          </motion.div>

          {/* Hairline Botanical Lime Progress Sweep */}
          <div className="flex w-full flex-col items-center pb-4">
            <div className="relative h-[2px] w-28 overflow-hidden rounded-full bg-[#A7F3D0]/20">
              <motion.div
                initial={{ x: "-100%" }}
                animate={{ x: "100%" }}
                transition={{ duration: 0.72, ease: [0.45, 0, 0.55, 1] }}
                className="h-full w-2/3 rounded-full bg-[#D9F99D]"
              />
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
