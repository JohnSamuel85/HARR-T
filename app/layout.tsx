import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Sora } from "next/font/google";
import "./globals.css";
import CustomerThemeToggle from "@/components/CustomerThemeToggle";

const sora = Sora({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-sora",
  display: "swap",
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-sans",
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  metadataBase: new URL("https://prepit-sandy.vercel.app"),
  title: "Prepit: RO-Washed & Freshly Chopped Vegetables Delivered in 45 Mins",
  description:
    "Order morning-mandi vegetables rinsed in 3-stage RO water and custom-chopped only after you place your order. Net weight measured after peeling, delivered in 45 minutes.",
  openGraph: {
    type: "website",
    siteName: "Prepit",
    url: "https://prepit-sandy.vercel.app",
    title: "Prepit: Freshly Washed & Custom-Chopped Vegetables in 45 Mins",
    description:
      "Whole mandi produce triple-washed in RO water and sliced, diced, or peeled fresh after you order. Zero shelf storage and honest net weight after peeling.",
    images: [
      {
        url: "/opengraph-image",
        width: 1200,
        height: 630,
        alt: "Prepit: Washed, Peeled & Chopped Fresh for Your Kadhai",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Prepit: RO-Washed & Freshly Chopped Vegetables in 45 Mins",
    description:
      "Morning mandi vegetables rinsed in 3-stage RO water and cut fresh after you order. Delivered to your doorstep in 45 minutes.",
    images: ["/opengraph-image"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${sora.variable} ${plusJakarta.variable}`}>
      <body className="font-sans antialiased bg-[#FBF9F5] text-[#141C18] selection:bg-[#D9F99D] selection:text-[#072A20]">
        {children}
        <CustomerThemeToggle />
      </body>
    </html>
  );
}
