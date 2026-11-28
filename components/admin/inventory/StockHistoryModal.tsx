"use client";

import { useEffect, useState, useCallback } from "react";
import {
  History,
  X,
  Loader2,
  ArrowUpRight,
  ArrowDownLeft,
  RefreshCw,
  SlidersHorizontal,
  Package,
  Trash2,
  Calendar,
  User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type {
  IngredientWithStock,
  InventoryMovementRecord,
  InventoryMovementType,
} from "@/types/inventory";

interface StockHistoryModalProps {
  isOpen: boolean;
  ingredient?: IngredientWithStock | null;
  onClose: () => void;
}

export function StockHistoryModal({
  isOpen,
  ingredient,
  onClose,
}: StockHistoryModalProps) {
  const [movements, setMovements] = useState<InventoryMovementRecord[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<string>("all");

  const fetchMovements = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams();
      if (ingredient?.id) {
        params.append("ingredientId", ingredient.id);
      }
      if (typeFilter !== "all") {
        params.append("movementType", typeFilter);
      }
      params.append("limit", "100");

      const res = await fetch(`/api/inventory/movements?${params.toString()}`);
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to load movement history.");
      }

      setMovements(data.movements || []);
    } catch (err: any) {
      setError(err.message || "An error occurred while fetching audit logs.");
    } finally {
      setIsLoading(false);
    }
  }, [ingredient?.id, typeFilter]);

  useEffect(() => {
    if (isOpen) {
      fetchMovements();
    }
  }, [isOpen, fetchMovements]);

  if (!isOpen) return null;

  function renderMovementBadge(type: InventoryMovementType) {
    switch (type) {
      case "receipt":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-green-100 text-green-800 border border-green-200">
            <ArrowUpRight className="w-3 h-3 text-green-600" />
            Receipt
          </span>
        );
      case "adjustment":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-100 text-blue-800 border border-blue-200">
            <SlidersHorizontal className="w-3 h-3 text-blue-600" />
            Adjustment
          </span>
        );
      case "wastage":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-red-100 text-red-800 border border-red-200">
            <Trash2 className="w-3 h-3 text-red-600" />
            Wastage
          </span>
        );
      case "consumption":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-purple-100 text-purple-800 border border-purple-200">
            <ArrowDownLeft className="w-3 h-3 text-purple-600" />
            Consumption
          </span>
        );
      case "reservation_hold":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
            <Package className="w-3 h-3 text-amber-600" />
            Reservation Hold
          </span>
        );
      case "reservation_release":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-gray-100 text-gray-800 border border-gray-200">
            <RefreshCw className="w-3 h-3 text-gray-600" />
            Reservation Release
          </span>
        );
      case "reconciliation":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-indigo-100 text-indigo-800 border border-indigo-200">
            <SlidersHorizontal className="w-3 h-3 text-indigo-600" />
            Reconciliation
          </span>
        );
      case "opening":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-900 border border-amber-200">
            <Package className="w-3 h-3 text-amber-700" />
            Opening Balance
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-gray-100 text-gray-700">
            {type}
          </span>
        );
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
      <div className="w-full max-w-4xl max-h-[85vh] bg-[#FAF4EA] border-2 border-[#8B1E1E]/30 rounded-3xl shadow-xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-[#8B1E1E] text-[#FDF8F0]">
          <div className="flex items-center gap-2">
            <History className="w-5 h-5 text-[#E5A83B]" />
            <div>
              <h2 className="font-display font-black text-lg">
                Stock Movement Audit Trail
              </h2>
              {ingredient && (
                <p className="text-xs text-[#FAF4EA]/80">
                  {ingredient.name} ({ingredient.sku}) — Current On-Hand: {ingredient.onHandStock} {ingredient.unit}
                </p>
              )}
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-white/10 text-white/80 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Filter bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3 bg-[#F4ECE1] border-b border-[#2A1A17]/10">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-[#2A1A17]/70 uppercase">Filter:</span>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="h-8 px-2.5 rounded-lg border border-[#2A1A17]/20 bg-white text-xs font-semibold text-[#2A1A17] focus:outline-none focus:ring-1 focus:ring-[#8B1E1E]"
            >
              <option value="all">All Movements</option>
              <option value="receipt">Receipts (Restock)</option>
              <option value="adjustment">Adjustments</option>
              <option value="wastage">Wastage</option>
              <option value="consumption">Order Consumption</option>
              <option value="reservation">Checkout Reservations</option>
              <option value="cancellation">Order Cancellations</option>
            </select>
          </div>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => fetchMovements()}
            disabled={isLoading}
            className="h-8 text-xs font-bold text-[#8B1E1E] hover:bg-[#8B1E1E]/10"
          >
            <RefreshCw className={`w-3.5 h-3.5 mr-1 ${isLoading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>

        {/* Content list / table */}
        <div className="flex-1 overflow-y-auto p-6">
          {isLoading && movements.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-[#2A1A17]/60">
              <Loader2 className="w-8 h-8 animate-spin text-[#8B1E1E] mb-2" />
              <p className="text-sm font-semibold">Loading audit logs...</p>
            </div>
          ) : error ? (
            <div className="p-4 text-xs font-semibold text-red-900 bg-red-100 border border-red-300 rounded-xl">
              {error}
            </div>
          ) : movements.length === 0 ? (
            <div className="text-center py-16 text-[#2A1A17]/60">
              <Package className="w-10 h-10 mx-auto mb-2 text-[#2A1A17]/30" />
              <p className="text-sm font-bold text-[#2A1A17]">No stock movements found</p>
              <p className="text-xs text-[#2A1A17]/60 mt-1">
                {ingredient
                  ? "No inventory events have been logged for this ingredient yet."
                  : "No stock movements match your current filter."}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#2A1A17]/10 bg-white rounded-2xl border border-[#2A1A17]/10 overflow-hidden shadow-xs">
              {movements.map((m) => {
                const isPositive = m.quantity > 0;
                const formattedDelta = `${isPositive ? "+" : ""}${m.quantity} ${m.ingredientUnit || ""}`;
                const dateObj = new Date(m.createdAt);

                return (
                  <div
                    key={m.id}
                    className="p-4 hover:bg-[#FAF4EA]/50 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        {renderMovementBadge(m.movementType)}
                        <span className="font-bold text-[#2A1A17] text-sm">
                          {m.ingredientName || "Ingredient"}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#2A1A17]/60">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {dateObj.toLocaleDateString("en-IN", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })}{" "}
                          at{" "}
                          {dateObj.toLocaleTimeString("en-IN", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                        {m.referenceId && (
                          <span className="font-mono bg-[#2A1A17]/5 px-1.5 py-0.5 rounded">
                            Ref: {m.referenceId.slice(0, 8)}...
                          </span>
                        )}
                        {m.staffName && (
                          <span className="flex items-center gap-1">
                            <User className="w-3 h-3" />
                            {m.staffName}
                          </span>
                        )}
                      </div>

                      {m.reason && (
                        <p className="text-[11px] italic text-[#2A1A17]/70 bg-[#FAF4EA] px-2 py-1 rounded border border-[#2A1A17]/5 mt-1 inline-block">
                          &ldquo;{m.reason}&rdquo;
                        </p>
                      )}
                    </div>

                    <div className="text-right sm:self-center shrink-0">
                      <span
                        className={`font-mono font-black text-sm ${
                          isPositive
                            ? "text-green-700"
                            : m.movementType === "wastage"
                            ? "text-red-700"
                            : "text-[#2A1A17]"
                        }`}
                      >
                        {formattedDelta}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 bg-[#F4ECE1] border-t border-[#2A1A17]/10 flex items-center justify-between text-xs text-[#2A1A17]/70">
          <span>
            Showing up to 100 recent movements (immutable audit trail)
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={onClose}
            className="border-[#2A1A17]/20 hover:bg-black/5"
          >
            Close
          </Button>
        </div>
      </div>
    </div>
  );
}
