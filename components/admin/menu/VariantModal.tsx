"use client";

import { useState, useEffect } from "react";
import { X, Sparkles, Plus, Edit3, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { MenuVariantAdmin, CreateVariantInput, UpdateVariantInput } from "@/types/menu";

interface VariantModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  productId: string;
  productName: string;
  variant?: MenuVariantAdmin | null;
  currentRole: "owner" | "manager";
}

export function VariantModal({
  isOpen,
  onClose,
  onSuccess,
  productId,
  productName,
  variant,
  currentRole,
}: VariantModalProps) {
  const isEditing = Boolean(variant);

  const [name, setName] = useState("");
  const [price, setPrice] = useState("199");
  const [sku, setSku] = useState("");
  const [isDefault, setIsDefault] = useState(false);
  const [isActive, setIsActive] = useState(true);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (variant) {
      setName(variant.name);
      setPrice(String(variant.price));
      setSku(variant.sku || "");
      setIsDefault(variant.isDefault);
      setIsActive(variant.isActive);
    } else {
      setName("");
      setPrice("199");
      setSku("");
      setIsDefault(false);
      setIsActive(true);
    }
    setError(null);
  }, [variant, isOpen]);

  if (!isOpen) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError("Variant name is required.");
      return;
    }

    const priceNum = parseFloat(price);
    if (isNaN(priceNum) || priceNum <= 0) {
      setError("Price must be a positive number.");
      return;
    }

    // Role check: Only owners can create variants or alter price
    if (!isEditing && currentRole !== "owner") {
      setError("Only the Cafe Owner can create variants with financial pricing.");
      return;
    }

    if (isEditing && variant && variant.price !== priceNum && currentRole !== "owner") {
      setError("Only the Cafe Owner is authorized to change variant pricing.");
      return;
    }

    setIsSubmitting(true);

    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        "x-staff-role": currentRole,
      };

      if (isEditing && variant) {
        const payload: UpdateVariantInput = {
          name: name.trim(),
          sku: sku.trim() || undefined,
          isDefault: isDefault,
          isActive: isActive,
        };

        // Only include price if owner
        if (currentRole === "owner") {
          payload.price = priceNum;
        }

        const res = await fetch(`/api/admin/menu/variants/${variant.id}`, {
          method: "PATCH",
          headers,
          body: JSON.stringify(payload),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to update variant.");
        }
      } else {
        const payload: CreateVariantInput = {
          productId: productId,
          name: name.trim(),
          price: priceNum,
          sku: sku.trim() || undefined,
          isDefault: isDefault,
          isActive: isActive,
        };

        const res = await fetch("/api/admin/menu/variants", {
          method: "POST",
          headers,
          body: JSON.stringify(payload),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to create variant.");
        }
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || "An error occurred while saving the variant.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-diner-espresso-900/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-md bg-white rounded-2xl border-2 border-diner-cream-300 shadow-diner-lg overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-diner-cream-300 bg-diner-cream-50/70">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-diner-burgundy-50 border border-diner-burgundy-200 flex items-center justify-center text-diner-burgundy-700">
              {isEditing ? <Edit3 className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            </div>
            <div>
              <h3 className="font-display font-black text-lg text-diner-espresso-900">
                {isEditing ? "Edit Variant" : "Add Variant"}
              </h3>
              <p className="text-xs text-diner-espresso-500 line-clamp-1">
                For {productName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-diner-espresso-400 hover:text-diner-espresso-700 hover:bg-diner-cream-200 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 font-semibold">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-diner-espresso-700 mb-1">
              Variant Name <span className="text-red-500">*</span>
            </label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Double Patty, Single, 330ml"
              required
              className="text-xs"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-bold text-diner-espresso-700">
                Selling Price (₹) <span className="text-red-500">*</span>
              </label>
              {currentRole === "manager" && (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
                  <Lock className="w-3 h-3" />
                  Owner Only
                </span>
              )}
            </div>
            <Input
              type="number"
              step="0.01"
              min="1"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              required
              disabled={currentRole === "manager"}
              className="text-xs font-mono"
            />
            {currentRole === "manager" && (
              <p className="text-[10px] text-amber-800 mt-1">
                Variant pricing cannot be modified by managers.
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-diner-espresso-700 mb-1">
              SKU (Optional)
            </label>
            <Input
              value={sku}
              onChange={(e) => setSku(e.target.value)}
              placeholder="e.g. BGR-SMASH-DBL"
              className="text-xs font-mono"
            />
          </div>

          <div className="space-y-2 pt-2 border-t border-diner-cream-200">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isDefault}
                onChange={(e) => setIsDefault(e.target.checked)}
                className="w-4 h-4 rounded text-diner-burgundy-600 focus:ring-diner-burgundy-500 border-diner-cream-300"
              />
              <span className="text-xs font-semibold text-diner-espresso-800">
                Default Variant for Product Card
              </span>
            </label>

            <label className="inline-flex items-center gap-2 cursor-pointer block">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="w-4 h-4 rounded text-diner-burgundy-600 focus:ring-diner-burgundy-500 border-diner-cream-300"
              />
              <span className="text-xs font-semibold text-diner-espresso-800">
                Available to Order
              </span>
            </label>
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-diner-cream-300">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isSubmitting}
              className="text-xs font-bold"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting || (!isEditing && currentRole === "manager")}
              className="text-xs font-bold bg-diner-burgundy-600 hover:bg-diner-burgundy-700 text-white"
            >
              {isSubmitting ? "Saving..." : isEditing ? "Save Variant" : "Add Variant"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
