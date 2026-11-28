"use client";

import { useState, useEffect } from "react";
import { X, Sparkles, Plus, Edit3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type {
  MenuCustomisationGroupAdmin,
  CreateCustomisationGroupInput,
  UpdateCustomisationGroupInput,
} from "@/types/menu";

interface CustomisationGroupModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  group?: MenuCustomisationGroupAdmin | null;
  currentRole: "owner" | "manager";
}

export function CustomisationGroupModal({
  isOpen,
  onClose,
  onSuccess,
  group,
  currentRole,
}: CustomisationGroupModalProps) {
  const isEditing = Boolean(group);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [minSelection, setMinSelection] = useState("0");
  const [maxSelection, setMaxSelection] = useState("1");
  const [isRequired, setIsRequired] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (group) {
      setName(group.name);
      setDescription(group.description || "");
      setMinSelection(String(group.minSelection ?? 0));
      setMaxSelection(String(group.maxSelection ?? 1));
      setIsRequired(group.isRequired);
    } else {
      setName("");
      setDescription("");
      setMinSelection("0");
      setMaxSelection("1");
      setIsRequired(false);
    }
    setError(null);
  }, [group, isOpen]);

  if (!isOpen) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError("Group name is required.");
      return;
    }

    const min = parseInt(minSelection, 10);
    const max = parseInt(maxSelection, 10);

    if (isNaN(min) || min < 0) {
      setError("Minimum selection must be 0 or greater.");
      return;
    }
    if (isNaN(max) || max < 1) {
      setError("Maximum selection must be at least 1.");
      return;
    }
    if (min > max) {
      setError("Maximum selection must be greater than or equal to minimum selection.");
      return;
    }

    setIsSubmitting(true);

    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        "x-staff-role": currentRole,
      };

      if (isEditing && group) {
        const payload: UpdateCustomisationGroupInput = {
          name: name.trim(),
          description: description.trim() || undefined,
          minSelection: min,
          maxSelection: max,
          isRequired: isRequired,
        };

        const res = await fetch(`/api/admin/menu/customisations/groups/${group.id}`, {
          method: "PATCH",
          headers,
          body: JSON.stringify(payload),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to update customisation group.");
        }
      } else {
        const payload: CreateCustomisationGroupInput = {
          name: name.trim(),
          description: description.trim() || undefined,
          minSelection: min,
          maxSelection: max,
          isRequired: isRequired,
        };

        const res = await fetch("/api/admin/menu/customisations/groups", {
          method: "POST",
          headers,
          body: JSON.stringify(payload),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to create customisation group.");
        }
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || "An error occurred while saving customisation group.");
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
                {isEditing ? "Edit Customisation Group" : "New Customisation Group"}
              </h3>
              <p className="text-xs text-diner-espresso-500">
                Configure selection rules, limits, and customer prompts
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
              Group Name <span className="text-red-500">*</span>
            </label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Choose Your Bun, Extra Toppings"
              required
              className="text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-diner-espresso-700 mb-1">
              Description / Instructions (Optional)
            </label>
            <Input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Select up to 2 premium toppings"
              className="text-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-diner-espresso-700 mb-1">
                Min Selection
              </label>
              <Input
                type="number"
                min="0"
                value={minSelection}
                onChange={(e) => setMinSelection(e.target.value)}
                required
                className="text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-diner-espresso-700 mb-1">
                Max Selection
              </label>
              <Input
                type="number"
                min="1"
                value={maxSelection}
                onChange={(e) => setMaxSelection(e.target.value)}
                required
                className="text-xs font-mono"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-diner-cream-200">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isRequired}
                onChange={(e) => setIsRequired(e.target.checked)}
                className="w-4 h-4 rounded text-diner-burgundy-600 focus:ring-diner-burgundy-500 border-diner-cream-300"
              />
              <span className="text-xs font-semibold text-diner-espresso-800">
                Required Selection (Customer must choose before adding to cart)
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
              {isSubmitting ? "Saving..." : isEditing ? "Save Group" : "Create Group"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
