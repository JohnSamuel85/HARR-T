import { Product } from "./types";

export interface ProducePalette {
  id: string;
  label: string;
  /** Primary deep botanical tone (used for buttons, active borders, price) */
  primary: string;
  /** Secondary mid tone for gradients and glow */
  secondary: string;
  /** Soft pastel/warm highlight for chips and radial bloom */
  tint: string;
  /** Text color on primary surface */
  onPrimary: string;
  /** Subtle ambient mesh background for the chromatic modal canvas */
  ambientCanvasLight: string;
  ambientCanvasDark: string;
  /** Radial bloom gradient behind the 3D produce visual */
  bloomGradient: string;
  /** Subtle glass stage surface inside the studio modal */
  stageBgLight: string;
  stageBgDark: string;
  /** Subtle card tint on storefront grid */
  cardGlow: string;
  /** Active border color */
  borderAccent: string;
  /** Primary CTA gradient */
  ctaGradient: string;
  /** Drop shadow tint */
  shadowColor: string;
  /** Short editorial origin tag */
  originTag: string;
}

const PALETTES: Record<string, ProducePalette> = {
  onion: {
    id: "onion",
    label: "Burgundy & Shallot Rose",
    primary: "#7E2252",
    secondary: "#5B1330",
    tint: "#F7E6EE",
    onPrimary: "#FFFFFF",
    ambientCanvasLight:
      "radial-gradient(circle at 18% 22%, rgba(126, 34, 82, 0.24) 0%, transparent 48%), radial-gradient(circle at 82% 18%, rgba(91, 19, 48, 0.20) 0%, transparent 44%), radial-gradient(circle at 52% 82%, rgba(212, 118, 146, 0.22) 0%, transparent 52%), linear-gradient(135deg, #FBF9F5 0%, #F7EFF3 50%, #F3E6EC 100%)",
    ambientCanvasDark:
      "radial-gradient(circle at 20% 20%, rgba(157, 45, 102, 0.34) 0%, transparent 52%), radial-gradient(circle at 80% 78%, rgba(91, 19, 48, 0.42) 0%, transparent 54%), linear-gradient(135deg, #14080E 0%, #1F0D16 55%, #12070C 100%)",
    bloomGradient:
      "radial-gradient(circle at 50% 50%, rgba(126, 34, 82, 0.34) 0%, rgba(91, 19, 48, 0.18) 38%, rgba(224, 142, 168, 0.14) 64%, transparent 78%)",
    stageBgLight:
      "linear-gradient(155deg, rgba(255, 252, 250, 0.80) 0%, rgba(247, 236, 241, 0.65) 100%)",
    stageBgDark:
      "linear-gradient(155deg, rgba(42, 16, 30, 0.86) 0%, rgba(25, 10, 18, 0.92) 100%)",
    cardGlow: "rgba(126, 34, 82, 0.12)",
    borderAccent: "#7E2252",
    ctaGradient: "linear-gradient(135deg, #5B1330 0%, #7E2252 55%, #93001C 100%)",
    shadowColor: "rgba(91, 19, 48, 0.34)",
    originTag: "Morning Mandi • Nasik Red",
  },
  tomato: {
    id: "tomato",
    label: "Sun-Ripened Vermilion",
    primary: "#B91C1C",
    secondary: "#7F1D1D",
    tint: "#FEECEC",
    onPrimary: "#FFFFFF",
    ambientCanvasLight:
      "radial-gradient(circle at 20% 20%, rgba(220, 38, 38, 0.18) 0%, transparent 48%), radial-gradient(circle at 82% 20%, rgba(185, 28, 28, 0.16) 0%, transparent 45%), radial-gradient(circle at 52% 84%, rgba(251, 146, 60, 0.16) 0%, transparent 52%), linear-gradient(135deg, #FBF9F5 0%, #FDF2F0 52%, #FCE8E6 100%)",
    ambientCanvasDark:
      "radial-gradient(circle at 20% 20%, rgba(220, 38, 38, 0.26) 0%, transparent 52%), radial-gradient(circle at 80% 78%, rgba(127, 29, 29, 0.38) 0%, transparent 54%), linear-gradient(135deg, #160A09 0%, #24100E 55%, #120807 100%)",
    bloomGradient:
      "radial-gradient(circle at 50% 50%, rgba(220, 38, 38, 0.3) 0%, rgba(185, 28, 28, 0.15) 40%, rgba(253, 186, 116, 0.14) 65%, transparent 78%)",
    stageBgLight:
      "linear-gradient(155deg, rgba(255, 252, 250, 0.82) 0%, rgba(254, 236, 235, 0.68) 100%)",
    stageBgDark:
      "linear-gradient(155deg, rgba(46, 17, 15, 0.86) 0%, rgba(28, 10, 9, 0.92) 100%)",
    cardGlow: "rgba(220, 38, 38, 0.11)",
    borderAccent: "#B91C1C",
    ctaGradient: "linear-gradient(135deg, #7F1D1D 0%, #B91C1C 55%, #DC2626 100%)",
    shadowColor: "rgba(185, 28, 28, 0.32)",
    originTag: "Morning Mandi • Vine Country",
  },
  beetroot: {
    id: "beetroot",
    label: "Ruby Crimson Earth",
    primary: "#9D174D",
    secondary: "#6B0F3A",
    tint: "#FCE7F3",
    onPrimary: "#FFFFFF",
    ambientCanvasLight:
      "radial-gradient(circle at 18% 24%, rgba(190, 24, 93, 0.22) 0%, transparent 48%), radial-gradient(circle at 82% 18%, rgba(131, 24, 67, 0.18) 0%, transparent 44%), radial-gradient(circle at 50% 82%, rgba(244, 114, 182, 0.18) 0%, transparent 52%), linear-gradient(135deg, #FBF9F5 0%, #FAF0F5 50%, #F7E4EE 100%)",
    ambientCanvasDark:
      "radial-gradient(circle at 20% 20%, rgba(190, 24, 93, 0.32) 0%, transparent 52%), radial-gradient(circle at 80% 78%, rgba(107, 15, 58, 0.4) 0%, transparent 54%), linear-gradient(135deg, #160810 0%, #240D19 55%, #12060D 100%)",
    bloomGradient:
      "radial-gradient(circle at 50% 50%, rgba(190, 24, 93, 0.34) 0%, rgba(131, 24, 67, 0.18) 40%, rgba(244, 114, 182, 0.14) 65%, transparent 78%)",
    stageBgLight:
      "linear-gradient(155deg, rgba(255, 252, 250, 0.82) 0%, rgba(252, 231, 243, 0.65) 100%)",
    stageBgDark:
      "linear-gradient(155deg, rgba(48, 14, 31, 0.86) 0%, rgba(26, 8, 17, 0.92) 100%)",
    cardGlow: "rgba(157, 23, 77, 0.12)",
    borderAccent: "#9D174D",
    ctaGradient: "linear-gradient(135deg, #6B0F3A 0%, #9D174D 55%, #BE185D 100%)",
    shadowColor: "rgba(157, 23, 77, 0.34)",
    originTag: "Morning Mandi • Ruby Root",
  },
  carrot: {
    id: "carrot",
    label: "Saffron & Crisp Apricot",
    primary: "#C2410C",
    secondary: "#9A3412",
    tint: "#FFEDD5",
    onPrimary: "#FFFFFF",
    ambientCanvasLight:
      "radial-gradient(circle at 18% 22%, rgba(234, 88, 12, 0.2) 0%, transparent 48%), radial-gradient(circle at 82% 20%, rgba(194, 65, 12, 0.16) 0%, transparent 44%), radial-gradient(circle at 52% 84%, rgba(251, 191, 36, 0.2) 0%, transparent 52%), linear-gradient(135deg, #FBF9F5 0%, #FDF4EB 50%, #FCEAD9 100%)",
    ambientCanvasDark:
      "radial-gradient(circle at 20% 20%, rgba(234, 88, 12, 0.26) 0%, transparent 52%), radial-gradient(circle at 80% 78%, rgba(124, 45, 18, 0.36) 0%, transparent 54%), linear-gradient(135deg, #160D07 0%, #24160C 55%, #120A05 100%)",
    bloomGradient:
      "radial-gradient(circle at 50% 50%, rgba(234, 88, 12, 0.32) 0%, rgba(194, 65, 12, 0.16) 40%, rgba(253, 186, 116, 0.18) 65%, transparent 78%)",
    stageBgLight:
      "linear-gradient(155deg, rgba(255, 252, 250, 0.82) 0%, rgba(255, 237, 213, 0.68) 100%)",
    stageBgDark:
      "linear-gradient(155deg, rgba(48, 24, 10, 0.86) 0%, rgba(28, 14, 6, 0.92) 100%)",
    cardGlow: "rgba(234, 88, 12, 0.12)",
    borderAccent: "#C2410C",
    ctaGradient: "linear-gradient(135deg, #9A3412 0%, #C2410C 55%, #EA580C 100%)",
    shadowColor: "rgba(194, 65, 12, 0.32)",
    originTag: "Morning Mandi • Sweet Ooty",
  },
  garlic: {
    id: "garlic",
    label: "Warm Ivory & Gold",
    primary: "#92400E",
    secondary: "#78350F",
    tint: "#FEF3C7",
    onPrimary: "#FFFFFF",
    ambientCanvasLight:
      "radial-gradient(circle at 18% 22%, rgba(217, 119, 6, 0.16) 0%, transparent 48%), radial-gradient(circle at 82% 18%, rgba(146, 64, 14, 0.14) 0%, transparent 44%), radial-gradient(circle at 52% 82%, rgba(253, 230, 138, 0.28) 0%, transparent 52%), linear-gradient(135deg, #FBF9F5 0%, #FAF5E8 50%, #F7EEDB 100%)",
    ambientCanvasDark:
      "radial-gradient(circle at 20% 20%, rgba(217, 119, 6, 0.22) 0%, transparent 52%), radial-gradient(circle at 80% 78%, rgba(120, 53, 15, 0.34) 0%, transparent 54%), linear-gradient(135deg, #151109 0%, #221B0E 55%, #110E07 100%)",
    bloomGradient:
      "radial-gradient(circle at 50% 50%, rgba(217, 119, 6, 0.26) 0%, rgba(253, 230, 138, 0.24) 45%, transparent 78%)",
    stageBgLight:
      "linear-gradient(155deg, rgba(255, 253, 248, 0.85) 0%, rgba(254, 243, 199, 0.6) 100%)",
    stageBgDark:
      "linear-gradient(155deg, rgba(44, 34, 14, 0.86) 0%, rgba(25, 19, 8, 0.92) 100%)",
    cardGlow: "rgba(217, 119, 6, 0.1)",
    borderAccent: "#B45309",
    ctaGradient: "linear-gradient(135deg, #78350F 0%, #92400E 55%, #B45309 100%)",
    shadowColor: "rgba(146, 64, 14, 0.28)",
    originTag: "Morning Mandi • Aromatic Cloves",
  },
  brinjal: {
    id: "brinjal",
    label: "Aubergine Velvet",
    primary: "#5B21B6",
    secondary: "#4C1D95",
    tint: "#EDE9FE",
    onPrimary: "#FFFFFF",
    ambientCanvasLight:
      "radial-gradient(circle at 18% 22%, rgba(109, 40, 217, 0.2) 0%, transparent 48%), radial-gradient(circle at 82% 18%, rgba(76, 29, 149, 0.16) 0%, transparent 44%), radial-gradient(circle at 52% 82%, rgba(196, 181, 253, 0.24) 0%, transparent 52%), linear-gradient(135deg, #FBF9F5 0%, #F4F0FA 50%, #ECE5F7 100%)",
    ambientCanvasDark:
      "radial-gradient(circle at 20% 20%, rgba(109, 40, 217, 0.28) 0%, transparent 52%), radial-gradient(circle at 80% 78%, rgba(76, 29, 149, 0.36) 0%, transparent 54%), linear-gradient(135deg, #100B18 0%, #1B122A 55%, #0D0814 100%)",
    bloomGradient:
      "radial-gradient(circle at 50% 50%, rgba(109, 40, 217, 0.28) 0%, rgba(196, 181, 253, 0.2) 45%, transparent 78%)",
    stageBgLight:
      "linear-gradient(155deg, rgba(255, 252, 255, 0.82) 0%, rgba(237, 233, 254, 0.65) 100%)",
    stageBgDark:
      "linear-gradient(155deg, rgba(32, 20, 54, 0.86) 0%, rgba(18, 11, 32, 0.92) 100%)",
    cardGlow: "rgba(109, 40, 217, 0.11)",
    borderAccent: "#5B21B6",
    ctaGradient: "linear-gradient(135deg, #4C1D95 0%, #5B21B6 55%, #6D28D9 100%)",
    shadowColor: "rgba(91, 33, 182, 0.32)",
    originTag: "Morning Mandi • Tender Gloss",
  },
  greens: {
    id: "greens",
    label: "Botanical Jade & Lime",
    primary: "#0D4F3C",
    secondary: "#072A20",
    tint: "#ECFCCB",
    onPrimary: "#D9F99D",
    ambientCanvasLight:
      "radial-gradient(circle at 18% 22%, rgba(13, 79, 60, 0.18) 0%, transparent 48%), radial-gradient(circle at 82% 18%, rgba(21, 128, 61, 0.15) 0%, transparent 44%), radial-gradient(circle at 52% 82%, rgba(217, 249, 157, 0.34) 0%, transparent 52%), linear-gradient(135deg, #FBF9F5 0%, #F1F7F4 50%, #E7F2EC 100%)",
    ambientCanvasDark:
      "radial-gradient(circle at 20% 20%, rgba(21, 128, 61, 0.26) 0%, transparent 52%), radial-gradient(circle at 80% 78%, rgba(13, 79, 60, 0.38) 0%, transparent 54%), linear-gradient(135deg, #07130E 0%, #0D221A 55%, #06100C 100%)",
    bloomGradient:
      "radial-gradient(circle at 50% 50%, rgba(21, 128, 61, 0.28) 0%, rgba(217, 249, 157, 0.22) 44%, transparent 78%)",
    stageBgLight:
      "linear-gradient(155deg, rgba(255, 255, 255, 0.84) 0%, rgba(235, 246, 239, 0.68) 100%)",
    stageBgDark:
      "linear-gradient(155deg, rgba(16, 40, 30, 0.88) 0%, rgba(10, 24, 18, 0.94) 100%)",
    cardGlow: "rgba(13, 79, 60, 0.1)",
    borderAccent: "#0D4F3C",
    ctaGradient: "linear-gradient(135deg, #072A20 0%, #0D4F3C 60%, #15803D 100%)",
    shadowColor: "rgba(13, 79, 60, 0.32)",
    originTag: "Morning Mandi • Crisp Harvest",
  },
};

export function getProducePalette(productOrName: Product | string): ProducePalette {
  const raw =
    typeof productOrName === "string"
      ? productOrName
      : `${productOrName.name_en} ${productOrName.name_local}`;
  const n = (raw || "").toLowerCase();

  if (n.includes("onion") || n.includes("pyaaz") || n.includes("ullipaya")) {
    return PALETTES.onion;
  }
  if (n.includes("tomato") || n.includes("tamatar") || n.includes("tamata")) {
    return PALETTES.tomato;
  }
  if (n.includes("beet")) {
    return PALETTES.beetroot;
  }
  if (n.includes("carrot") || n.includes("gajar")) {
    return PALETTES.carrot;
  }
  if (
    n.includes("garlic") ||
    n.includes("lehsun") ||
    n.includes("vellulli") ||
    n.includes("potato") ||
    n.includes("aloo") ||
    n.includes("dumpa") ||
    n.includes("ginger") ||
    n.includes("adrak") ||
    n.includes("allam")
  ) {
    return PALETTES.garlic;
  }
  if (n.includes("brinjal") || n.includes("eggplant") || n.includes("baingan") || n.includes("vankaya")) {
    return PALETTES.brinjal;
  }
  return PALETTES.greens;
}
