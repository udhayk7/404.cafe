"use client";

import { useState } from "react";
import { AlertTriangle, Archive, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";

interface DeleteConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
  title: string;
  itemName: string;
  itemType: "category" | "product" | "variant" | "customisation_group" | "customisation_option";
  isHistoricalArchival?: boolean;
}

export function DeleteConfirmationModal({
  isOpen,
  onClose,
  onConfirm,
  title,
  itemName,
  itemType,
  isHistoricalArchival = false,
}: DeleteConfirmationModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  async function handleConfirm() {
    setError(null);
    setIsSubmitting(true);
    try {
      await onConfirm();
      onClose();
    } catch (err: any) {
      setError(err.message || "Operation failed.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-diner-espresso-900/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-md bg-white rounded-2xl border-2 border-diner-cream-300 shadow-diner-lg overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-diner-cream-300 bg-red-50/60">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-red-100 border border-red-300 flex items-center justify-center text-red-700">
              {isHistoricalArchival ? <Archive className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
            </div>
            <div>
              <h3 className="font-display font-black text-lg text-diner-espresso-900">
                {title}
              </h3>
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

        {/* Content */}
        <div className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 font-semibold">
              {error}
            </div>
          )}

          <p className="text-xs text-diner-espresso-700 leading-relaxed">
            Are you sure you want to remove <span className="font-bold text-diner-espresso-900">&ldquo;{itemName}&rdquo;</span>?
          </p>

          <div className="p-3 rounded-xl bg-diner-cream-50 border border-diner-cream-300 text-[11px] text-diner-espresso-600 space-y-1">
            <p className="font-semibold text-diner-espresso-800">
              {itemType === "category"
                ? "Category Deletion Guard:"
                : "Historical Integrity Protection:"}
            </p>
            <p>
              {itemType === "category"
                ? "Categories with assigned products cannot be deleted. You must reassign or remove all products first."
                : "If this item is linked to past completed orders or inventory recipes, it will be safely deactivated and archived instead of permanently dropped to preserve financial records."}
            </p>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-diner-cream-200">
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
              type="button"
              onClick={handleConfirm}
              disabled={isSubmitting}
              className="text-xs font-bold bg-red-600 hover:bg-red-700 text-white"
            >
              {isSubmitting ? "Processing..." : "Confirm Deletion / Archival"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
