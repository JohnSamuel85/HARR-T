import type { Transition } from "framer-motion";

// Crisp, fluid spring for sliding pills, weight switches, and tab indicators
export const IOS_SPRING: Transition = {
  type: "spring",
  stiffness: 440,
  damping: 34,
  mass: 0.8,
};

// Smooth, weighted spring for bottom sheets and modals
export const IOS_SHEET_SPRING: Transition = {
  type: "spring",
  stiffness: 360,
  damping: 34,
  mass: 0.85,
};

// iOS-style deceleration curve for page and view switches
export const IOS_PAGE_TRANSITION: Transition = {
  duration: 0.24,
  ease: [0.22, 1, 0.36, 1],
};