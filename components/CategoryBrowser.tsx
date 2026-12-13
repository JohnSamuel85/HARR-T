"use client";

import { useMemo, memo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Product, CartItem } from "@/lib/types";
import { IOS_SPRING } from "@/lib/motion";
import { getProducePalette } from "@/lib/producePalette";
import { VeggieIllustration } from "./VeggieArt";
import {
  IconCleaverSlice,
  IconChevronDown,
  IconPlus,
  IconMinus,
  IconExpandShowcase,
} from "./PrepitIcons";
import { playWeightTick, playCartSnap } from "@/lib/sound";

const WEIGHT_OPTIONS = [
  { label: "250g", grams: 250 },
  { label: "500g", grams: 500 },
  { label: "1kg", grams: 1000 },
];

function CategoryBrowser({
  products,
  categories,
  activeCategory,
  onSelectCategory,
  selectedWeights,
  onSelectWeight,
  selectedCuts,
  onSelectCut,
  cart,
  onAddToCart,
  onUpdateQty,
  onOpenProduct,
  muted,
}: {
  products: Product[];
  categories: string[];
  activeCategory: string;
  onSelectCategory: (cat: string) => void;
  selectedWeights: Record<string, number>;
  onSelectWeight: (productId: string, grams: number) => void;
  selectedCuts: Record<string, string>;
  onSelectCut: (product: Product, cut: string) => void;
  cart: CartItem[];
  onAddToCart: (product: Product) => void;
  onUpdateQty: (key: string, delta: number) => void;
  onOpenProduct?: (product: Product) => void;
  muted?: boolean;
}) {
  const filteredProducts = useMemo(() => {
    if (activeCategory === "All") return products;
    return products.filter((p) => p.category === activeCategory);
  }, [products, activeCategory]);

  const getProductWeight = (productId: string) => selectedWeights[productId] || 250;
  const getProductCut = (product: Product) => {
    if (selectedCuts[product.id]) return selectedCuts[product.id];
    return product.cut_styles.find((c) => c !== "Whole") || product.cut_styles[0] || "Whole";
  };

  const calculateUnitPrice = (product: Product, grams: number, cut: string) => {
    const mult = grams / 250;
    const base = Number(product.base_price_250g) * mult;
    const cutCost = cut !== "Whole" ? Number(product.cutting_charge) * mult : 0;
    return Math.round(base + cutCost);
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-5">
      <div className="mb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#0D4F3C]">
            Atelier Catalog
          </span>
          <h1 className="font-display font-extrabold text-xl sm:text-2xl text-[#141C18] tracking-tight mt-0.5">
            Browse Categories
          </h1>
        </div>
        <p className="text-xs font-semibold text-[#5C6B63] tabular-nums">
          {filteredProducts.length} fresh items ready to prep
        </p>
      </div>

      {/* Category Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-4">
        {categories.map((cat) => {
          const isActive = activeCategory === cat;
          return (
            <motion.button
              key={cat}
              type="button"
              whileTap={{ scale: 0.94 }}
              onClick={() => {
                playWeightTick(Boolean(muted), 1.05);
                onSelectCategory(cat);
              }}
              className={`relative px-4 py-2 rounded-full text-xs font-extrabold whitespace-nowrap transition-colors ${
                isActive
                  ? "text-[#D9F99D] shadow-[0_6px_14px_-4px_rgba(13,79,60,0.4)]"
                  : "prepit-glass-pill text-[#2D3B34] hover:text-[#0D4F3C]"
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="cat-browser-pill"
                  transition={IOS_SPRING}
                  className="absolute inset-0 bg-[#0D4F3C] rounded-full"
                />
              )}
              <span className="relative z-10">{cat}</span>
            </motion.button>
          );
        })}
      </div>

      {/* Responsive 2 -> 3 -> 4 Column Frosted Product Grid (NO Framer layout prop on cards!) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-5">
        {filteredProducts.map((product) => {
          const grams = getProductWeight(product.id);
          const cut = getProductCut(product);
          const price = calculateUnitPrice(product, grams, cut);
          const activeKey = `${product.id}_${grams}_${cut}`;
          const existingCartItem = cart.find((item) => item.key === activeKey);
          const palette = getProducePalette(product);

          return (
            <article
              key={product.id}
              className="group prepit-glass-card prepit-card-3d rounded-[20px] sm:rounded-[24px] p-2.5 sm:p-3.5 flex flex-col justify-between"
            >
              <div>
                <button
                  type="button"
                  onClick={() => onOpenProduct?.(product)}
                  aria-label={`Inspect ${product.name_en} details`}
                  className="relative aspect-[4/3] w-full rounded-2xl border border-white/80 flex items-center justify-center overflow-hidden mb-2.5 cursor-pointer text-left"
                  style={{
                    background: `radial-gradient(circle at 50% 45%, ${palette.cardGlow}, rgba(241, 247, 244, 0.85))`,
                  }}
                >
                  <div className="absolute bottom-2.5 w-20 h-3 rounded-full bg-[#0D4F3C]/10 blur-[2px]" />
                  {product.image_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={product.image_url}
                      alt={product.name_en}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  ) : (
                    <VeggieIllustration
                      name={product.name_en}
                      className="w-20 h-20 sm:w-24 sm:h-24 group-hover:scale-110 transition-transform duration-500"
                    />
                  )}
                  <span className="absolute top-2 right-2 w-7 h-7 rounded-full bg-white/85 backdrop-blur-md text-[#141C18] opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center shadow-xs">
                    <IconExpandShowcase className="w-3.5 h-3.5" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenProduct?.(product)}
                  className="w-full text-left group/title"
                >
                  <h3 className="font-display font-extrabold text-[15px] text-[#141C18] group-hover/title:text-[#0D4F3C] leading-snug line-clamp-1 tracking-tight transition-colors">
                    {product.name_en}
                  </h3>
                  <p className="text-[11px] font-medium text-[#5C6B63] line-clamp-1">
                    {product.name_local}
                  </p>
                </button>

                <div className="grid grid-cols-3 gap-1 mt-2.5 bg-[#FBF9F5]/85 p-1 rounded-full border border-[#E6E2D8]">
                  {WEIGHT_OPTIONS.map((w) => {
                    const isSelected = grams === w.grams;
                    return (
                      <motion.button
                        type="button"
                        key={w.grams}
                        whileTap={{ scale: 0.94 }}
                        onClick={() => {
                          playWeightTick(Boolean(muted), w.grams === 250 ? 0.95 : w.grams === 500 ? 1.05 : 1.15);
                          onSelectWeight(product.id, w.grams);
                        }}
                        className={`relative py-1 rounded-full text-[10px] sm:text-[11px] font-extrabold transition-colors tabular-nums ${
                          isSelected ? "text-[#D9F99D]" : "text-[#5C6B63] hover:text-[#141C18]"
                        }`}
                      >
                        {isSelected && (
                          <motion.span
                            layoutId={`cat-weight-${product.id}`}
                            transition={IOS_SPRING}
                            className="absolute inset-0 bg-[#0D4F3C] rounded-full shadow-xs"
                          />
                        )}
                        <span className="relative z-10">{w.label}</span>
                      </motion.button>
                    );
                  })}
                </div>

                <div className="relative mt-2">
                  <IconCleaverSlice className="w-3.5 h-3.5 text-[#0D4F3C] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    value={cut}
                    onChange={(e) => onSelectCut(product, e.target.value)}
                    aria-label={`Select cut style for ${product.name_en}`}
                    className="w-full appearance-none bg-[#FBF9F5]/90 hover:bg-[#F1F7F4]/70 border border-[#DCE3DD] rounded-xl pl-7 pr-7 py-1.5 text-[11px] font-bold text-[#141C18] focus:outline-none focus:border-[#0D4F3C] transition-colors cursor-pointer"
                  >
                    {product.cut_styles.map((style) => (
                      <option key={style} value={style}>
                        {style}
                        {style !== "Whole" && Number(product.cutting_charge) > 0
                          ? ` (+₹${Math.round(Number(product.cutting_charge) * (grams / 250))})`
                          : ""}
                      </option>
                    ))}
                  </select>
                  <IconChevronDown className="w-3.5 h-3.5 text-[#5C6B63] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              <div className="mt-3 pt-2.5 border-t border-[#F0ECE3] flex items-center justify-between gap-1.5 sm:gap-2">
                <div>
                  <span className="font-display font-extrabold text-sm sm:text-base text-[#141C18] tabular-nums tracking-tight">
                    ₹{price}
                  </span>
                  <span className="block text-[10px] font-semibold text-[#5C6B63]">
                    {grams >= 1000 ? "1 kg" : `${grams}g`}
                  </span>
                </div>

                <AnimatePresence mode="wait" initial={false}>
                  {existingCartItem ? (
                    <motion.div
                      key="stepper"
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.9 }}
                      transition={IOS_SPRING}
                      className="inline-flex items-center bg-[#0D4F3C] text-white rounded-full overflow-hidden shadow-[0_6px_14px_-4px_rgba(13,79,60,0.45)] tabular-nums"
                    >
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.85 }}
                        onClick={() => {
                          playCartSnap(Boolean(muted), false);
                          onUpdateQty(activeKey, -1);
                        }}
                        aria-label="Decrease quantity"
                        className="px-2 sm:px-2.5 py-1.5 sm:py-2 hover:bg-[#072A20] transition-colors"
                      >
                        <IconMinus className="w-3.5 h-3.5" />
                      </motion.button>
                      <span className="px-1 sm:px-1.5 text-xs font-extrabold text-[#D9F99D]">
                        {existingCartItem.quantity}
                      </span>
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.85 }}
                        onClick={() => {
                          playCartSnap(Boolean(muted), true);
                          onUpdateQty(activeKey, 1);
                        }}
                        aria-label="Increase quantity"
                        className="px-2 sm:px-2.5 py-1.5 sm:py-2 hover:bg-[#072A20] transition-colors"
                      >
                        <IconPlus className="w-3.5 h-3.5" />
                      </motion.button>
                    </motion.div>
                  ) : (
                    <motion.button
                      key="add-btn"
                      type="button"
                      initial={{ opacity: 0, scale: 0.92 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.92 }}
                      whileTap={{ scale: 0.92 }}
                      transition={IOS_SPRING}
                      onClick={() => onAddToCart(product)}
                      className="bg-[#0D4F3C] hover:bg-[#072A20] text-[#D9F99D] font-extrabold text-xs px-3 sm:px-4 py-1.5 sm:py-2 rounded-full shadow-[0_6px_16px_-6px_rgba(13,79,60,0.45)] transition-colors"
                    >
                      + ADD
                    </motion.button>
                  )}
                </AnimatePresence>
              </div>
            </article>
          );
        })}
      </div>
    </main>
  );
}

export default memo(CategoryBrowser);
