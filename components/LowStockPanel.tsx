"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Check,
  Loader2,
  Plus,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { Product } from "@/lib/types";

export interface LowStockItemSummary {
  id: string;
  name_en: string;
  name_local?: string;
  category?: string;
  image_url?: string | null;
  stock_kg: number;
  low_stock_threshold_kg: number;
}

export default function LowStockPanel({
  items,
  isOpen,
  onOpen,
  onClose,
  onRestockItem,
  onReplayAlarm,
  onStopAlarm,
}: {
  items: LowStockItemSummary[];
  isOpen: boolean;
  onOpen: () => void;
  onClose: () => void;
  onRestockItem: (productId: string, newStockKg: number) => Promise<void>;
  onReplayAlarm: () => void;
  onStopAlarm: () => void;
}) {
  const [customKgDrafts, setCustomKgDrafts] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  if (items.length === 0) return null;

  const handleQuickAdd = async (item: LowStockItemSummary, addKg: number) => {
    setSavingId(item.id);
    try {
      const nextKg = Number((Number(item.stock_kg || 0) + addKg).toFixed(2));
      await onRestockItem(item.id, nextKg);
    } finally {
      setSavingId(null);
    }
  };

  const handleCustomSave = async (item: LowStockItemSummary) => {
    const raw = customKgDrafts[item.id];
    const parsed = parseFloat(raw);
    if (!Number.isFinite(parsed) || parsed < 0) {
      alert("Please enter a valid stock quantity in KG.");
      return;
    }

    setSavingId(item.id);
    try {
      await onRestockItem(item.id, Number(parsed.toFixed(2)));
      setCustomKgDrafts((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
    } finally {
      setSavingId(null);
    }
  };

  return (
    <>
      {/* Pinned Classic Low-Stock Alert Strip (Persists until restocked) */}
      <div className="bg-[#FEF2F2] border-b border-[#FECACA] px-4 py-2">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onOpen}
            className="flex items-center gap-2 min-w-0 text-left"
          >
            <AlertTriangle className="w-4 h-4 text-[#DC2626] shrink-0" />
            <p className="text-xs font-bold text-[#991B1B] truncate">
              <span className="uppercase tracking-wide font-extrabold">
                Low Stock ({items.length}):
              </span>{" "}
              <span className="text-[#7F1D1D]">
                {items
                  .map((i) => `${i.name_en} (${Number(i.stock_kg).toFixed(2)} kg)`)
                  .join("  •  ")}
              </span>
            </p>
          </button>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onStopAlarm}
              title="Silence siren"
              className="hidden sm:inline-flex items-center gap-1 text-xs font-semibold text-[#991B1B] bg-white hover:bg-[#FEE2E2] border border-[#FECACA] px-2.5 py-1 rounded-md transition"
            >
              <VolumeX className="w-3.5 h-3.5" />
              <span>Silence</span>
            </button>

            <button
              type="button"
              onClick={onOpen}
              className="text-xs font-bold bg-[#DC2626] hover:bg-[#B91C1C] text-white px-3 py-1 rounded-md transition"
            >
              Restock Items
            </button>
          </div>
        </div>
      </div>

      {/* Classic Tabular Restock Modal */}
      {isOpen && (
        <div className="fixed inset-0 z-50 bg-[#141C18]/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full max-w-xl rounded-t-xl sm:rounded-lg max-h-[88vh] flex flex-col border border-[#DCE3DD] shadow-xl overflow-hidden">
            {/* Clean Modal Header */}
            <div className="px-5 py-3.5 border-b border-[#E6E2D8] flex items-center justify-between gap-3 bg-[#FBF9F5]">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-[#DC2626] shrink-0" />
                <div>
                  <h3 className="font-extrabold text-sm text-[#141C18]">
                    Low Stock Inventory ({items.length})
                  </h3>
                  <p className="text-[11px] text-[#5C6B63]">
                    Update stock above the alert threshold to clear the top alert
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onReplayAlarm}
                  title="Replay alarm"
                  className="p-1.5 rounded-md bg-white border border-[#DCE3DD] text-[#5C6B63] hover:text-[#141C18]"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onStopAlarm}
                  title="Silence alarm"
                  className="p-1.5 rounded-md bg-white border border-[#DCE3DD] text-[#5C6B63] hover:text-[#DC2626]"
                >
                  <VolumeX className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close low stock panel"
                  className="p-1.5 rounded-md bg-white border border-[#DCE3DD] text-[#141C18] hover:bg-[#F1F7F4]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Clean Divider List of Low-Stock Items */}
            <div className="overflow-y-auto divide-y divide-[#ECE7DC]">
              {items.map((item) => {
                const isOut = Number(item.stock_kg) <= 0;
                const isSaving = savingId === item.id;
                const draftValue =
                  customKgDrafts[item.id] !== undefined
                    ? customKgDrafts[item.id]
                    : String(item.stock_kg);

                return (
                  <div
                    key={item.id}
                    className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold text-sm text-[#141C18]">
                          {item.name_en}
                        </h4>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-sm border tabular-nums ${
                            isOut
                              ? "bg-[#FEF2F2] text-[#DC2626] border-[#FECACA]"
                              : "bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]"
                          }`}
                        >
                          {isOut
                            ? "0.00 kg • OUT"
                            : `${Number(item.stock_kg).toFixed(2)} kg left`}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#5C6B63] mt-0.5 tabular-nums">
                        {item.name_local ? `${item.name_local} • ` : ""}
                        Alert limit: {Number(item.low_stock_threshold_kg).toFixed(2)} kg
                      </p>
                    </div>

                    {/* Quick Restock Controls */}
                    <div className="flex items-center gap-1.5 shrink-0 tabular-nums">
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => handleQuickAdd(item, 5)}
                        className="inline-flex items-center gap-0.5 bg-[#F1F7F4] hover:bg-[#0D4F3C] text-[#0D4F3C] hover:text-[#D9F99D] border border-[#CFE3D8] text-xs font-bold px-2.5 py-1.5 rounded-md transition"
                      >
                        <Plus className="w-3 h-3" />
                        <span>5 kg</span>
                      </button>
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => handleQuickAdd(item, 10)}
                        className="inline-flex items-center gap-0.5 bg-[#F1F7F4] hover:bg-[#0D4F3C] text-[#0D4F3C] hover:text-[#D9F99D] border border-[#CFE3D8] text-xs font-bold px-2.5 py-1.5 rounded-md transition"
                      >
                        <Plus className="w-3 h-3" />
                        <span>10 kg</span>
                      </button>

                      <input
                        type="number"
                        step="0.25"
                        min="0"
                        aria-label={`New stock in KG for ${item.name_en}`}
                        value={draftValue}
                        onChange={(e) =>
                          setCustomKgDrafts((prev) => ({
                            ...prev,
                            [item.id]: e.target.value,
                          }))
                        }
                        className="w-18 bg-[#FBF9F5] border border-[#DCE3DD] rounded-md px-2 py-1.5 text-xs font-bold text-[#141C18] focus:outline-none focus:border-[#0D4F3C]"
                      />
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => handleCustomSave(item)}
                        className="inline-flex items-center gap-1 bg-[#0D4F3C] hover:bg-[#093B2C] text-[#D9F99D] text-xs font-bold px-2.5 py-1.5 rounded-md transition"
                      >
                        {isSaving ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Check className="w-3.5 h-3.5" />
                        )}
                        <span>Set</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function buildLowStockList(products: Product[]): LowStockItemSummary[] {
  return products
    .filter((p) => {
      const stock = Number(p.stock_kg ?? 10);
      const threshold = Number(p.low_stock_threshold_kg ?? 1.5);
      return stock <= threshold;
    })
    .map((p) => ({
      id: p.id,
      name_en: p.name_en,
      name_local: p.name_local,
      category: p.category,
      image_url: p.image_url,
      stock_kg: Number(p.stock_kg ?? 0),
      low_stock_threshold_kg: Number(p.low_stock_threshold_kg ?? 1.5),
    }))
    .sort((a, b) => a.stock_kg - b.stock_kg);
}