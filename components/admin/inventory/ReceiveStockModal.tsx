"use client";

import { useState } from "react";
import { PackagePlus, X, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { IngredientWithStock } from "@/types/inventory";

interface ReceiveStockModalProps {
  isOpen: boolean;
  ingredients: IngredientWithStock[];
  selectedIngredientId?: string;
  onClose: () => void;
  onSuccess: () => void;
}

export function ReceiveStockModal({
  isOpen,
  ingredients,
  selectedIngredientId,
  onClose,
  onSuccess,
}: ReceiveStockModalProps) {
  const [ingredientId, setIngredientId] = useState(selectedIngredientId || "");
  const [quantity, setQuantity] = useState("");
  const [unitCost, setUnitCost] = useState("");
  const [supplierReference, setSupplierReference] = useState("");
  const [notes, setNotes] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const currentIngredient = ingredients.find((i) => i.id === (ingredientId || selectedIngredientId));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const targetId = ingredientId || selectedIngredientId;
    if (!targetId) {
      setError("Please select an ingredient.");
      return;
    }

    const qty = Number(quantity);
    if (isNaN(qty) || qty <= 0) {
      setError("Received quantity must be greater than zero.");
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/inventory/receipt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ingredientId: targetId,
          quantity: qty,
          unitCost: unitCost ? Number(unitCost) : undefined,
          supplierReference: supplierReference.trim() || undefined,
          notes: notes.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to record stock shipment.");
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
            <PackagePlus className="w-5 h-5 text-[#E5A83B]" />
            <h2 className="font-display font-black text-lg">Receive Stock Shipment</h2>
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
                  {ing.name} ({ing.unit}) — Current On-Hand: {ing.onHandStock}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#2A1A17] uppercase tracking-wider mb-1">
                Quantity Received * {currentIngredient ? `(${currentIngredient.unit})` : ""}
              </label>
              <Input
                required
                type="number"
                step="0.01"
                min="0.01"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder="e.g. 50"
                className="bg-white border-[#8B1E1E]/20 text-xs rounded-xl h-10"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#2A1A17] uppercase tracking-wider mb-1">
                Unit Purchase Cost (₹)
              </label>
              <Input
                type="number"
                step="0.01"
                min="0"
                value={unitCost}
                onChange={(e) => setUnitCost(e.target.value)}
                placeholder="e.g. 45.00"
                className="bg-white border-[#8B1E1E]/20 text-xs rounded-xl h-10"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#2A1A17] uppercase tracking-wider mb-1">
              Supplier / PO / Invoice Ref
            </label>
            <Input
              value={supplierReference}
              onChange={(e) => setSupplierReference(e.target.value)}
              placeholder="e.g. INV-2026-081 or FreshBake Ltd"
              className="bg-white border-[#8B1E1E]/20 text-xs rounded-xl h-10"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#2A1A17] uppercase tracking-wider mb-1">
              Shipment Notes / Batch
            </label>
            <Input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Morning delivery, checked temperature"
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
              <span>Confirm Stock Receipt</span>
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
