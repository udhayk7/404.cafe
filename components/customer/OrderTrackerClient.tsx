"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  AlertCircle,
  ArrowRight,
  RefreshCw,
  ShoppingBag,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
  Utensils,
  Sparkles,
  Flame,
  BellRing,
  QrCode,
  Receipt,
  Wifi,
  WifiOff,
} from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { generateQRCodeSvg } from "@/lib/utils/qrcode";
import { calculateWaitTimeDisplay, getStepIndex } from "@/lib/orders/status";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { CheckerboardStrip } from "@/components/shared/CheckerboardStrip";
import { Button } from "@/components/ui/button";
import type { OrderTrackingDetails } from "@/types/orders";
import type { OrderStatus } from "@/types/database";

interface OrderTrackerClientProps {
  initialOrder: OrderTrackingDetails | null;
  token: string;
}

const STEPPER_STAGES = [
  { key: "placed", label: "Order Placed", desc: "Payment settled & confirmed" },
  { key: "accepted", label: "Accepted", desc: "Grill team confirmed ticket" },
  { key: "preparing", label: "On Flat-Top", desc: "Smashed fresh to order" },
  { key: "ready", label: "Ready for Pickup", desc: "Callout at pickup counter" },
  { key: "completed", label: "Completed", desc: "Enjoy your meal!" },
] as const;

function formatTimestamp(isoString?: string | null): string | null {
  if (!isoString) return null;
  try {
    const date = new Date(isoString);
    if (isNaN(date.getTime())) return null;
    return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  } catch {
    return null;
  }
}

export function OrderTrackerClient({ initialOrder, token }: OrderTrackerClientProps) {
  const [order, setOrder] = useState<OrderTrackingDetails | null>(initialOrder);
  const [isLoading, setIsLoading] = useState(!initialOrder);
  const [isPollingUpdating, setIsPollingUpdating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isReceiptOpen, setIsReceiptOpen] = useState(false);
  const [qrSvg, setQrSvg] = useState<string | null>(null);

  // Fetch latest order state
  const fetchOrder = useCallback(async (isSilent = false) => {
    if (!token) return;
    if (!isSilent) setIsLoading(true);

    try {
      const res = await fetch(`/api/orders/track?token=${encodeURIComponent(token)}`);
      const data = await res.json();

      if (!res.ok || !data.success || !data.order) {
        if (!isSilent) {
          setError(data.error || "Order not found. Please verify your tracking link.");
        }
        return;
      }

      setOrder(data.order);
      setError(null);
    } catch (err: any) {
      console.warn("Error polling order update:", err?.message);
      if (!isSilent) {
        setError("Unable to connect to order tracking service.");
      }
    } finally {
      if (!isSilent) setIsLoading(false);
    }
  }, [token]);

  // Initial fetch if initialOrder was null
  useEffect(() => {
    if (!order) {
      fetchOrder();
    }
  }, [fetchOrder, order]);

  // Generate QR Code
  useEffect(() => {
    if (token) {
      const url = typeof window !== "undefined"
        ? `${window.location.origin}/track/${token}`
        : `/track/${token}`;
      try {
        const svg = generateQRCodeSvg(url, { size: 140, color: "#8B1E1E", bgColor: "#FFFFFF", margin: 4 });
        setQrSvg(svg);
      } catch (e) {
        console.warn("QR generation error:", e);
      }
    }
  }, [token]);

  // Sync to device localStorage
  useEffect(() => {
    if (order && order.tracking_token) {
      try {
        const stored = localStorage.getItem("404_cafe_recent_orders");
        const existing = stored ? JSON.parse(stored) : [];
        const filtered = existing.filter((item: any) => item.trackingToken !== order.tracking_token);
        const updated = [
          {
            orderToken: order.order_token,
            trackingToken: order.tracking_token,
            createdAt: order.created_at,
            totalAmount: order.total_amount,
            itemCount: order.items?.length || 1,
            status: order.status,
          },
          ...filtered,
        ].slice(0, 5);
        localStorage.setItem("404_cafe_recent_orders", JSON.stringify(updated));
      } catch (err) {
        console.warn("Failed to sync order to localStorage:", err);
      }
    }
  }, [order]);

  // Authoritative Guest Tracking Mechanism: Secure Server-Side Polling
  // ARCHITECTURAL ASSURANCE:
  // Anonymous guest customers cannot receive orders table row changes via Supabase Realtime
  // because PostgreSQL RLS (orders_select_policy) strictly requires:
  //   (auth.uid() IS NOT NULL AND customer_id = auth.uid()) OR is_staff()
  // Anonymous connections evaluate to FALSE under RLS. We NEVER weaken RLS on orders to anon,
  // as that would expose the cafe's entire order volume.
  // Instead, secure server-side polling against /api/orders/track?token=${token} (which calls
  // the unguessable 128-bit UUID RPC fn_get_order_by_tracking_token) is the authoritative mechanism.
  useEffect(() => {
    if (!order?.id) return;

    // Terminal states stop polling cleanly
    const isTerminal = order.status === "completed" || order.status === "cancelled";
    if (isTerminal) return;

    const pollInterval = setInterval(async () => {
      setIsPollingUpdating(true);
      await fetchOrder(true);
      setIsPollingUpdating(false);
    }, 9000);

    const handleOnline = () => {
      fetchOrder(true);
    };
    window.addEventListener("online", handleOnline);

    return () => {
      clearInterval(pollInterval);
      window.removeEventListener("online", handleOnline);
    };
  }, [order?.id, order?.status, fetchOrder]);

  const waitTime = calculateWaitTimeDisplay(order);
  const currentStep = order ? getStepIndex(order.status) : 0;

  return (
    <div className="flex flex-col min-h-screen">
      {/* Top Checkerboard */}
      <div className="w-full">
        <CheckerboardStrip variant="bold" height="md" />
      </div>

      <div className="max-w-md sm:max-w-2xl mx-auto px-4 sm:px-6 w-full py-6 flex flex-col gap-6 flex-1">
        {/* Loading State */}
        {isLoading && !order && (
          <div className="rounded-3xl border-2 border-[#8B1E1E]/20 bg-[#FAF4EA] p-8 sm:p-12 text-center shadow-lg flex flex-col items-center gap-4 my-auto">
            <div className="w-16 h-16 rounded-full bg-[#8B1E1E]/10 border border-[#8B1E1E]/20 flex items-center justify-center text-[#8B1E1E] animate-pulse">
              <RefreshCw className="w-8 h-8 animate-spin" />
            </div>
            <div>
              <span className="text-[11px] font-bold uppercase tracking-widest text-[#8B1E1E]">
                404 Diner Kitchen
              </span>
              <h2 className="font-script font-bold text-3xl sm:text-4xl text-[#220707] mt-1">
                Connecting to Order Stream...
              </h2>
              <p className="text-xs text-[#523A36] mt-2 max-w-xs mx-auto">
                Retrieving live flat-top grill preparation status for your order.
              </p>
            </div>
          </div>
        )}

        {/* Error State */}
        {!isLoading && error && !order && (
          <div className="rounded-3xl border-2 border-[#8B1E1E]/30 bg-[#FAF4EA] p-8 text-center shadow-md flex flex-col items-center gap-4 my-auto">
            <div className="w-14 h-14 rounded-full bg-red-100 border border-red-300 flex items-center justify-center text-red-700">
              <AlertCircle className="w-8 h-8" />
            </div>
            <div>
              <h2 className="font-script font-bold text-2xl text-[#220707]">
                Order Not Found
              </h2>
              <p className="text-xs text-[#523A36] mt-1 max-w-sm mx-auto">
                {error}
              </p>
            </div>
            <div className="flex gap-3">
              <Button
                onClick={() => fetchOrder()}
                className="rounded-xl bg-[#8B1E1E] hover:bg-[#701515] text-[#FDF8F0] font-bold text-xs h-10 px-5"
              >
                <RefreshCw className="w-4 h-4 mr-2" />
                Try Again
              </Button>
              <Button
                asChild
                variant="outline"
                className="rounded-xl border-[#8B1E1E]/30 text-[#8B1E1E] font-bold text-xs h-10 px-5"
              >
                <Link href="/">Diner Home</Link>
              </Button>
            </div>
          </div>
        )}

        {/* Active Order Tracking Screen */}
        {order && (
          <>
            {/* Top Diner Ticket Card */}
            <div className="rounded-3xl border-2 border-[#8B1E1E]/30 bg-[#FAF4EA] p-6 sm:p-8 shadow-md text-center relative overflow-hidden flex flex-col items-center">
              {/* Realtime Live Pulse Indicator */}
              <div className="flex items-center gap-2 mb-2">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#8B1E1E] text-[#FDF8F0] font-bold text-[11px] uppercase tracking-wider shadow-xs">
                  <Sparkles className="w-3.5 h-3.5 text-[#E5A83B]" />
                  <span>Live Flat-Top Tracker</span>
                </div>
                <div
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FDF8F0] border border-[#8B1E1E]/20 text-[10px] font-medium text-[#523A36]"
                  title={
                    order.status === "completed" || order.status === "cancelled"
                      ? "Order finalized — tracking complete"
                      : "Auto-syncing every 9 seconds via secure token"
                  }
                >
                  {order.status === "completed" || order.status === "cancelled" ? (
                    <>
                      <ShieldCheck className="w-3 h-3 text-green-700" />
                      <span>Finalized</span>
                    </>
                  ) : isPollingUpdating ? (
                    <>
                      <RefreshCw className="w-3 h-3 text-[#8B1E1E] animate-spin" />
                      <span>Syncing...</span>
                    </>
                  ) : (
                    <>
                      <span className="w-1.5 h-1.5 rounded-full bg-[#8B1E1E] animate-pulse" />
                      <span>Auto-Sync (9s)</span>
                    </>
                  )}
                </div>
              </div>

              <span className="text-xs uppercase font-bold text-[#523A36] tracking-widest mt-1">
                Your Pickup Callout Token
              </span>

              {/* Giant Callout Token for Counter Calling */}
              <div className="my-2 px-8 py-2.5 rounded-3xl bg-[#8B1E1E] text-[#FDF8F0] font-mono font-black text-5xl sm:text-6xl shadow-md border-4 border-[#FAF4EA] tracking-wider">
                {order.order_token}
              </div>

              {/* Customer and Order Fulfillment Details */}
              <p className="text-sm font-semibold text-[#220707] mt-1">
                {order.customer_name} •{" "}
                <span className="capitalize">
                  {order.order_type === "dine_in" ? "Dine-in Table" : "Takeaway Pickup"}
                </span>
              </p>

              {/* Status and Wait Time Pill */}
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                <StatusBadge status={order.status} size="md" />
                <span className="text-xs font-bold text-[#8B1E1E] bg-[#8B1E1E]/10 px-3 py-1 rounded-full border border-[#8B1E1E]/15">
                  {waitTime.title}
                </span>
              </div>
              {waitTime.subtitle && (
                <p className="text-[11px] text-[#523A36] mt-1.5 font-medium">
                  {waitTime.subtitle}
                </p>
              )}
            </div>

            {/* Special Review Required Warning */}
            {order.status === "payment_received_review_required" && (
              <div className="rounded-2xl border-2 border-amber-500 bg-amber-50 p-4 text-xs text-amber-950 flex items-start gap-3 shadow-xs">
                <AlertCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-bold text-amber-900 text-sm">
                    Kitchen Review In Progress
                  </h4>
                  <p className="mt-1 leading-relaxed text-amber-900/90">
                    Payment has been securely received. Because payment confirmation completed after stock release, our diner supervisor is confirming grill stock right now. Please notify the counter.
                  </p>
                </div>
              </div>
            )}

            {/* Preparation Stepper Card */}
            {order.status !== "cancelled" && (
              <div className="p-6 rounded-3xl bg-[#FAF4EA] border border-[#8B1E1E]/25 shadow-sm">
                <div className="flex justify-between items-center mb-5 pb-3 border-b border-[#8B1E1E]/15">
                  <h3 className="font-bold text-sm uppercase tracking-wider text-[#220707] flex items-center gap-2">
                    <Flame className="w-4 h-4 text-[#8B1E1E]" />
                    Kitchen Progress
                  </h3>
                  <button
                    onClick={() => fetchOrder(false)}
                    className="text-[11px] text-[#8B1E1E] hover:underline flex items-center gap-1 font-semibold"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Refresh
                  </button>
                </div>

                <div className="space-y-6 relative pl-2">
                  {STEPPER_STAGES.map((step, idx) => {
                    const isPassed = idx < currentStep;
                    const isCurrent = idx === currentStep;
                    const isUpcoming = idx > currentStep;

                    // Determine milestone timestamp
                    let stepTime: string | null = null;
                    if (step.key === "placed") stepTime = formatTimestamp(order.placed_at || order.created_at);
                    else if (step.key === "accepted") stepTime = formatTimestamp(order.accepted_at);
                    else if (step.key === "preparing") stepTime = formatTimestamp(order.prep_started_at);
                    else if (step.key === "ready") stepTime = formatTimestamp(order.ready_at);
                    else if (step.key === "completed") stepTime = formatTimestamp(order.completed_at);

                    return (
                      <div key={step.key} className="flex items-start gap-4 relative group">
                        {/* Connecting Line */}
                        {idx < STEPPER_STAGES.length - 1 && (
                          <div
                            className={`absolute left-4 top-8 -bottom-4 w-0.5 transition-colors ${
                              idx < currentStep ? "bg-[#8B1E1E]" : "bg-[#8B1E1E]/20"
                            }`}
                          />
                        )}

                        {/* Step Marker */}
                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 text-xs font-bold transition-all shadow-xs ${
                            isPassed
                              ? "bg-[#8B1E1E] text-[#FDF8F0]"
                              : isCurrent
                              ? "bg-[#8B1E1E] text-[#FDF8F0] ring-4 ring-[#8B1E1E]/20 animate-pulse"
                              : "bg-[#FDF8F0] border-2 border-[#8B1E1E]/30 text-[#8B1E1E]/60"
                          }`}
                        >
                          {isPassed ? (
                            <CheckCircle2 className="w-5 h-5 text-[#FDF8F0]" />
                          ) : (
                            <span>{idx + 1}</span>
                          )}
                        </div>

                        {/* Step Content */}
                        <div className="flex-1 pt-0.5 flex justify-between items-start">
                          <div>
                            <div className="flex items-center gap-2">
                              <h4
                                className={`text-sm font-bold ${
                                  isCurrent
                                    ? "text-[#8B1E1E] font-black"
                                    : isPassed
                                    ? "text-[#220707]"
                                    : "text-[#523A36]/60"
                                }`}
                              >
                                {step.label}
                              </h4>
                              {isCurrent && (
                                <span className="text-[10px] uppercase font-bold tracking-widest text-[#8B1E1E] bg-[#8B1E1E]/10 px-2 py-0.5 rounded-full border border-[#8B1E1E]/20">
                                  Current
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-[#523A36] mt-0.5">
                              {step.desc}
                            </p>
                          </div>

                          {stepTime && (
                            <span className="text-[11px] font-mono text-[#523A36] font-medium bg-[#FDF8F0] px-2 py-0.5 rounded border border-[#8B1E1E]/10">
                              {stepTime}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Accordion: Itemized Receipt & Order Summary */}
            <div className="rounded-2xl border border-[#8B1E1E]/20 bg-[#FAF4EA] overflow-hidden shadow-xs">
              <button
                onClick={() => setIsReceiptOpen(!isReceiptOpen)}
                className="w-full p-4 flex justify-between items-center text-left hover:bg-[#8B1E1E]/5 transition-colors"
                aria-expanded={isReceiptOpen}
              >
                <div className="flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-[#8B1E1E]" />
                  <span className="text-xs font-bold uppercase tracking-wider text-[#220707]">
                    Order Receipt ({order.items?.length || 0} items)
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-sm text-[#8B1E1E]">
                    {formatCurrency(order.total_amount)}
                  </span>
                  {isReceiptOpen ? (
                    <ChevronUp className="w-4 h-4 text-[#523A36]" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[#523A36]" />
                  )}
                </div>
              </button>

              {isReceiptOpen && (
                <div className="p-4 pt-0 border-t border-[#8B1E1E]/10 text-xs space-y-3 bg-[#FDF8F0]">
                  {/* Items */}
                  <div className="space-y-2 py-2 border-b border-[#8B1E1E]/10">
                    {order.items?.map((item, idx) => (
                      <div key={item.id || idx} className="flex justify-between items-start text-xs">
                        <div className="flex-1 pr-2">
                          <span className="font-bold text-[#220707]">
                            {item.quantity}x {item.product_name}
                          </span>
                          {item.variant_name && item.variant_name !== "Regular" && (
                            <span className="text-[10px] text-[#523A36] block">
                              Size: {item.variant_name}
                            </span>
                          )}
                          {Array.isArray(item.customisations) && item.customisations.length > 0 && (
                            <span className="text-[10px] text-[#523A36]/80 block italic">
                              + {item.customisations.map((c: any) => c.option_name || c.name).join(", ")}
                            </span>
                          )}
                        </div>
                        <span className="font-mono font-medium text-[#220707]">
                          {formatCurrency(item.item_total)}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Calculations */}
                  <div className="space-y-1 text-xs text-[#523A36]">
                    <div className="flex justify-between">
                      <span>Subtotal:</span>
                      <span className="font-mono text-[#220707]">{formatCurrency(order.subtotal)}</span>
                    </div>
                    {order.is_tax_applied && Number(order.tax_amount) > 0 && (
                      <div className="flex justify-between text-[11px]">
                        <span>Taxes & GST ({order.tax_rate_applied_snapshot}%):</span>
                        <span className="font-mono text-[#220707]">{formatCurrency(order.tax_amount)}</span>
                      </div>
                    )}
                    {order.is_packaging_fee_applied && Number(order.packaging_fee) > 0 && (
                      <div className="flex justify-between text-[11px]">
                        <span>Packaging & Container Fee:</span>
                        <span className="font-mono text-[#220707]">{formatCurrency(order.packaging_fee)}</span>
                      </div>
                    )}
                    <div className="flex justify-between pt-2 border-t border-[#8B1E1E]/15 font-bold text-sm text-[#220707]">
                      <span>Total:</span>
                      <span className="font-mono text-[#8B1E1E]">{formatCurrency(order.total_amount)}</span>
                    </div>
                  </div>

                  {order.notes && (
                    <div className="p-2 rounded bg-amber-50 border border-amber-200 text-[11px] text-[#523A36]">
                      <strong className="text-amber-900">Notes: </strong>
                      {order.notes}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* QR Code Sharing Card */}
            {qrSvg && (
              <div className="p-4 rounded-2xl bg-[#FAF4EA] border border-[#8B1E1E]/20 text-center flex flex-col items-center gap-2">
                <span className="text-xs font-bold text-[#8B1E1E] uppercase tracking-wider flex items-center gap-1.5">
                  <QrCode className="w-4 h-4" />
                  Order Tracking QR Code
                </span>
                <div
                  className="w-32 h-32 rounded-xl overflow-hidden border border-[#8B1E1E]/20 shadow-xs flex items-center justify-center bg-white p-2"
                  dangerouslySetInnerHTML={{ __html: qrSvg }}
                />
                <p className="text-[11px] text-[#523A36]">
                  Scan or bookmark this page to check back on your order status anytime.
                </p>
              </div>
            )}

            {/* Navigation Actions */}
            <div className="flex gap-3 pt-2">
              <Button
                asChild
                className="flex-1 rounded-xl bg-[#8B1E1E] hover:bg-[#701515] text-[#FDF8F0] font-bold text-xs h-11 shadow-sm"
              >
                <Link href="/menu">
                  <Utensils className="w-4 h-4 mr-2" />
                  Order More
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                className="flex-1 rounded-xl border-[#8B1E1E]/30 text-[#8B1E1E] font-bold text-xs h-11"
              >
                <Link href="/">Back to Home</Link>
              </Button>
            </div>
          </>
        )}
      </div>

      {/* Bottom Checkerboard */}
      <div className="w-full mt-auto">
        <CheckerboardStrip variant="bold" height="md" />
      </div>
    </div>
  );
}
