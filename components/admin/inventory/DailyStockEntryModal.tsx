"use client";

import { useState, useMemo } from "react";
import { ClipboardList, X, Loader2, CheckCircle2, RotateCcw, Search, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { IngredientWithStock } from "@/types/inventory";

interface DailyStockEntryModalProps {
  isOpen: boolean;
  ingredients: IngredientWithStock[];
  onClose: () => void;
  onSuccess: () => void;
}

export function DailyStockEntryModal({
  isOpen,
  ingredients,
  onClose,
  onSuccess,
}: DailyStockEntryModalProps) {
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState("Morning daily stock intake");
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successCount, setSuccessCount] = useState<number | null>(null);

  // Active ingredients sorted alphabetically
  const activeIngredients = useMemo(() => {
    return ingredients
      .filter((i) => i.isActive !== false)
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [ingredients]);

  // Filtered ingredients
  const filteredIngredients = useMemo(() => {
    if (!search.trim()) return activeIngredients;
    const q = search.toLowerCase();
    return activeIngredients.filter(
      (i) => i.name.toLowerCase().includes(q) || (i.sku && i.sku.toLowerCase().includes(q))
    );
  }, [activeIngredients, search]);

  // Count how many ingredients have valid quantities filled
  const validEntriesCount = useMemo(() => {
    return Object.entries(quantities).filter(([_, val]) => {
      if (!val || val.trim() === "") return false;
      const num = Number(val);
      return !isNaN(num) && num > 0;
    }).length;
  }, [quantities]);

  if (!isOpen) return null;

  function handleQuantityChange(id: string, value: string) {
    setQuantities((prev) => ({
      ...prev,
      [id]: value,
    }));
  }

  function handleClearAll() {
    setQuantities({});
    setError(null);
    setSuccessCount(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessCount(null);

    const entriesToSubmit = Object.entries(quantities)
      .filter(([_, val]) => val && val.trim() !== "" && !isNaN(Number(val)) && Number(val) > 0)
      .map(([id, val]) => {
        const item = ingredients.find((i) => i.id === id);
        return {
          ingredientId: id,
          quantity: Number(val),
          unit: item?.unit,
          notes: notes.trim() || "Daily batch stock entry",
        };
      });

    if (entriesToSubmit.length === 0) {
      setError("Please enter a positive stock quantity for at least one ingredient. Blank fields are ignored.");
      return;
    }

    setIsLoading(true);

    try {
      const res = await fetch("/api/inventory/batch-receipt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entries: entriesToSubmit,
          defaultNotes: notes.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to record daily batch stock.");
      }

      setSuccessCount(data.updatedCount || entriesToSubmit.length);
      setTimeout(() => {
        setQuantities({});
        setSuccessCount(null);
        onSuccess();
        onClose();
      }, 1200);
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs">
      <div className="w-full max-w-4xl max-h-[90vh] bg-[#FAF4EA] border-2 border-[#8B1E1E]/30 rounded-3xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-[#8B1E1E] text-[#FDF8F0] shrink-0">
          <div className="flex items-center gap-2.5">
            <ClipboardList className="w-5 h-5 text-[#E5A83B]" />
            <div>
              <h2 className="font-display font-black text-lg md:text-xl">Daily Batch Stock Entry</h2>
              <p className="text-[11px] text-[#FDF8F0]/80">
                Enter received quantities directly. Blank fields remain unchanged.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-white/10 text-white/80 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Filter & Batch Notes Toolbar */}
        <div className="px-6 py-3 bg-white border-b border-[#2A1A17]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div className="relative flex-1 max-w-xs">
            <Search className="w-4 h-4 text-[#2A1A17]/40 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              type="text"
              placeholder="Search ingredient or SKU..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 h-8 text-xs bg-[#FAF4EA]/50 border-[#2A1A17]/20"
            />
          </div>

          <div className="flex items-center gap-3">
            <div className="text-xs font-bold text-[#2A1A17]">
              Ready to record:{" "}
              <span className={`px-2 py-0.5 rounded-full text-xs font-black ${
                validEntriesCount > 0 ? "bg-amber-100 text-[#8B1E1E] border border-amber-300" : "bg-gray-100 text-gray-500"
              }`}>
                {validEntriesCount} {validEntriesCount === 1 ? "item" : "items"}
              </span>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleClearAll}
              disabled={validEntriesCount === 0 || isLoading}
              className="h-8 text-xs font-semibold border-[#2A1A17]/20 hover:bg-black/5"
            >
              <RotateCcw className="w-3.5 h-3.5 mr-1" />
              Reset
            </Button>
          </div>
        </div>

        {/* Status Feedback */}
        {error && (
          <div className="mx-6 mt-3 p-3 text-xs font-bold text-red-900 bg-red-100 border border-red-300 rounded-xl">
            {error}
          </div>
        )}

        {successCount !== null && (
          <div className="mx-6 mt-3 p-3 text-xs font-bold text-green-900 bg-green-100 border border-green-300 rounded-xl flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-green-700" />
            Successfully recorded daily stock for {successCount} ingredient{successCount === 1 ? "" : "s"}!
          </div>
        )}

        {/* Scrollable Grid of Ingredients */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <div className="flex-1 overflow-y-auto px-6 py-4">
            <div className="border border-[#2A1A17]/10 rounded-2xl overflow-hidden bg-white shadow-xs">
              <table className="w-full text-left text-xs text-[#2A1A17]">
                <thead className="bg-[#FAF4EA] text-[11px] font-black uppercase tracking-wider text-[#2A1A17]/70 border-b border-[#2A1A17]/10 sticky top-0 z-10">
                  <tr>
                    <th className="py-2.5 px-4">Ingredient</th>
                    <th className="py-2.5 px-3">SKU</th>
                    <th className="py-2.5 px-3">Unit</th>
                    <th className="py-2.5 px-3 text-right">Current Available</th>
                    <th className="py-2.5 px-4 w-44 text-right">Received Today</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#2A1A17]/5">
                  {filteredIngredients.map((ing) => {
                    const currentVal = quantities[ing.id] || "";
                    const isFilled = currentVal.trim() !== "" && !isNaN(Number(currentVal)) && Number(currentVal) > 0;

                    return (
                      <tr
                        key={ing.id}
                        className={`transition-colors ${
                          isFilled ? "bg-amber-50/70 font-semibold" : "hover:bg-[#FAF4EA]/40"
                        }`}
                      >
                        <td className="py-2.5 px-4">
                          <span className="font-bold text-[#2A1A17]">{ing.name}</span>
                        </td>
                        <td className="py-2.5 px-3 text-[#2A1A17]/60 font-mono text-[11px]">
                          {ing.sku || "—"}
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="inline-block px-2 py-0.5 rounded-md bg-[#2A1A17]/5 text-[11px] font-bold">
                            {ing.unit}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <span className={ing.availableStock <= ing.lowStockThreshold ? "text-amber-700 font-bold" : "text-gray-700"}>
                            {ing.availableStock} {ing.unit}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <Input
                              type="number"
                              min="0"
                              step="any"
                              placeholder="0"
                              value={currentVal}
                              onChange={(e) => handleQuantityChange(ing.id, e.target.value)}
                              className={`h-8 w-28 text-right text-xs font-bold focus-visible:ring-[#8B1E1E] ${
                                isFilled
                                  ? "border-[#8B1E1E] bg-white text-[#8B1E1E]"
                                  : "border-[#2A1A17]/20 bg-[#FAF4EA]/40 text-gray-500"
                              }`}
                            />
                            <span className="text-[11px] text-[#2A1A17]/50 w-8 text-left font-semibold">
                              {ing.unit}
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredIngredients.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-xs text-[#2A1A17]/50">
                        No matching ingredients found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Footer Controls */}
          <div className="px-6 py-4 bg-white border-t border-[#2A1A17]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-[#2A1A17]/70">Batch Notes:</span>
              <Input
                type="text"
                placeholder="Notes (optional, e.g. Morning vendor delivery)"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="h-8 text-xs bg-[#FAF4EA]/40 border-[#2A1A17]/20 max-w-xs"
              />
            </div>

            <div className="flex items-center gap-2 self-end sm:self-auto">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onClose}
                disabled={isLoading}
                className="text-xs font-bold"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isLoading || validEntriesCount === 0}
                className="bg-[#8B1E1E] hover:bg-[#721818] text-[#FDF8F0] font-bold text-xs px-5 shadow-xs"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <ClipboardList className="w-3.5 h-3.5 mr-1.5 text-[#E5A83B]" />
                    Record Daily Stock ({validEntriesCount})
                  </>
                )}
              </Button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
