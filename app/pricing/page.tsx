import Link from "next/link";
import { IconChevronLeft, IconScaleNet } from "@/components/PrepitIcons";

export const metadata = {
  title: "Rates, Net Weight & Cutting Guide - Prepit",
  description:
    "Transparent pricing formula for Prepit vegetables: morning mandi base rates, flat cutting fee, and serving size guide.",
};

const PORTION_GUIDE = [
  {
    pack: "250g Pack",
    bestFor: "1–2 People (1 Meal)",
    example: "1 bowl bhindi fry or sambar base",
  },
  {
    pack: "500g Pack",
    bestFor: "Family of 3–4",
    example: "Full kadhai sabzi or curry batch",
  },
  {
    pack: "1 kg Pack",
    bestFor: "Batch Prep / 2–3 Meals",
    example: "Weekly onion-tomato masala base",
  },
];

export default function PricingPage() {
  return (
    <div className="min-h-screen prepit-ambient-canvas text-[#141C18] pb-16">
      <header className="sticky top-0 z-30 bg-[#FBF9F5]/80 backdrop-blur-xl border-b border-white/85 px-4 py-3.5 shadow-[0_8px_24px_-14px_rgba(7,42,32,0.12)]">
        <div className="max-w-3xl mx-auto flex items-center justify-between">
          <Link
            href="/"
            className="prepit-glass-pill inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0D4F3C] px-3.5 py-2 rounded-full hover:bg-white transition-colors"
          >
            <IconChevronLeft className="w-3.5 h-3.5" />
            <span>Back to Atelier</span>
          </Link>
          <span className="font-display font-extrabold text-sm tracking-tight text-[#141C18]">
            Rates &amp; Weight Guide
          </span>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 pt-6 space-y-5">
        <div className="prepit-glass-card rounded-[28px] p-5 sm:p-8">
          <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider bg-[#ECFCCB] text-[#0D4F3C] border border-[#BEF264] px-3 py-1 rounded-full">
            <IconScaleNet className="w-3.5 h-3.5" />
            <span>Honest Net-Weight Math</span>
          </span>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[#141C18] mt-3 leading-tight tracking-tight">
            How Every Pack Is Weighed and Priced
          </h1>
          <p className="text-sm text-[#5C6B63] mt-2 leading-relaxed">
            When you buy 500g of raw onions, carrots, or ridge gourd in a market, 12% to 18% of that weight goes straight into the bin as peels, crowns, and stems. On Prepit, we weigh your pack <strong>after</strong> peeling and trimming.
          </p>

          <div className="mt-5 bg-[#F1F7F4]/90 border border-[#D4E7DD] rounded-2xl p-4 space-y-2 text-xs">
            <p className="font-display font-extrabold text-sm text-[#0D4F3C]">
              Simple Price Formula
            </p>
            <p className="text-[#141C18] font-semibold">
              Pack Total = Morning Mandi Base Price + Flat Cutting Charge
            </p>
            <ul className="space-y-1 text-[#5C6B63] list-disc pl-4">
              <li>
                <strong className="text-[#141C18]">Whole Vegetables:</strong> Minimal cutting fee, pay only the daily mandi rate.
              </li>
              <li>
                <strong className="text-[#141C18]">Chopped / Sliced / Peeled:</strong> Small flat prep charge per 250g shown right inside the cut selector before you add to cart.
              </li>
              <li>
                <strong className="text-[#141C18]">Doorstep Delivery:</strong> Free above the cart minimum shown in your basket (₹20 flat fee on smaller top-up orders).
              </li>
            </ul>
          </div>

          <div className="mt-6">
            <h2 className="font-display font-extrabold text-base text-[#141C18] mb-2.5">
              Which Pack Weight Should You Pick?
            </h2>
            <div className="rounded-2xl border border-[#E6E2D8] divide-y divide-[#F0ECE3] overflow-hidden bg-white/75">
              {PORTION_GUIDE.map((row) => (
                <div
                  key={row.pack}
                  className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs"
                >
                  <div>
                    <span className="font-display font-extrabold text-[#0D4F3C] text-sm tabular-nums">
                      {row.pack}
                    </span>
                    <span className="ml-2 font-bold text-[#141C18]">
                      • {row.bestFor}
                    </span>
                  </div>
                  <span className="text-[#5C6B63] font-medium">
                    {row.example}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <footer className="text-center text-xs text-[#5C6B63] space-x-4 pt-2">
          <Link href="/" className="font-extrabold text-[#0D4F3C] underline">
            Order Fresh Cuts
          </Link>
          <Link href="/about" className="font-extrabold text-[#0D4F3C] underline">
            Our Kitchen &amp; Hygiene
          </Link>
          <a
            href="https://github.com/Mavraiken/Prepit"
            target="_blank"
            rel="noreferrer"
            className="font-bold hover:text-[#141C18]"
          >
            GitHub
          </a>
        </footer>
      </main>
    </div>
  );
}
