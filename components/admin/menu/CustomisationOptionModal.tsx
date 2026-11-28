"use client";

import { useState, useEffect } from "react";
import { X, Sparkles, Plus, Edit3, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type {
  MenuCustomisationOptionAdmin,
  CreateCustomisationOptionInput,
  UpdateCustomisationOptionInput,
} from "@/types/menu";

interface CustomisationOptionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  groupId: string;
  groupName: string;
  option?: MenuCustomisationOptionAdmin | null;
  currentRole: "owner" | "manager";
}

export function CustomisationOptionModal({
  isOpen,
  onClose,
  onSuccess,
  groupId,
  groupName,
  option,
  currentRole,
}: CustomisationOptionModalProps) {
  const isEditing = Boolean(option);

  const [name, setName] = useState("");
  const [priceDelta, setPriceDelta] = useState("0");
  const [isDefault, setIsDefault] = useState(false);
  const [isAvailable, setIsAvailable] = useState(true);
  const [displayOrder, setDisplayOrder] = useState("1");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (option) {
      setName(option.name);
      setPriceDelta(String(option.priceDelta));
      setIsDefault(option.isDefault);
      setIsAvailable(option.isAvailable);
      setDisplayOrder(String(option.displayOrder ?? 1));
    } else {
      setName("");
      setPriceDelta("0");
      setIsDefault(false);
      setIsAvailable(true);
      setDisplayOrder("1");
    }
    setError(null);
  }, [option, isOpen]);

  if (!isOpen) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError("Option name is required.");
      return;
    }

    const delta = parseFloat(priceDelta);
    if (isNaN(delta) || delta < 0) {
      setError("Price delta must be 0 or greater.");
      return;
    }

    const orderNum = parseInt(displayOrder, 10);
    if (isNaN(orderNum) || orderNum < 1) {
      setError("Display order must be a positive integer.");
      return;
    }

    // Role check: Only owners can alter price_delta
    if (!isEditing && delta > 0 && currentRole !== "owner") {
      setError("Only the Cafe Owner can create customisation options with extra price deltas.");
      return;
    }

    if (isEditing && option && option.priceDelta !== delta && currentRole !== "owner") {
      setError("Only the Cafe Owner is authorized to change customisation option price deltas.");
      return;
    }

    setIsSubmitting(true);

    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        "x-staff-role": currentRole,
      };

      if (isEditing && option) {
        const payload: UpdateCustomisationOptionInput = {
          name: name.trim(),
          isDefault: isDefault,
          isAvailable: isAvailable,
          displayOrder: orderNum,
        };

        // Only include priceDelta if owner
        if (currentRole === "owner") {
          payload.priceDelta = delta;
        }

        const res = await fetch(`/api/admin/menu/customisations/options/${option.id}`, {
          method: "PATCH",
          headers,
          body: JSON.stringify(payload),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to update option.");
        }
      } else {
        const payload: CreateCustomisationOptionInput = {
          groupId: groupId,
          name: name.trim(),
          priceDelta: delta,
          isDefault: isDefault,
          isAvailable: isAvailable,
          displayOrder: orderNum,
        };

        const res = await fetch("/api/admin/menu/customisations/options", {
          method: "POST",
          headers,
          body: JSON.stringify(payload),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to create option.");
        }
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || "An error occurred while saving the option.");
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
                {isEditing ? "Edit Option" : "Add Option"}
              </h3>
              <p className="text-xs text-diner-espresso-500 line-clamp-1">
                For {groupName}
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
              Option Name <span className="text-red-500">*</span>
            </label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Extra American Cheese, Brioche Bun"
              required
              className="text-xs"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-bold text-diner-espresso-700">
                Additional Price / Delta (₹) <span className="text-red-500">*</span>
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
              min="0"
              value={priceDelta}
              onChange={(e) => setPriceDelta(e.target.value)}
              required
              disabled={currentRole === "manager"}
              className="text-xs font-mono"
            />
            <p className="text-[10px] text-diner-espresso-400 mt-1">
              Set to 0 for free exclusions or included choices.
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold text-diner-espresso-700 mb-1">
              Display Order
            </label>
            <Input
              type="number"
              min="1"
              value={displayOrder}
              onChange={(e) => setDisplayOrder(e.target.value)}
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
                Selected by Default
              </span>
            </label>

            <label className="inline-flex items-center gap-2 cursor-pointer block">
              <input
                type="checkbox"
                checked={isAvailable}
                onChange={(e) => setIsAvailable(e.target.checked)}
                className="w-4 h-4 rounded text-diner-burgundy-600 focus:ring-diner-burgundy-500 border-diner-cream-300"
              />
              <span className="text-xs font-semibold text-diner-espresso-800">
                Available to Customers (In Stock)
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
              disabled={isSubmitting}
              className="text-xs font-bold bg-diner-burgundy-600 hover:bg-diner-burgundy-700 text-white"
            >
              {isSubmitting ? "Saving..." : isEditing ? "Save Option" : "Add Option"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
