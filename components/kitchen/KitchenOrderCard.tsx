"use client";

import { useState, useEffect } from "react";
import {
  Clock,
  ArrowRight,
  AlertCircle,
  Loader2,
  Phone,
  Flame,
  ChefHat,
  CheckCircle2,
  Bell,
} from "lucide-react";
import type { KitchenOrder } from "@/types/kitchen";
import { KITCHEN_ACTION_CONFIG } from "@/lib/kitchen/status-machine";

interface KitchenOrderCardProps {
  order: KitchenOrder;
  onAdvanceStatus: (orderId: string, nextStatus: string) => Promise<void>;
}

export function KitchenOrderCard({ order, onAdvanceStatus }: KitchenOrderCardProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [elapsedMinutes, setElapsedMinutes] = useState<number>(0);

  // Compute live elapsed timer
  useEffect(() => {
    const updateElapsed = () => {
      let baselineTime: string | null = null;
      if (order.status === "placed") baselineTime = order.placedAt || order.createdAt;
      else if (order.status === "accepted") baselineTime = order.acceptedAt || order.createdAt;
      else if (order.status === "preparing") baselineTime = order.prepStartedAt || order.createdAt;
      else if (order.status === "ready") baselineTime = order.readyAt || order.createdAt;
      else baselineTime = order.createdAt;

      if (baselineTime) {
        const ms = Date.now() - new Date(baselineTime).getTime();
        const mins = Math.max(0, Math.floor(ms / 60000));
        setElapsedMinutes(mins);
      }
    };

    updateElapsed();
    const interval = setInterval(updateElapsed, 30000);
    return () => clearInterval(interval);
  }, [order]);

  const action = KITCHEN_ACTION_CONFIG[order.status];

  const handleAction = async () => {
    if (!action || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await onAdvanceStatus(order.id, action.nextStatus);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Timer Color Coding for Preparing orders
  // - Target prep time = order.estimatedPrepTimeMinutes (default 15m)
  // - Normal (< Target - 3): Green
  // - Warning (Target - 3 to Target): Yellow/Amber
  // - Overdue (> Target): Pulsing Red
  const targetPrepMins = order.estimatedPrepTimeMinutes || 15;
  const isPreparing = order.status === "preparing";
  const isOverdue = isPreparing && elapsedMinutes >= targetPrepMins;
  const isNearTarget = isPreparing && elapsedMinutes >= targetPrepMins - 3 && !isOverdue;

  let timerColorClass = "text-diner-espresso-700 bg-diner-cream-200 border-diner-cream-300";
  if (isPreparing) {
    if (isOverdue) {
      timerColorClass = "text-red-900 bg-red-100 border-red-300 font-extrabold animate-pulse";
    } else if (isNearTarget) {
      timerColorClass = "text-amber-900 bg-amber-100 border-amber-300 font-extrabold";
    } else {
      timerColorClass = "text-green-900 bg-green-100 border-green-300 font-bold";
    }
  }

  return (
    <div className="flex flex-col rounded-3xl bg-white border-2 border-diner-cream-300 shadow-diner transition-all overflow-hidden">
      {/* Top Header Strip */}
      <div className="p-3.5 sm:p-4 bg-diner-cream-50 border-b border-diner-cream-300 flex items-center justify-between">
        <div className="flex items-center gap-2 sm:gap-2.5">
          {/* Prominent Daily Order Token */}
          <span className="font-display font-black text-2xl sm:text-3xl text-diner-burgundy-600 leading-none tracking-tight">
            {order.orderToken}
          </span>
          <span className="text-[10px] sm:text-[11px] font-black uppercase tracking-wider px-2 py-0.5 rounded-lg bg-diner-cream-200 text-diner-espresso-800 border border-diner-cream-300">
            {order.orderType === "dine_in" ? "Dine-in" : "Takeaway"}
          </span>
        </div>

        {/* Dynamic Elapsed Timer Badge */}
        <div
          className={`flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-xl border ${timerColorClass}`}
        >
          <Clock className="w-3.5 h-3.5 shrink-0" />
          {isPreparing ? (
            <span>
              {elapsedMinutes}m / {targetPrepMins}m
              {isOverdue && <span className="ml-1 text-red-600 font-black">LATE</span>}
            </span>
          ) : (
            <span>{elapsedMinutes}m ago</span>
          )}
        </div>
      </div>

      {/* Customer Name & Sub-details */}
      <div className="px-4 py-2 flex items-center justify-between text-xs text-diner-espresso-600 border-b border-diner-cream-200 bg-white">
        <span className="font-bold text-diner-espresso-950 truncate max-w-[200px]">
          {order.customerName}
        </span>
        <div className="flex items-center gap-2">
          {order.customerPhone && (
            <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-mono text-diner-espresso-500">
              <Phone className="w-3 h-3" />
              {order.customerPhone.slice(-4)}
            </span>
          )}
          <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-green-50 text-green-800 border border-green-200">
            Paid
          </span>
        </div>
      </div>

      {/* Cooking Notes Callout (Amber Highlighted Box) */}
      {order.notes && (
        <div className="mx-3 mt-2.5 p-2.5 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 text-xs flex items-start gap-2 font-medium">
          <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold uppercase tracking-wider text-[10px] text-amber-800 block">
              Special Cooking Instruction:
            </span>
            <span>{order.notes}</span>
          </div>
        </div>
      )}

      {/* Line Items & Customisation Modifiers */}
      <div className="p-4 flex-1 space-y-3.5 divide-y divide-diner-cream-200">
        {order.items.map((item) => (
          <div key={item.id} className="pt-2 first:pt-0">
            <div className="flex items-start justify-between gap-2">
              <span className="font-display font-black text-base text-diner-espresso-950 leading-tight">
                <span className="text-diner-burgundy-600 font-black mr-1.5">{item.quantity}x</span>
                {item.productName}
              </span>
              <span className="text-xs font-black uppercase tracking-wider text-diner-burgundy-700 bg-diner-burgundy-50 px-2 py-0.5 rounded-lg border border-diner-burgundy-200 shrink-0">
                {item.variantName}
              </span>
            </div>

            {/* Customisation Badges: Strikethrough Exclusions & Golden Addons */}
            {item.customisations && item.customisations.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {item.customisations.map((c, cIdx) => (
                  <span
                    key={cIdx}
                    className={`text-[11px] font-black px-2 py-0.5 rounded-lg border tracking-tight ${
                      c.isExclusion
                        ? "bg-red-50 text-red-800 border-red-300 line-through"
                        : c.isAddon
                        ? "bg-amber-100 text-amber-950 border-amber-300 font-extrabold shadow-xs"
                        : "bg-diner-cream-100 text-diner-espresso-800 border-diner-cream-300"
                    }`}
                  >
                    {c.name}
                  </span>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Action Button: Single Tap Progression */}
      {action && (
        <div className="p-3 bg-diner-cream-50 border-t border-diner-cream-300">
          <button
            type="button"
            onClick={handleAction}
            disabled={isSubmitting}
            className={`w-full py-3.5 px-4 rounded-2xl text-xs sm:text-sm font-black uppercase tracking-wider flex items-center justify-center gap-2 shadow-diner-sm active:scale-98 transition-all disabled:opacity-60 disabled:cursor-not-allowed ${action.buttonColor}`}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Advancing Order...</span>
              </>
            ) : (
              <>
                <span>{action.label}</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
