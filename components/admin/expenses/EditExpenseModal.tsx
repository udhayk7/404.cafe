"use client";

import { useState, useEffect } from "react";
import { X, Edit3, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ExpenseRecord, ExpenseCategory, PaymentMode, UpdateExpenseInput } from "@/types/expenses";
import { VALID_EXPENSE_CATEGORIES, VALID_PAYMENT_MODES } from "@/lib/validations/expenses";

interface EditExpenseModalProps {
  isOpen: boolean;
  expense: ExpenseRecord | null;
  onClose: () => void;
  onSuccess: () => void;
}

const CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  staff: "Staff Wages & Support",
  generator: "Generator & Backup Fuel",
  petrol: "Petrol & Logistics",
  maintenance: "Repairs & Maintenance",
  utilities: "Utilities & Electricity",
  packaging_supplies: "Packaging Supplies",
  miscellaneous: "Miscellaneous Petty Cash",
};

const PAYMENT_MODE_LABELS: Record<PaymentMode, string> = {
  cash: "Cash In Hand",
  bank_transfer: "Bank Transfer (NEFT/IMPS)",
  upi: "UPI (GPay / PhonePe)",
  card: "Debit / Credit Card",
};

export function EditExpenseModal({
  isOpen,
  expense,
  onClose,
  onSuccess,
}: EditExpenseModalProps) {
  const [category, setCategory] = useState<ExpenseCategory>("generator");
  const [amount, setAmount] = useState<string>("");
  const [paymentMode, setPaymentMode] = useState<PaymentMode>("cash");
  const [description, setDescription] = useState<string>("");
  const [incurredOn, setIncurredOn] = useState<string>("");
  const [receiptUrl, setReceiptUrl] = useState<string>("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (expense) {
      setCategory(expense.category);
      setAmount(String(expense.amount));
      setPaymentMode(expense.paymentMode);
      setDescription(expense.description);
      setIncurredOn(expense.incurredOn);
      setReceiptUrl(expense.receiptUrl || "");
      setError(null);
    }
  }, [expense]);

  if (!isOpen || !expense) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const numAmount = parseFloat(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      setError("Please enter a valid expense amount greater than zero.");
      return;
    }
    if (!description.trim()) {
      setError("Please enter an expense description.");
      return;
    }

    setIsSubmitting(true);
    try {
      const payload: UpdateExpenseInput = {
        category,
        amount: numAmount,
        paymentMode,
        description: description.trim(),
        incurredOn,
        receiptUrl: receiptUrl.trim() || null,
      };

      const res = await fetch(`/api/admin/expenses/${expense.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to update expense.");
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || "Failed to update expense.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="w-full max-w-lg rounded-2xl bg-white border border-diner-cream-300 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-diner-cream-200 bg-diner-cream-50 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-diner-mustard-100 border border-diner-mustard-200 flex items-center justify-center text-diner-mustard-700">
              <Edit3 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display font-black text-lg text-diner-espresso-900">
                Edit Expense Entry
              </h3>
              <p className="text-xs text-diner-espresso-500">
                Update notes, payment mode, or corrected amount.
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

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-4 overflow-y-auto">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold">
              {error}
            </div>
          )}

          {/* Category */}
          <div>
            <label className="block text-xs font-bold text-diner-espresso-700 uppercase mb-1">
              Expense Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
              className="w-full h-10 px-3 rounded-xl border border-diner-cream-300 bg-white text-xs text-diner-espresso-900 font-medium focus:outline-none focus:ring-2 focus:ring-diner-burgundy-600"
            >
              {VALID_EXPENSE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>
          </div>

          {/* Amount & Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-diner-espresso-700 uppercase mb-1">
                Amount (₹)
              </label>
              <Input
                type="number"
                step="0.01"
                min="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="h-10 text-xs font-bold"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-diner-espresso-700 uppercase mb-1">
                Incurred On
              </label>
              <Input
                type="date"
                value={incurredOn}
                onChange={(e) => setIncurredOn(e.target.value)}
                className="h-10 text-xs"
                required
              />
            </div>
          </div>

          {/* Payment Mode */}
          <div>
            <label className="block text-xs font-bold text-diner-espresso-700 uppercase mb-1">
              Payment Mode
            </label>
            <select
              value={paymentMode}
              onChange={(e) => setPaymentMode(e.target.value as PaymentMode)}
              className="w-full h-10 px-3 rounded-xl border border-diner-cream-300 bg-white text-xs text-diner-espresso-900 font-medium focus:outline-none focus:ring-2 focus:ring-diner-burgundy-600"
            >
              {VALID_PAYMENT_MODES.map((mode) => (
                <option key={mode} value={mode}>
                  {PAYMENT_MODE_LABELS[mode]}
                </option>
              ))}
            </select>
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-bold text-diner-espresso-700 uppercase mb-1">
              Description / Reason
            </label>
            <Input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="h-10 text-xs"
              required
            />
          </div>

          {/* Receipt URL */}
          <div>
            <label className="block text-xs font-bold text-diner-espresso-700 uppercase mb-1">
              Receipt / Bill Link (Optional)
            </label>
            <Input
              type="url"
              placeholder="https://drive.google.com/..."
              value={receiptUrl}
              onChange={(e) => setReceiptUrl(e.target.value)}
              className="h-10 text-xs"
            />
          </div>

          {/* Footer Actions */}
          <div className="pt-3 border-t border-diner-cream-200 flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              className="font-bold text-xs"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <span>Save Changes</span>
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
