"use client";

import { motion } from "framer-motion";

export default function VeggieLoader({
  label = "Preparing fresh produce...",
  fullScreen = false,
}: {
  label?: string;
  fullScreen?: boolean;
}) {
  const pieces = [
    {
      id: "tomato",
      delay: 0,
      svg: (
        <svg viewBox="0 0 32 32" className="w-7 h-7" fill="none">
          <circle cx="16" cy="17" r="10" fill="#EA580C" />
          <circle cx="16" cy="17" r="6.5" stroke="#FED7AA" strokeWidth="1.5" />
          <path
            d="M16 5V9M12.5 7.5L16 9L19.5 7.5"
            stroke="#0D4F3C"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </svg>
      ),
    },
    {
      id: "leaf",
      delay: 0.16,
      svg: (
        <svg viewBox="0 0 32 32" className="w-7 h-7" fill="none">
          <path
            d="M8 23C8 13.5 15 8 24 8C24 17 18.5 24 9 24"
            fill="#0D4F3C"
          />
          <path
            d="M9 23L20 12"
            stroke="#D9F99D"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      ),
    },
    {
      id: "cube",
      delay: 0.32,
      svg: (
        <svg viewBox="0 0 32 32" className="w-7 h-7" fill="none">
          <rect
            x="8"
            y="8"
            width="16"
            height="16"
            rx="4"
            fill="#D9F99D"
            stroke="#0D4F3C"
            strokeWidth="2.2"
          />
          <circle cx="13.5" cy="13.5" r="1.4" fill="#0D4F3C" />
          <circle cx="18.5" cy="18.5" r="1.4" fill="#0D4F3C" />
        </svg>
      ),
    },
  ];

  return (
    <div
      className={
        fullScreen
          ? "min-h-screen w-full bg-[#FBF9F5] flex flex-col items-center justify-center px-4"
          : "py-10 w-full flex flex-col items-center justify-center px-4"
      }
    >
      <div className="relative flex items-end justify-center gap-3.5 h-14">
        {pieces.map((item) => (
          <motion.div
            key={item.id}
            animate={{
              y: [-14, 2, -14],
              rotate: [-6, 6, -6],
            }}
            transition={{
              duration: 0.95,
              repeat: Infinity,
              delay: item.delay,
              ease: "easeInOut",
            }}
            className="flex flex-col items-center"
          >
            {item.svg}
          </motion.div>
        ))}
      </div>

      {/* Chopping board base line */}
      <div className="w-28 h-1.5 rounded-full bg-[#DCE3DD] overflow-hidden mt-1">
        <motion.div
          animate={{ x: ["-100%", "100%"] }}
          transition={{ duration: 1.1, repeat: Infinity, ease: "easeInOut" }}
          className="h-full w-1/2 bg-[#0D4F3C] rounded-full"
        />
      </div>

      {label && (
        <p className="mt-3 text-xs font-bold text-[#2D3B34] tracking-tight">
          {label}
        </p>
      )}
    </div>
  );
}