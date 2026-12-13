"use client";

import { useState, useEffect, useCallback } from "react";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Sun, Moon } from "lucide-react";

const THEME_KEY = "prepit_customer_theme_v1";
const THEME_SYNC_EVENT = "prepit-customer-theme-sync";

type ViewTransitionDoc = Document & {
  startViewTransition?: (callback: () => void) => {
    ready: Promise<void>;
    finished: Promise<void>;
  };
};

function readSavedTheme(): "light" | "dark" {
  if (typeof window === "undefined") return "light";
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === "dark" || saved === "light") return saved;
    if (
      window.matchMedia &&
      window.matchMedia("(prefers-color-scheme: dark)").matches
    ) {
      return "dark";
    }
  } catch {}
  return "light";
}

function applyThemeToDom(nextTheme: "light" | "dark", isOpsRoute: boolean) {
  const root = document.documentElement;
  if (isOpsRoute || nextTheme === "light") {
    root.removeAttribute("data-customer-theme");
  } else {
    root.setAttribute("data-customer-theme", "dark");
  }
}

/**
 * Invisible theme sync mounted in app/layout.tsx.
 * Applies saved theme on load and disables dark mode on /admin and /delivery.
 */
export default function CustomerThemeToggle() {
  const pathname = usePathname();
  const isOpsRoute =
    Boolean(pathname?.startsWith("/admin")) ||
    Boolean(pathname?.startsWith("/delivery"));

  useEffect(() => {
    const sync = () => {
      applyThemeToDom(readSavedTheme(), isOpsRoute);
    };
    sync();
    window.addEventListener(THEME_SYNC_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(THEME_SYNC_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, [isOpsRoute]);

  return null;
}

/**
 * Sleek Light / Dark mode row to place inside the Profile / Account section.
 */
export function ProfileThemeRow() {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setTheme(readSavedTheme());
    setMounted(true);

    const onSync = () => setTheme(readSavedTheme());
    window.addEventListener(THEME_SYNC_EVENT, onSync);
    return () => window.removeEventListener(THEME_SYNC_EVENT, onSync);
  }, []);

  const switchTheme = useCallback(
    (nextTheme: "light" | "dark", e: React.MouseEvent<HTMLElement>) => {
      if (nextTheme === theme) return;

      try {
        localStorage.setItem(THEME_KEY, nextTheme);
      } catch {}

      const rect = e.currentTarget.getBoundingClientRect();
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      const maxRadius = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y)
      );

      const commit = () => {
        setTheme(nextTheme);
        applyThemeToDom(nextTheme, false);
        window.dispatchEvent(new Event(THEME_SYNC_EVENT));
      };

      const doc = document as ViewTransitionDoc;
      const prefersReducedMotion =
        window.matchMedia &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      if (!doc.startViewTransition || prefersReducedMotion) {
        document.documentElement.classList.add("prepit-theme-fading");
        commit();
        setTimeout(() => {
          document.documentElement.classList.remove("prepit-theme-fading");
        }, 380);
        return;
      }

      const transition = doc.startViewTransition(commit);

      transition.ready
        .then(() => {
          document.documentElement.animate(
            {
              clipPath: [
                `circle(0px at ${x}px ${y}px)`,
                `circle(${maxRadius}px at ${x}px ${y}px)`,
              ],
            },
            {
              duration: 540,
              easing: "cubic-bezier(0.22, 1, 0.36, 1)",
              pseudoElement: "::view-transition-new(root)",
            }
          );
        })
        .catch(() => {});
    },
    [theme]
  );

  if (!mounted) return null;

  const isDark = theme === "dark";

  return (
    <div className="px-4 py-3.5 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-9 h-9 rounded-full bg-[#F1F7F4] border border-[#D4E7DD] text-[#0D4F3C] flex items-center justify-center shrink-0 overflow-hidden">
          <AnimatePresence mode="wait" initial={false}>
            {isDark ? (
              <motion.span
                key="moon-icon"
                initial={{ rotate: -70, scale: 0.5, opacity: 0 }}
                animate={{ rotate: 0, scale: 1, opacity: 1 }}
                exit={{ rotate: 70, scale: 0.5, opacity: 0 }}
                transition={{ type: "spring", stiffness: 360, damping: 24 }}
                className="flex items-center justify-center"
              >
                <Moon className="w-4 h-4" />
              </motion.span>
            ) : (
              <motion.span
                key="sun-icon"
                initial={{ rotate: 70, scale: 0.5, opacity: 0 }}
                animate={{ rotate: 0, scale: 1, opacity: 1 }}
                exit={{ rotate: -70, scale: 0.5, opacity: 0 }}
                transition={{ type: "spring", stiffness: 360, damping: 24 }}
                className="flex items-center justify-center"
              >
                <Sun className="w-4 h-4" />
              </motion.span>
            )}
          </AnimatePresence>
        </div>

        <div className="min-w-0">
          <p className="font-extrabold text-sm text-[#141C18]">Appearance</p>
          <p className="text-[11px] font-medium text-[#5C6B63]">
            {isDark ? "Dark mode active" : "Light mode active"}
          </p>
        </div>
      </div>

      {/* Smooth Sliding Segmented Pill */}
      <div className="inline-flex items-center p-1 rounded-full bg-[#F1F7F4] border border-[#D4E7DD] shrink-0">
        {(["light", "dark"] as const).map((mode) => {
          const active = theme === mode;
          return (
            <button
              key={mode}
              type="button"
              onClick={(e) => switchTheme(mode, e)}
              className={`relative px-3 py-1.5 rounded-full text-[11px] font-extrabold inline-flex items-center gap-1 transition-colors ${
                active ? "text-[#D9F99D]" : "text-[#5C6B63]"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="profile-theme-active-pill"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="absolute inset-0 bg-[#0D4F3C] rounded-full shadow-xs"
                />
              )}
              <span className="relative z-10 inline-flex items-center gap-1">
                {mode === "light" ? (
                  <Sun className="w-3 h-3" />
                ) : (
                  <Moon className="w-3 h-3" />
                )}
                <span>{mode === "light" ? "Light" : "Dark"}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}