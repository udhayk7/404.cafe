"use client";

import { useState, useEffect } from "react";
import { Edit3, X, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SUPPORTED_INGREDIENT_UNITS, type IngredientUnit, type IngredientWithStock } from "@/types/inventory";

interface EditIngredientModalProps {
  isOpen: boolean;
  ingredient: IngredientWithStock | null;
  onClose: () => void;
  onSuccess: (updated: IngredientWithStock) => void;
}

export function EditIngredientModal({ isOpen, ingredient, onClose, onSuccess }: EditIngredientModalProps) {
  const [name, setName] = useState("");
  const [sku, setSku] = useState("");
  const [unit, setUnit] = useState<IngredientUnit>("piece");
  const [costPerUnit, setCostPerUnit] = useState("");
  const [lowStockThreshold, setLowStockThreshold] = useState("10");
  const [isActive, setIsActive] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (ingredient) {
      setName(ingredient.name);
      setSku(ingredient.sku || "");
      setUnit(ingredient.unit);
      setCostPerUnit(String(ingredient.costPerUnit));
      setLowStockThreshold(String(ingredient.lowStockThreshold));
      setIsActive(ingredient.isActive);
      setError(null);
    }
  }, [ingredient]);

  if (!isOpen || !ingredient) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!ingredient) return;
    if (!name.trim()) {
      setError("Ingredient name is required.");
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch(`/api/inventory/ingredients/${ingredient.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          sku: sku.trim() || null,
          unit,
          costPerUnit: costPerUnit ? Number(costPerUnit) : 0,
          lowStockThreshold: lowStockThreshold ? Number(lowStockThreshold) : 10,
          isActive,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to update ingredient.");
      }

      onSuccess(data.ingredient);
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
            <Edit3 className="w-5 h-5 text-[#E5A83B]" />
            <h2 className="font-display font-black text-lg">Edit Ingredient Master</h2>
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
              Ingredient Name *
            </label>
            <Input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="bg-white border-[#8B1E1E]/20 text-xs rounded-xl h-10"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#2A1A17] uppercase tracking-wider mb-1">
                Unit of Measure *
              </label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value as IngredientUnit)}
                className="w-full h-10 px-3 text-xs bg-white border border-[#8B1E1E]/20 rounded-xl text-[#2A1A17] focus:outline-hidden focus:ring-2 focus:ring-[#8B1E1E]"
              >
                {SUPPORTED_INGREDIENT_UNITS.map((u) => (
                  <option key={u.value} value={u.value}>
                    {u.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#2A1A17] uppercase tracking-wider mb-1">
                SKU / Code
              </label>
              <Input
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="e.g. PATTY-01"
                className="bg-white border-[#8B1E1E]/20 text-xs rounded-xl h-10"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#2A1A17] uppercase tracking-wider mb-1">
                Cost Per Unit (₹)
              </label>
              <Input
                type="number"
                step="0.01"
                min="0"
                value={costPerUnit}
                onChange={(e) => setCostPerUnit(e.target.value)}
                className="bg-white border-[#8B1E1E]/20 text-xs rounded-xl h-10"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#2A1A17] uppercase tracking-wider mb-1">
                Low-Stock Warning Alert
              </label>
              <Input
                type="number"
                step="0.1"
                min="0"
                value={lowStockThreshold}
                onChange={(e) => setLowStockThreshold(e.target.value)}
                className="bg-white border-[#8B1E1E]/20 text-xs rounded-xl h-10"
              />
            </div>
          </div>

          <div className="flex items-center gap-3 pt-1">
            <input
              type="checkbox"
              id="isActive"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="w-4 h-4 rounded-sm border-[#8B1E1E]/30 text-[#8B1E1E] focus:ring-[#8B1E1E]"
            />
            <label htmlFor="isActive" className="text-xs font-bold text-[#2A1A17]">
              Active Ingredient (Available in kitchen and menu recipes)
            </label>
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
              <span>Save Changes</span>
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
