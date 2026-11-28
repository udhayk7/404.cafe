"use client";

import { useState } from "react";
import { Trash2, X, Loader2, AlertTriangle, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { IngredientWithStock } from "@/types/inventory";

interface LogWastageModalProps {
  isOpen: boolean;
  ingredients: IngredientWithStock[];
  selectedIngredientId?: string;
  onClose: () => void;
  onSuccess: () => void;
}

const WASTAGE_REASONS = [
  { value: "spoiled", label: "Spoiled / Expired" },
  { value: "dropped", label: "Dropped / Kitchen Spill" },
  { value: "burnt", label: "Burnt / Preparation Error" },
  { value: "damaged", label: "Damaged packaging / Storage flaw" },
  { value: "other", label: "Other" },
];

export function LogWastageModal({
  isOpen,
  ingredients,
  selectedIngredientId,
  onClose,
  onSuccess,
}: LogWastageModalProps) {
  const [ingredientId, setIngredientId] = useState(selectedIngredientId || "");
  const [quantity, setQuantity] = useState("");
  const [reason, setReason] = useState("spoiled");
  const [notes, setNotes] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const currentIngredient = ingredients.find(
    (i) => i.id === (ingredientId || selectedIngredientId)
  );

  const availableStock = currentIngredient ? currentIngredient.availableStock : 0;
  const reservedStock = currentIngredient ? currentIngredient.reservedStock : 0;
  const onHandStock = currentIngredient ? currentIngredient.onHandStock : 0;
  const numQty = Number(quantity);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const targetId = ingredientId || selectedIngredientId;
    if (!targetId) {
      setError("Please select an ingredient.");
      return;
    }

    if (isNaN(numQty) || numQty <= 0) {
      setError("Wastage quantity must be greater than zero.");
      return;
    }

    if (currentIngredient && numQty > availableStock) {
      setError(
        `Cannot waste more than available stock (${availableStock} ${currentIngredient.unit}). ${reservedStock > 0 ? `${reservedStock} ${currentIngredient.unit} is currently reserved for customer orders and cannot be wasted.` : ""}`
      );
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/inventory/wastage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ingredientId: targetId,
          quantity: numQty,
          reason,
          notes: notes.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to log wastage.");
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
            <Trash2 className="w-5 h-5 text-[#E5A83B]" />
            <h2 className="font-display font-black text-lg">Log Damaged / Wasted Stock</h2>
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
            <div className="p-3 text-xs font-semibold text-red-900 bg-red-100 border border-red-300 rounded-xl flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-red-600 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Ingredient Selector */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[#2A1A17]/80 mb-1">
              Ingredient <span className="text-[#8B1E1E]">*</span>
            </label>
            <select
              value={ingredientId || selectedIngredientId || ""}
              onChange={(e) => {
                setIngredientId(e.target.value);
                setError(null);
              }}
              disabled={Boolean(selectedIngredientId)}
              className="w-full h-10 px-3 rounded-xl border border-[#2A1A17]/20 bg-white text-[#2A1A17] font-medium text-sm focus:outline-none focus:ring-2 focus:ring-[#8B1E1E]"
            >
              <option value="">Select ingredient...</option>
              {ingredients.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} ({item.sku}) — Available: {item.availableStock} {item.unit}
                </option>
              ))}
            </select>
          </div>

          {/* Current Stock Levels Info Box */}
          {currentIngredient && (
            <div className="p-3 rounded-xl bg-white border border-[#2A1A17]/10 space-y-1.5 text-xs">
              <div className="flex justify-between text-[#2A1A17]/70 font-medium">
                <span>On-Hand Physical Stock:</span>
                <span className="font-bold text-[#2A1A17]">
                  {onHandStock} {currentIngredient.unit}
                </span>
              </div>
              <div className="flex justify-between text-[#2A1A17]/70 font-medium">
                <span>Reserved for Active Orders:</span>
                <span className="font-bold text-amber-700">
                  {reservedStock} {currentIngredient.unit}
                </span>
              </div>
              <div className="flex justify-between pt-1 border-t border-[#2A1A17]/10 font-bold text-[#2A1A17]">
                <span>Available to Waste:</span>
                <span className={availableStock <= 0 ? "text-red-600" : "text-green-700"}>
                  {availableStock} {currentIngredient.unit}
                </span>
              </div>

              {reservedStock > 0 && (
                <div className="flex items-center gap-1.5 pt-1 text-[11px] text-amber-800">
                  <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                  <span>Reserved customer stock is protected from wastage deduction.</span>
                </div>
              )}
            </div>
          )}

          {/* Quantity */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[#2A1A17]/80 mb-1">
              Quantity Wasted {currentIngredient ? `(${currentIngredient.unit})` : ""}{" "}
              <span className="text-[#8B1E1E]">*</span>
            </label>
            <Input
              type="number"
              step="any"
              min="0.001"
              placeholder={currentIngredient ? `e.g. 5 ${currentIngredient.unit}` : "e.g. 5"}
              value={quantity}
              onChange={(e) => {
                setQuantity(e.target.value);
                setError(null);
              }}
              required
              className="bg-white border-[#2A1A17]/20 focus-visible:ring-[#8B1E1E]"
            />
          </div>

          {/* Reason */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[#2A1A17]/80 mb-1">
              Wastage Category <span className="text-[#8B1E1E]">*</span>
            </label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-[#2A1A17]/20 bg-white text-[#2A1A17] font-medium text-sm focus:outline-none focus:ring-2 focus:ring-[#8B1E1E]"
            >
              {WASTAGE_REASONS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>

          {/* Incident / Cause Notes */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[#2A1A17]/80 mb-1">
              Incident Notes (Optional)
            </label>
            <textarea
              rows={2}
              placeholder="e.g. Dropped tray during prep rush, container seal broken"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-[#2A1A17]/20 bg-white text-sm text-[#2A1A17] focus:outline-none focus:ring-2 focus:ring-[#8B1E1E]"
            />
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isLoading}
              className="border-[#2A1A17]/20 hover:bg-black/5"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isLoading || (currentIngredient ? availableStock <= 0 : false)}
              className="bg-[#8B1E1E] hover:bg-[#721818] text-[#FDF8F0] font-bold"
            >
              {isLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Confirm Wastage
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
