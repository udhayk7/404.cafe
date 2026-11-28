"use client";

import { useState } from "react";
import { AlertTriangle, Trash2, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ExpenseRecord } from "@/types/expenses";
import { formatCurrency } from "@/lib/utils";

interface DeleteExpenseModalProps {
  isOpen: boolean;
  expense: ExpenseRecord | null;
  onClose: () => void;
  onSuccess: () => void;
  isOwner?: boolean;
}

export function DeleteExpenseModal({
  isOpen,
  expense,
  onClose,
  onSuccess,
  isOwner = true,
}: DeleteExpenseModalProps) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen || !expense) return null;

  const handleDelete = async () => {
    setError(null);
    setIsDeleting(true);

    try {
      const res = await fetch(`/api/admin/expenses/${expense.id}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to delete expense.");
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || "Failed to delete expense.");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="w-full max-w-md rounded-2xl bg-white border border-diner-cream-300 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-diner-cream-200 bg-red-50/60 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-red-100 border border-red-200 flex items-center justify-center text-red-700">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display font-black text-lg text-diner-espresso-900">
                Void / Delete Expense
              </h3>
              <p className="text-xs text-diner-espresso-500">
                Permanent ledger adjustment
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-diner-espresso-400 hover:text-diner-espresso-700 hover:bg-diner-cream-200 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 sm:p-5 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold">
              {error}
            </div>
          )}

          {!isOwner && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 font-semibold">
              Notice: Only the Cafe Owner can delete or void expenses. Managers may update notes or submit corrections.
            </div>
          )}

          <div className="p-3.5 rounded-xl bg-diner-cream-50 border border-diner-cream-200 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-diner-espresso-500">Amount</span>
              <span className="font-display font-black text-base text-diner-burgundy-700">
                {formatCurrency(expense.amount)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-diner-espresso-500">Category</span>
              <span className="text-xs font-semibold capitalize text-diner-espresso-800">
                {expense.category.replace(/_/g, " ")}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-diner-espresso-500">Incurred On</span>
              <span className="text-xs font-medium text-diner-espresso-700">
                {expense.incurredOn}
              </span>
            </div>
            <div className="pt-2 border-t border-diner-cream-200 text-xs text-diner-espresso-700">
              <span className="font-bold">Description: </span>
              {expense.description}
            </div>
          </div>

          <p className="text-xs text-diner-espresso-600">
            Are you sure you want to delete this expense record? An audit entry will be logged with your user identity.
          </p>

          <div className="pt-3 border-t border-diner-cream-200 flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              disabled={isDeleting}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={handleDelete}
              disabled={isDeleting || !isOwner}
              className="font-bold text-xs"
            >
              {isDeleting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                  <span>Deleting...</span>
                </>
              ) : (
                <>
                  <Trash2 className="w-3.5 h-3.5 mr-1.5" />
                  <span>Confirm Delete</span>
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
