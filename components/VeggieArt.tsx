"use client";

import { useId } from "react";

type VeggieKind =
  | "tomato"
  | "onion"
  | "garlic"
  | "carrot"
  | "okra"
  | "ridge_gourd"
  | "bottle_gourd"
  | "potato"
  | "ginger"
  | "greens"
  | "capsicum"
  | "beetroot"
  | "mixed";

function resolveVeggieKind(rawName: string): VeggieKind {
  const n = (rawName || "").toLowerCase();
  if (n.includes("tomato") || n.includes("tamatar")) return "tomato";
  if (n.includes("onion") || n.includes("pyaaz") || n.includes("ullipaya")) return "onion";
  if (n.includes("garlic") || n.includes("lehsun") || n.includes("vellulli")) return "garlic";
  if (n.includes("carrot") || n.includes("gajar")) return "carrot";
  if (
    n.includes("lady finger") ||
    n.includes("ladyfinger") ||
    n.includes("okra") ||
    n.includes("bhindi") ||
    n.includes("bendakaya")
  ) {
    return "okra";
  }
  if (n.includes("ridge") || n.includes("turai") || n.includes("beerakaya")) {
    return "ridge_gourd";
  }
  if (n.includes("bottle") || n.includes("lauki") || n.includes("sorakaya")) {
    return "bottle_gourd";
  }
  if (n.includes("potato") || n.includes("aloo") || n.includes("dumpa")) return "potato";
  if (n.includes("ginger") || n.includes("adrak") || n.includes("allam")) return "ginger";
  if (
    n.includes("coriander") ||
    n.includes("curry") ||
    n.includes("mint") ||
    n.includes("palak") ||
    n.includes("spinach") ||
    n.includes("kothimeera")
  ) {
    return "greens";
  }
  if (n.includes("capsicum") || n.includes("pepper") || n.includes("shimla")) {
    return "capsicum";
  }
  if (n.includes("beet")) return "beetroot";
  return "mixed";
}

export function VeggieIllustration({
  name,
  className = "w-16 h-16",
}: {
  name: string;
  className?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const kind = resolveVeggieKind(name);

  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label={name}
    >
      <defs>
        {/* Ground Contact Shadow */}
        <radialGradient id={`${uid}-shadow`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#0D4F3C" stopOpacity="0.24" />
          <stop offset="70%" stopColor="#0D4F3C" stopOpacity="0.08" />
          <stop offset="100%" stopColor="#0D4F3C" stopOpacity="0" />
        </radialGradient>

        {/* Tomato 3D Sphere */}
        <radialGradient id={`${uid}-tomato`} cx="35%" cy="30%" r="68%">
          <stop offset="0%" stopColor="#FF8A75" />
          <stop offset="32%" stopColor="#EF4444" />
          <stop offset="78%" stopColor="#B91C1C" />
          <stop offset="100%" stopColor="#7F1D1D" />
        </radialGradient>

        {/* Red Onion 3D Bulb */}
        <radialGradient id={`${uid}-onion`} cx="36%" cy="32%" r="68%">
          <stop offset="0%" stopColor="#F5D0FE" />
          <stop offset="30%" stopColor="#C026D3" />
          <stop offset="75%" stopColor="#701A75" />
          <stop offset="100%" stopColor="#4A044E" />
        </radialGradient>

        {/* Garlic 3D Clove */}
        <radialGradient id={`${uid}-garlic`} cx="36%" cy="28%" r="70%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="50%" stopColor="#FEF9C3" />
          <stop offset="88%" stopColor="#FDE68A" />
          <stop offset="100%" stopColor="#D97706" />
        </radialGradient>

        {/* Carrot 3D Body */}
        <linearGradient id={`${uid}-carrot`} x1="25%" y1="20%" x2="80%" y2="85%">
          <stop offset="0%" stopColor="#FDBA74" />
          <stop offset="35%" stopColor="#F97316" />
          <stop offset="80%" stopColor="#C2410C" />
          <stop offset="100%" stopColor="#7C2D12" />
        </linearGradient>

        {/* Fresh Emerald / Okra / Gourd */}
        <linearGradient id={`${uid}-emerald`} x1="20%" y1="15%" x2="85%" y2="85%">
          <stop offset="0%" stopColor="#BEF264" />
          <stop offset="38%" stopColor="#22C55E" />
          <stop offset="82%" stopColor="#15803D" />
          <stop offset="100%" stopColor="#0D4F3C" />
        </linearGradient>

        {/* Bottle Gourd Light Sage */}
        <linearGradient id={`${uid}-sage`} x1="25%" y1="15%" x2="80%" y2="85%">
          <stop offset="0%" stopColor="#ECFCCB" />
          <stop offset="45%" stopColor="#84CC16" />
          <stop offset="88%" stopColor="#4D7C0F" />
          <stop offset="100%" stopColor="#365314" />
        </linearGradient>

        {/* Potato / Ginger Warm Earth */}
        <radialGradient id={`${uid}-earth`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#FEF3C7" />
          <stop offset="45%" stopColor="#D97706" />
          <stop offset="88%" stopColor="#92400E" />
          <stop offset="100%" stopColor="#78350F" />
        </radialGradient>

        {/* Beetroot Deep Ruby */}
        <radialGradient id={`${uid}-beet`} cx="35%" cy="30%" r="68%">
          <stop offset="0%" stopColor="#F472B6" />
          <stop offset="40%" stopColor="#BE185D" />
          <stop offset="85%" stopColor="#831843" />
          <stop offset="100%" stopColor="#500724" />
        </radialGradient>

        {/* Leafy Stem */}
        <linearGradient id={`${uid}-leaf`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#86EFAC" />
          <stop offset="55%" stopColor="#16A34A" />
          <stop offset="100%" stopColor="#0D4F3C" />
        </linearGradient>
      </defs>

      {/* Soft Studio Contact Shadow */}
      <ellipse cx="60" cy="103" rx="36" ry="7.5" fill={`url(#${uid}-shadow)`} />

      {kind === "tomato" && (
        <g>
          {/* Main 3D Tomato */}
          <ellipse cx="56" cy="64" rx="32" ry="29" fill={`url(#${uid}-tomato)`} />
          {/* Specular Studio Highlight */}
          <ellipse
            cx="44"
            cy="51"
            rx="9"
            ry="5"
            transform="rotate(-24 44 51)"
            fill="#FFFFFF"
            fillOpacity="0.45"
          />
          {/* Calyx Leaves */}
          <path
            d="M56 38C50 31 39 33 36 38C44 38 49 41 53 44C47 45 43 49 43 53C49 49 54 47 56 44C58 47 63 49 69 53C69 49 65 45 59 44C63 41 68 38 76 38C73 33 62 31 56 38Z"
            fill={`url(#${uid}-leaf)`}
          />
          <path
            d="M56 39V27"
            stroke="#0D4F3C"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          {/* Foreground Pre-Cut Wedge */}
          <path
            d="M66 78C74 71 88 73 94 82C89 92 74 94 66 86Z"
            fill="#FCA5A5"
            stroke="#DC2626"
            strokeWidth="2"
          />
          {/* Water Droplets */}
          <circle cx="71" cy="57" r="2.2" fill="#FFFFFF" fillOpacity="0.75" />
          <circle cx="40" cy="69" r="1.6" fill="#FFFFFF" fillOpacity="0.65" />
        </g>
      )}

      {kind === "onion" && (
        <g>
          {/* Whole 3D Red Onion */}
          <path
            d="M55 24C57 32 79 42 79 66C79 84 67 94 55 94C43 94 31 84 31 66C31 42 53 32 55 24Z"
            fill={`url(#${uid}-onion)`}
          />
          {/* Subtle Vertical Ridges */}
          <path
            d="M55 28C47 44 44 68 51 92M55 28C63 44 66 68 59 92"
            stroke="#F5D0FE"
            strokeOpacity="0.28"
            strokeWidth="1.5"
          />
          {/* Gloss Highlight */}
          <ellipse
            cx="45"
            cy="55"
            rx="6"
            ry="11"
            transform="rotate(14 45 55)"
            fill="#FFFFFF"
            fillOpacity="0.32"
          />
          {/* Sliced Half Ring Foreground */}
          <circle
            cx="77"
            cy="80"
            r="16"
            fill="#FDF4FF"
            stroke="#A21CAF"
            strokeWidth="3"
          />
          <circle
            cx="77"
            cy="80"
            r="10.5"
            fill="none"
            stroke="#D946EF"
            strokeWidth="1.8"
          />
          <circle
            cx="77"
            cy="80"
            r="5"
            fill="none"
            stroke="#E879F9"
            strokeWidth="1.5"
          />
        </g>
      )}

      {kind === "garlic" && (
        <g>
          {/* Back Clove */}
          <path
            d="M47 32C44 43 30 53 30 70C30 83 39 91 49 91C59 91 66 82 66 69C66 53 51 43 47 32Z"
            fill={`url(#${uid}-garlic)`}
            stroke="#F59E0B"
            strokeOpacity="0.35"
            strokeWidth="1.2"
          />
          {/* Front Main Peeled Clove */}
          <path
            d="M68 38C65 48 52 57 52 73C52 85 60 93 70 93C80 93 88 85 88 73C88 57 72 48 68 38Z"
            fill={`url(#${uid}-garlic)`}
            stroke="#F59E0B"
            strokeOpacity="0.4"
            strokeWidth="1.2"
          />
          {/* Specular Highlights */}
          <ellipse
            cx="63"
            cy="64"
            rx="4.2"
            ry="9"
            transform="rotate(12 63 64)"
            fill="#FFFFFF"
            fillOpacity="0.7"
          />
          <ellipse
            cx="41"
            cy="61"
            rx="3.4"
            ry="7.5"
            transform="rotate(12 41 61)"
            fill="#FFFFFF"
            fillOpacity="0.55"
          />
        </g>
      )}

      {kind === "carrot" && (
        <g>
          {/* Frilly Leaf Crown */}
          <path
            d="M78 36C82 26 91 22 97 24M80 38C88 33 97 34 101 38M76 34C75 24 80 17 85 16"
            stroke={`url(#${uid}-leaf)`}
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          {/* Tapered 3D Carrot Body */}
          <path
            d="M74 33C82 35 86 43 81 51L44 92C40 96 33 95 30 91C27 87 28 80 33 76L65 36C68 33 71 32 74 33Z"
            fill={`url(#${uid}-carrot)`}
          />
          {/* Highlight & Grooves */}
          <path
            d="M68 41L38 78"
            stroke="#FFEDD5"
            strokeOpacity="0.55"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M63 48L68 53M53 60L58 64M44 71L48 75"
            stroke="#7C2D12"
            strokeOpacity="0.35"
            strokeWidth="2"
            strokeLinecap="round"
          />
          {/* Cut Carrot Coin */}
          <circle
            cx="81"
            cy="82"
            r="11"
            fill="#FB923C"
            stroke="#C2410C"
            strokeWidth="2.5"
          />
          <circle cx="81" cy="82" r="4.5" fill="#FED7AA" />
        </g>
      )}

      {kind === "okra" && (
        <g>
          {/* Whole Pod 1 */}
          <path
            d="M68 25C73 27 75 33 73 41L56 89C54 94 49 96 46 94C43 92 43 87 45 81L58 33C60 27 64 24 68 25Z"
            fill={`url(#${uid}-emerald)`}
          />
          {/* Whole Pod 2 */}
          <path
            d="M46 31C51 32 53 38 51 45L36 86C34 91 30 93 27 91C24 89 24 84 26 79L37 38C39 32 42 30 46 31Z"
            fill={`url(#${uid}-emerald)`}
          />
          {/* Cut Okra Star Cross-Section */}
          <circle
            cx="80"
            cy="78"
            r="13"
            fill="#ECFCCB"
            stroke="#15803D"
            strokeWidth="3"
          />
          <circle cx="80" cy="73" r="1.8" fill="#15803D" />
          <circle cx="85" cy="77" r="1.8" fill="#15803D" />
          <circle cx="83" cy="83" r="1.8" fill="#15803D" />
          <circle cx="77" cy="83" r="1.8" fill="#15803D" />
          <circle cx="75" cy="77" r="1.8" fill="#15803D" />
        </g>
      )}

      {kind === "ridge_gourd" && (
        <g>
          <path
            d="M80 26C86 30 87 38 82 46L48 90C43 96 34 97 29 92C24 87 25 78 31 73L66 30C71 25 76 24 80 26Z"
            fill={`url(#${uid}-emerald)`}
          />
          <path
            d="M73 33L37 79M78 39L43 85"
            stroke="#D9F99D"
            strokeOpacity="0.45"
            strokeWidth="2"
            strokeLinecap="round"
          />
          {/* Cubed Piece */}
          <rect
            x="68"
            y="71"
            width="20"
            height="18"
            rx="4"
            fill="#ECFCCB"
            stroke="#15803D"
            strokeWidth="2.5"
          />
        </g>
      )}

      {kind === "bottle_gourd" && (
        <g>
          <path
            d="M72 25C79 27 83 35 80 44C77 53 79 62 76 74C73 87 62 95 49 93C36 91 29 80 33 68C37 56 46 51 52 40C57 30 65 23 72 25Z"
            fill={`url(#${uid}-sage)`}
          />
          <ellipse
            cx="49"
            cy="72"
            rx="7"
            ry="12"
            transform="rotate(20 49 72)"
            fill="#FFFFFF"
            fillOpacity="0.38"
          />
        </g>
      )}

      {kind === "potato" && (
        <g>
          <ellipse
            cx="54"
            cy="66"
            rx="30"
            ry="23"
            transform="rotate(-12 54 66)"
            fill={`url(#${uid}-earth)`}
          />
          <ellipse
            cx="44"
            cy="56"
            rx="9"
            ry="4.5"
            transform="rotate(-18 44 56)"
            fill="#FFFFFF"
            fillOpacity="0.35"
          />
          <circle cx="66" cy="64" r="1.6" fill="#78350F" fillOpacity="0.5" />
          <circle cx="52" cy="76" r="1.4" fill="#78350F" fillOpacity="0.45" />
          {/* Cubed Potato */}
          <rect
            x="69"
            y="70"
            width="21"
            height="19"
            rx="4"
            fill="#FEF3C7"
            stroke="#B45309"
            strokeWidth="2.2"
          />
        </g>
      )}

      {kind === "ginger" && (
        <g>
          <path
            d="M34 74C28 70 28 60 36 56C41 53 45 55 48 51C51 44 52 34 61 34C69 34 71 42 69 49C74 47 83 47 86 54C89 61 82 68 74 69C72 78 65 86 54 86C44 86 40 78 34 74Z"
            fill={`url(#${uid}-earth)`}
          />
          <path
            d="M59 40C57 46 57 52 58 58M41 62C47 61 54 62 61 64"
            stroke="#FEF3C7"
            strokeOpacity="0.45"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </g>
      )}

      {kind === "greens" && (
        <g>
          <path
            d="M58 92C58 76 52 58 40 42M58 92C60 72 68 54 80 40M58 92V32"
            stroke="#15803D"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <circle cx="58" cy="30" r="12" fill={`url(#${uid}-leaf)`} />
          <circle cx="39" cy="44" r="11" fill={`url(#${uid}-leaf)`} />
          <circle cx="79" cy="43" r="11" fill={`url(#${uid}-leaf)`} />
          <circle cx="47" cy="60" r="9.5" fill={`url(#${uid}-emerald)`} />
          <circle cx="71" cy="59" r="9.5" fill={`url(#${uid}-emerald)`} />
        </g>
      )}

      {kind === "capsicum" && (
        <g>
          <path
            d="M42 42C33 43 29 53 31 68C33 83 41 92 50 91C54 91 57 89 60 89C63 89 66 91 70 91C79 92 87 83 89 68C91 53 87 43 78 42C72 41 66 44 60 44C54 44 48 41 42 42Z"
            fill={`url(#${uid}-emerald)`}
          />
          <path
            d="M60 43C60 35 64 29 70 27"
            stroke="#0D4F3C"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <ellipse
            cx="43"
            cy="58"
            rx="4.5"
            ry="11"
            fill="#FFFFFF"
            fillOpacity="0.35"
          />
        </g>
      )}

      {kind === "beetroot" && (
        <g>
          <path
            d="M54 38C50 30 43 26 38 27M58 38C60 28 66 23 72 24M56 38V22"
            stroke={`url(#${uid}-leaf)`}
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <path
            d="M56 38C73 38 84 50 84 65C84 80 68 89 56 97C44 89 28 80 28 65C28 50 39 38 56 38Z"
            fill={`url(#${uid}-beet)`}
          />
          <ellipse
            cx="45"
            cy="55"
            rx="6"
            ry="9"
            transform="rotate(-20 45 55)"
            fill="#FFFFFF"
            fillOpacity="0.3"
          />
        </g>
      )}

      {kind === "mixed" && (
        <g>
          {/* Carrot Back */}
          <path
            d="M78 30C83 32 85 38 82 44L54 78C50 82 44 81 42 77C40 73 41 67 45 64L70 32C73 29 76 29 78 30Z"
            fill={`url(#${uid}-carrot)`}
          />
          {/* Tomato Left */}
          <circle cx="46" cy="68" r="21" fill={`url(#${uid}-tomato)`} />
          <ellipse
            cx="39"
            cy="59"
            rx="6"
            ry="3.5"
            transform="rotate(-22 39 59)"
            fill="#FFFFFF"
            fillOpacity="0.45"
          />
          {/* Fresh Leaf Accent Right */}
          <path
            d="M66 76C66 62 77 52 91 53C90 67 80 77 66 76Z"
            fill={`url(#${uid}-emerald)`}
          />
        </g>
      )}
    </svg>
  );
}