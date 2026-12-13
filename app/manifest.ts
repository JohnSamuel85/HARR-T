import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Prepit - Freshly Cut Vegetables",
    short_name: "Prepit",
    description: "You cook. We prep. Freshly chopped vegetables delivered home.",
    start_url: "/",
    display: "standalone",
    background_color: "#F9FAFB",
    theme_color: "#16A34A",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}