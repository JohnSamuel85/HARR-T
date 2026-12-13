"use client";

import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Star, Check, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Order } from "@/lib/types";
import { IOS_SHEET_SPRING } from "@/lib/motion";

const RATING_LABELS: Record<number, string> = {
  1: "Needs attention",
  2: "Below expectations",
  3: "Decent",
  4: "Fresh & clean",
  5: "Spotless",
};

const POSITIVE_TAGS = [
  "Clean cuts",
  "RO fresh",
  "On-time drop",
  "Neat pouch",
  "Polite partner",
];

const IMPROVEMENT_TAGS = [
  "Uneven cuts",
  "Freshness off",
  "Late arrival",
  "Weight issue",
  "Pouch seal",
];

export default function OrderReviewSheet({
  order,
  userId,
  onDismiss,
  onSubmitted,
}: {
  order: Order | null;
  userId: string | null;
  onDismiss: (orderId: string) => void;
  onSubmitted: (orderId: string) => void;
}) {
  const supabase = useMemo(() => createClient(), []);
  const [rating, setRating] = useState<number>(0);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeTags = rating > 0 && rating <= 3 ? IMPROVEMENT_TAGS : POSITIVE_TAGS;

  const itemsSummary = useMemo(() => {
    const items = order?.order_items || [];
    if (items.length === 0) return "Fresh pre-cut pack";
    if (items.length === 1) return items[0].product_name;
    if (items.length === 2) return `${items[0].product_name} & ${items[1].product_name}`;
    return `${items[0].product_name}, ${items[1].product_name} +${items.length - 2} more`;
  }, [order]);

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleSelectRating = (nextRating: number) => {
    const wasLow = rating > 0 && rating <= 3;
    const isLow = nextRating <= 3;
    if (rating > 0 && wasLow !== isLow) {
      setSelectedTags([]);
    }
    setRating(nextRating);
    setErrorMsg(null);
  };

  const resetLocalState = () => {
    setRating(0);
    setSelectedTags([]);
    setComment("");
    setSubmitted(false);
    setErrorMsg(null);
  };

  const handleCloseIgnore = () => {
    if (!order) return;
    const id = order.id;
    resetLocalState();
    onDismiss(id);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order || !userId || rating < 1) return;

    setSubmitting(true);
    setErrorMsg(null);

    try {
      const { error } = await supabase.from("order_reviews").insert({
        order_id: order.id,
        user_id: userId,
        rating,
        tags: selectedTags,
        comment: comment.trim().slice(0, 300) || null,
      });

      // Treat duplicate review gracefully as already completed
      if (error && error.code !== "23505") {
        throw error;
      }

      setSubmitted(true);
      const completedId = order.id;
      setTimeout(() => {
        resetLocalState();
        onSubmitted(completedId);
      }, 1150);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not save your feedback."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {order && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0B120F]/60 backdrop-blur-xs p-0 sm:p-4"
        >
          <motion.div
            initial={{ y: "100%", opacity: 0.6 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: "100%", opacity: 0 }}
            transition={IOS_SHEET_SPRING}
            className="w-full max-w-md bg-white rounded-t-[28px] sm:rounded-[28px] border border-[#E6E2D8] shadow-[0_24px_60px_-20px_rgba(11,18,15,0.45)] overflow-hidden"
          >
            {/* Subtle grab handle on mobile */}
            <div className="pt-2.5 sm:hidden flex justify-center">
              <div className="w-9 h-1 rounded-full bg-[#DCE3DD]" />
            </div>

            {submitted ? (
              <div className="px-6 py-10 text-center space-y-3">
                <motion.div
                  initial={{ scale: 0.7, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: "spring", stiffness: 360, damping: 22 }}
                  className="w-12 h-12 rounded-full bg-[#0D4F3C] text-[#D9F99D] mx-auto flex items-center justify-center"
                >
                  <Check className="w-5 h-5" strokeWidth={2.5} />
                </motion.div>
                <div className="space-y-1">
                  <p className="font-extrabold text-base text-[#141C18] tracking-tight">
                    Thank you for the note
                  </p>
                  <p className="text-xs text-[#5C6B63]">
                    Shared directly with our prep kitchen.
                  </p>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="px-5 pt-4 pb-6 space-y-5">
                {/* Header + X Dismiss */}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#0D4F3C] tabular-nums">
                      Delivered • #{order.id.slice(0, 8).toUpperCase()}
                    </p>
                    <h2 className="font-extrabold text-lg text-[#141C18] tracking-tight mt-1">
                      How was your fresh pack?
                    </h2>
                    <p className="text-xs font-medium text-[#5C6B63] truncate mt-0.5">
                      {itemsSummary}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleCloseIgnore}
                    aria-label="Skip review"
                    className="w-8 h-8 rounded-full bg-[#F7F5EF] border border-[#E6E2D8] text-[#5C6B63] hover:text-[#141C18] flex items-center justify-center shrink-0 transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Tactile 5-Star Row */}
                <div className="bg-[#F7F5EF] border border-[#ECE8DD] rounded-2xl py-4 px-3 text-center space-y-2">
                  <div className="flex items-center justify-center gap-2.5">
                    {[1, 2, 3, 4, 5].map((num) => {
                      const active = num <= rating;
                      return (
                        <motion.button
                          key={num}
                          type="button"
                          whileTap={{ scale: 0.84 }}
                          whileHover={{ scale: 1.08 }}
                          onClick={() => handleSelectRating(num)}
                          aria-label={`Rate ${num} out of 5`}
                          className="p-1 focus:outline-none"
                        >
                          <Star
                            className={`w-8 h-8 transition-colors duration-150 ${
                              active
                                ? "fill-[#0D4F3C] text-[#0D4F3C]"
                                : "fill-transparent text-[#B8C4BC]"
                            }`}
                            strokeWidth={1.6}
                          />
                        </motion.button>
                      );
                    })}
                  </div>
                  <p className="text-xs font-bold text-[#5C6B63] h-4">
                    {rating > 0 ? RATING_LABELS[rating] : "Tap a star to rate"}
                  </p>
                </div>

                {/* Clean Attribute Chips (appear smoothly once rated) */}
                <AnimatePresence initial={false}>
                  {rating > 0 && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.22 }}
                      className="overflow-hidden space-y-3.5"
                    >
                      <div className="flex flex-wrap gap-2">
                        {activeTags.map((tag) => {
                          const picked = selectedTags.includes(tag);
                          return (
                            <button
                              key={tag}
                              type="button"
                              onClick={() => toggleTag(tag)}
                              className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                                picked
                                  ? "bg-[#0D4F3C] text-[#D9F99D] border-[#0D4F3C]"
                                  : "bg-white text-[#2D3B34] border-[#DCE3DD] hover:border-[#0D4F3C]"
                              }`}
                            >
                              {tag}
                            </button>
                          );
                        })}
                      </div>

                      <textarea
                        rows={2}
                        value={comment}
                        onChange={(e) => setComment(e.target.value)}
                        maxLength={300}
                        placeholder="Anything we can do better next time? (optional)"
                        className="w-full bg-[#F7F5EF] border border-[#E6E2D8] rounded-2xl px-3.5 py-2.5 text-xs font-medium text-[#141C18] placeholder:text-[#7D8C84] resize-none focus:outline-none focus:border-[#0D4F3C]"
                      />
                    </motion.div>
                  )}
                </AnimatePresence>

                {errorMsg && (
                  <p className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                    {errorMsg}
                  </p>
                )}

                {/* Submit Action */}
                <motion.button
                  type="submit"
                  whileTap={{ scale: 0.97 }}
                  disabled={rating === 0 || submitting}
                  className="w-full bg-[#0D4F3C] hover:bg-[#093B2C] disabled:bg-[#DCE3DD] disabled:text-[#7D8C84] text-[#D9F99D] font-extrabold text-xs py-3.5 rounded-2xl flex items-center justify-center gap-2 transition-colors"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <span>Submit Feedback</span>
                  )}
                </motion.button>
              </form>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}