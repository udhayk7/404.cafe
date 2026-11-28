"use client";

import { useState } from "react";
import { SlidersHorizontal, X, Loader2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { IngredientWithStock } from "@/types/inventory";

interface AdjustStockModalProps {
  isOpen: boolean;
  ingredients: IngredientWithStock[];
  selectedIngredientId?: string;
  onClose: () => void;
  onSuccess: () => void;
}

export function AdjustStockModal({
  isOpen,
  ingredients,
  selectedIngredientId,
  onClose,
  onSuccess,
}: AdjustStockModalProps) {
  const [ingredientId, setIngredientId] = useState(selectedIngredientId || "");
  const [mode, setMode] = useState<"physical_count" | "delta">("physical_count");
  const [value, setValue] = useState("");
  const [reason, setReason] = useState("Physical audit discrepancy");
  const [notes, setNotes] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const currentIngredient = ingredients.find((i) => i.id === (ingredientId || selectedIngredientId));

  const targetDelta =
    mode === "physical_count" && currentIngredient && value !== ""
      ? Number(value) - currentIngredient.onHandStock
      : Number(value || 0);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const targetId = ingredientId || selectedIngredientId;
    if (!targetId) {
      setError("Please select an ingredient.");
      return;
    }

    const numVal = Number(value);
    if (isNaN(numVal)) {
      setError("Please enter a valid number.");
      return;
    }

    if (mode === "physical_count" && numVal < 0) {
      setError("Physical stock count cannot be negative.");
      return;
    }

    if (mode === "delta" && numVal === 0) {
      setError("Adjustment delta cannot be zero.");
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/inventory/adjust", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ingredientId: targetId,
          adjustmentMode: mode,
          value: numVal,
          reason,
          notes: notes.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to adjust stock.");
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
      <div className="w-full max-w-md bg-[#FAF4EA] border-2 border-[#8B1E1E]/30 rounded-3xl shadow-xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-[#8B1E1E] text-[#FDF8F0]">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-5 h-5 text-[#E5A83B]" />
            <h2 className="font-display font-black text-lg">Manual Stock Adjustment</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-white/10 text-white/80 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 text-xs font-semibold text-red-900 bg-red-100 border border-red-300 rounded-xl">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-[#2A1A17] uppercase tracking-wider mb-1">
              Select Ingredient *
            </label>
            <select
              value={ingredientId || selectedIngredientId || ""}
              onChange={(e) => setIngredientId(e.target.value)}
              className="w-full h-10 px-3 text-xs bg-white border border-[#8B1E1E]/20 rounded-xl text-[#2A1A17] focus:outline-hidden focus:ring-2 focus:ring-[#8B1E1E]"
            >
              <option value="">-- Choose an ingredient --</option>
              {ingredients.map((ing) => (
                <option key={ing.id} value={ing.id}>
                  {ing.name} ({ing.unit}) — Current On-Hand: {ing.onHandStock} (Avail: {ing.availableStock}, Resv: {ing.reservedStock})
                </option>
              ))}
            </select>
          </div>

          {currentIngredient && (
            <div className="p-3 rounded-2xl bg-white border border-[#8B1E1E]/15 text-xs grid grid-cols-3 gap-2 text-center">
              <div>
                <span className="text-[10px] text-[#523A36] uppercase font-bold">On-Hand</span>
                <p className="font-black text-sm text-[#2A1A17] mt-0.5">
                  {currentIngredient.onHandStock} {currentIngredient.unit}
                </p>
              </div>
              <div>
                <span className="text-[10px] text-amber-800 uppercase font-bold">Reserved</span>
                <p className="font-black text-sm text-amber-700 mt-0.5">
                  {currentIngredient.reservedStock} {currentIngredient.unit}
                </p>
              </div>
              <div>
                <span className="text-[10px] text-green-800 uppercase font-bold">Available</span>
                <p className="font-black text-sm text-green-700 mt-0.5">
                  {currentIngredient.availableStock} {currentIngredient.unit}
                </p>
              </div>
            </div>
          )}

          {/* Mode Switcher */}
          <div>
            <label className="block text-xs font-bold text-[#2A1A17] uppercase tracking-wider mb-1.5">
              Adjustment Mode
            </label>
            <div className="grid grid-cols-2 gap-2 bg-white p-1 rounded-xl border border-[#8B1E1E]/20">
              <button
                type="button"
                onClick={() => setMode("physical_count")}
                className={`py-1.5 text-xs font-bold rounded-lg transition-all ${
                  mode === "physical_count"
                    ? "bg-[#8B1E1E] text-white shadow-xs"
                    : "text-[#523A36] hover:bg-[#FAF4EA]"
                }`}
              >
                Physical Count
              </button>
              <button
                type="button"
                onClick={() => setMode("delta")}
                className={`py-1.5 text-xs font-bold rounded-lg transition-all ${
                  mode === "delta"
                    ? "bg-[#8B1E1E] text-white shadow-xs"
                    : "text-[#523A36] hover:bg-[#FAF4EA]"
                }`}
              >
                Manual Delta (+/-)
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#2A1A17] uppercase tracking-wider mb-1">
              {mode === "physical_count" ? "Actual Physical Count On Shelf" : "Adjustment Delta (+ or -)"} *
            </label>
            <Input
              required
              type="number"
              step="0.01"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder={mode === "physical_count" ? "e.g. 48" : "e.g. -2 or +5"}
              className="bg-white border-[#8B1E1E]/20 text-xs rounded-xl h-10"
            />
            {currentIngredient && value !== "" && (
              <p className="text-[11px] font-semibold text-[#523A36] mt-1 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5 text-amber-700" />
                <span>
                  Resulting delta: {targetDelta > 0 ? `+${targetDelta}` : targetDelta} {currentIngredient.unit}
                </span>
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-[#2A1A17] uppercase tracking-wider mb-1">
              Reason for Adjustment *
            </label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full h-10 px-3 text-xs bg-white border border-[#8B1E1E]/20 rounded-xl text-[#2A1A17] focus:outline-hidden focus:ring-2 focus:ring-[#8B1E1E]"
            >
              <option value="Physical audit discrepancy">Physical audit count discrepancy</option>
              <option value="Spill or kitchen miscount">Spill or unrecorded kitchen miscount</option>
              <option value="Initial stock calibration">Initial stock calibration</option>
              <option value="Supplier packaging correction">Supplier packaging count correction</option>
              <option value="Manager reconciliation">Manager end-of-day reconciliation</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#2A1A17] uppercase tracking-wider mb-1">
              Additional Notes
            </label>
            <Input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Recounted with shift supervisor"
              className="bg-white border-[#8B1E1E]/20 text-xs rounded-xl h-10"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isLoading}
              className="rounded-xl text-xs font-bold h-10"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isLoading}
              className="rounded-xl bg-[#8B1E1E] hover:bg-[#6E1616] text-[#FDF8F0] text-xs font-bold h-10"
            >
              {isLoading && <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />}
              <span>Apply Adjustment</span>
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
