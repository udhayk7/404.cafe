"use client";

import { X, Printer, Receipt, ShoppingBag, Phone, User, Calendar, Clock } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import type { OrderFullDetail } from "@/lib/orders/db-service";

interface OrderDetailModalProps {
  isOpen: boolean;
  order: OrderFullDetail | null;
  onClose: () => void;
}

export function OrderDetailModal({ isOpen, order, onClose }: OrderDetailModalProps) {
  if (!isOpen || !order) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="w-full max-w-lg rounded-2xl bg-white border border-diner-cream-300 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-diner-cream-200 bg-diner-cream-50 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-diner-burgundy-50 border border-diner-burgundy-200 flex items-center justify-center text-diner-burgundy-700 font-display font-black text-sm">
              #{order.orderToken}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-display font-black text-lg text-diner-espresso-900">
                  Order Details
                </h3>
                <StatusBadge status={order.status} />
              </div>
              <p className="text-xs text-diner-espresso-500 capitalize">
                {order.orderType} • Placed {new Date(order.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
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

        {/* Modal Body */}
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
          {/* Customer Card */}
          <div className="p-3 rounded-xl bg-diner-cream-50/70 border border-diner-cream-200 grid grid-cols-2 gap-2 text-xs">
            <div>
              <span className="text-[10px] font-bold text-diner-espresso-400 uppercase">Customer</span>
              <p className="font-bold text-diner-espresso-900 mt-0.5">{order.customerName}</p>
            </div>
            <div>
              <span className="text-[10px] font-bold text-diner-espresso-400 uppercase">Phone</span>
              <p className="font-mono text-diner-espresso-800 mt-0.5">{order.customerPhone}</p>
            </div>
          </div>

          {/* Line Items Snapshot */}
          <div className="space-y-2">
            <span className="text-xs font-bold text-diner-espresso-700 uppercase">Items Ordered</span>
            <div className="divide-y divide-diner-cream-200 border border-diner-cream-200 rounded-xl overflow-hidden">
              {order.items && order.items.length > 0 ? (
                order.items.map((item) => (
                  <div key={item.id} className="p-3 bg-white flex items-start justify-between text-xs">
                    <div>
                      <div className="font-bold text-diner-espresso-900">
                        {item.quantity}x {item.productName} ({item.variantName})
                      </div>
                      {item.customisations && item.customisations.length > 0 && (
                        <div className="text-[10px] text-diner-espresso-500 mt-0.5 space-x-1">
                          {item.customisations.map((c: any, cIdx: number) => (
                            <span key={cIdx} className="inline-block bg-diner-cream-100 px-1.5 py-0.5 rounded">
                              {c.name || c.optionName} {c.priceDelta ? `(+₹${c.priceDelta})` : ""}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="text-right font-display font-black text-diner-espresso-900">
                      {formatCurrency(item.itemTotal)}
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-3 text-xs text-diner-espresso-400 text-center">
                  {order.itemsSummary}
                </div>
              )}
            </div>
          </div>

          {/* Financial Breakdown */}
          <div className="p-3.5 rounded-xl bg-diner-cream-50 border border-diner-cream-200 space-y-1.5 text-xs">
            <div className="flex items-center justify-between text-diner-espresso-600">
              <span>Subtotal</span>
              <span className="font-bold">{formatCurrency(order.subtotal)}</span>
            </div>
            {order.taxAmount > 0 && (
              <div className="flex items-center justify-between text-diner-espresso-600">
                <span>Tax (GST)</span>
                <span>+{formatCurrency(order.taxAmount)}</span>
              </div>
            )}
            {order.packagingFee > 0 && (
              <div className="flex items-center justify-between text-diner-espresso-600">
                <span>Packaging Fee</span>
                <span>+{formatCurrency(order.packagingFee)}</span>
              </div>
            )}
            {order.discountAmount > 0 && (
              <div className="flex items-center justify-between text-emerald-600">
                <span>Discount</span>
                <span>-{formatCurrency(order.discountAmount)}</span>
              </div>
            )}
            <div className="pt-2 border-t border-diner-cream-200 flex items-center justify-between font-display font-black text-sm text-diner-espresso-900">
              <span>Total Settled</span>
              <span className="text-diner-burgundy-700 text-base">{formatCurrency(order.totalAmount)}</span>
            </div>
          </div>

          {/* Payment Status */}
          <div className="p-3 rounded-xl bg-white border border-diner-cream-200 flex items-center justify-between text-xs">
            <span className="text-diner-espresso-500 font-medium">Payment Information:</span>
            <span className="font-bold uppercase text-[10px] px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
              {order.paymentMethod || "Online"} • {order.paymentStatus || "PAID"}
            </span>
          </div>

          {/* Actions */}
          <div className="pt-3 border-t border-diner-cream-200 flex items-center justify-end gap-2">
            <Button variant="outline" size="sm" onClick={onClose}>
              Close
            </Button>
            <Button size="sm" onClick={handlePrint} className="font-bold text-xs">
              <Printer className="w-3.5 h-3.5 mr-1.5" />
              <span>Print Receipt</span>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
