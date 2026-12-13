import Link from "next/link";
import {
  IconCleaverSlice,
  IconRoDrop,
  IconFreshShield,
  IconExpressTimer,
  IconChevronLeft,
} from "@/components/PrepitIcons";

export const metadata = {
  title: "Our Kitchen & Hygiene Standards - Prepit",
  description:
    "How Prepit sources morning mandi vegetables, rinses them in 3-stage RO water, and chops only after you order.",
};

export default function AboutPage() {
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
            Prepit Kitchen Standards
          </span>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 pt-6 space-y-5">
        <div className="prepit-glass-card rounded-[28px] p-5 sm:p-8">
          <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider bg-[#ECFCCB] text-[#0D4F3C] border border-[#BEF264] px-3 py-1 rounded-full">
            Zero-Pre-Chopping Policy
          </span>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[#141C18] mt-3 leading-tight tracking-tight">
            Why We Never Chop Vegetables Before You Order
          </h1>
          <p className="text-sm text-[#5C6B63] mt-2 leading-relaxed">
            Pre-cut packets sitting in cold display racks lose crispness, leak moisture, and oxidize within hours. At Prepit, every vegetable stays whole until your order appears on our kitchen prep screen.
          </p>

          <div className="mt-6 space-y-4 pt-5 border-t border-[#E6E2D8]">
            <div className="flex items-start gap-3.5">
              <span className="w-10 h-10 rounded-2xl bg-[#F1F7F4] border border-[#D4E7DD] text-[#0D4F3C] flex items-center justify-center shrink-0">
                <IconExpressTimer className="w-5 h-5" />
              </span>
              <div>
                <h2 className="font-display font-extrabold text-sm text-[#141C18]">
                  1. 5:30 AM Morning Mandi Sourcing
                </h2>
                <p className="text-xs text-[#5C6B63] mt-0.5 leading-relaxed">
                  We procure daily batches directly from Hyderabad wholesale mandi arrivals each morning, no multi-day warehouse storage.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <span className="w-10 h-10 rounded-2xl bg-[#F1F7F4] border border-[#D4E7DD] text-[#0D4F3C] flex items-center justify-center shrink-0">
                <IconRoDrop className="w-5 h-5" />
              </span>
              <div>
                <h2 className="font-display font-extrabold text-sm text-[#141C18]">
                  2. 3-Stage RO Water Wash &amp; Spin Dry
                </h2>
                <p className="text-xs text-[#5C6B63] mt-0.5 leading-relaxed">
                  Before a knife touches any vegetable, it goes through a sediment pre-wash, a purified RO water rinse, and a food-grade spinner so okra (bhindi) and greens arrive dry and non-sticky.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <span className="w-10 h-10 rounded-2xl bg-[#F1F7F4] border border-[#D4E7DD] text-[#0D4F3C] flex items-center justify-center shrink-0">
                <IconCleaverSlice className="w-5 h-5" />
              </span>
              <div>
                <h2 className="font-display font-extrabold text-sm text-[#141C18]">
                  3. Custom Cut Styles on Stainless-Steel Tables
                </h2>
                <p className="text-xs text-[#5C6B63] mt-0.5 leading-relaxed">
                  Choose Fine Chop for tadka, Slices for stir-fry, Medium Cubes for sambar and curries, or Whole. Every batch is sealed in food-grade pouches immediately after cutting.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <span className="w-10 h-10 rounded-2xl bg-[#F1F7F4] border border-[#D4E7DD] text-[#0D4F3C] flex items-center justify-center shrink-0">
                <IconFreshShield className="w-5 h-5" />
              </span>
              <div>
                <h2 className="font-display font-extrabold text-sm text-[#141C18]">
                  4. Instant Replacement Guarantee
                </h2>
                <p className="text-xs text-[#5C6B63] mt-0.5 leading-relaxed">
                  If any pack does not match your cut style or freshness expectations, tap the support headset on the home screen to raise a ticket (`CMP-XXXX`) for immediate resolution.
                </p>
              </div>
            </div>
          </div>
        </div>

        <footer className="text-center text-xs text-[#5C6B63] space-x-4 pt-2">
          <Link href="/" className="font-extrabold text-[#0D4F3C] underline">
            Order Fresh Cuts
          </Link>
          <Link href="/pricing" className="font-extrabold text-[#0D4F3C] underline">
            Rates &amp; Weight Guide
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
