"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  AlertCircle,
  ArrowRight,
  RefreshCw,
  ShoppingBag,
  ExternalLink,
  ChevronRight,
  ShieldCheck,
  Utensils,
  RotateCcw,
  QrCode,
  Receipt,
  Sparkles,
} from "lucide-react";
import { useCart } from "@/lib/cart/cart-context";
import { formatCurrency } from "@/lib/utils";
import { generateQRCodeSvg } from "@/lib/utils/qrcode";
import { Button } from "@/components/ui/button";
import { CheckerboardStrip } from "@/components/shared/CheckerboardStrip";
import type { OrderTrackingDetails } from "@/types/orders";

interface VerificationResponse {
  success: boolean;
  status?:
    | "PAID"
    | "PENDING"
    | "ATTEMPT_FAILED"
    | "FAILED"
    | "USER_DROPPED"
    | "CANCELLED"
    | "EXPIRED"
    | "REVIEW_REQUIRED";
  canRetry?: boolean;
  orderId?: string;
  orderToken?: string;
  trackingToken?: string;
  merchantOrderId?: string;
  cfOrderId?: string;
  amount?: number;
  currency?: string;
  customerName?: string;
  orderDetails?: OrderTrackingDetails;
  message?: string;
  error?: string;
}

export function OrderConfirmedClient() {
  const searchParams = useSearchParams();
  const orderRef =
    searchParams.get("order_id") ||
    searchParams.get("merchant_order_id") ||
    searchParams.get("cf_order_id");
  const { clearCart } = useCart();

  const [isLoading, setIsLoading] = useState(true);
  const [data, setData] = useState<VerificationResponse | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [qrSvg, setQrSvg] = useState<string | null>(null);
  const hasClearedCartRef = useRef(false);

  const verifyPayment = useCallback(async () => {
    if (!orderRef) {
      setIsLoading(false);
      setErrorMessage("No order reference provided in the redirect URL.");
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);

    try {
      const response = await fetch(
        `/api/checkout/verify?order_id=${encodeURIComponent(orderRef)}`,
        { method: "GET" }
      );
      const result: VerificationResponse = await response.json();

      setData(result);

      if (
        result.success &&
        (result.status === "PAID" || result.status === "REVIEW_REQUIRED") &&
        !hasClearedCartRef.current
      ) {
        // Clear customer cart upon authoritative payment confirmation
        clearCart();
        hasClearedCartRef.current = true;
      }
    } catch (err: any) {
      console.error("Verification request failed:", err);
      setErrorMessage("Unable to verify payment with server. Please check your connection.");
    } finally {
      setIsLoading(false);
    }
  }, [orderRef, clearCart]);

  useEffect(() => {
    verifyPayment();
  }, [verifyPayment]);

  // Generate QR Code and persist recent order into localStorage
  useEffect(() => {
    if (data?.success && (data.status === "PAID" || data.status === "REVIEW_REQUIRED") && data.trackingToken) {
      const trackingUrl = typeof window !== "undefined"
        ? `${window.location.origin}/track/${data.trackingToken}`
        : `/track/${data.trackingToken}`;

      try {
        const svg = generateQRCodeSvg(trackingUrl, {
          size: 160,
          color: "#8B1E1E",
          bgColor: "#FFFFFF",
          margin: 4,
        });
        setQrSvg(svg);
      } catch (err) {
        console.error("Failed to generate QR code SVG:", err);
      }

      // Persist in device localStorage for 1-click tracking from homepage
      try {
        const stored = localStorage.getItem("404_cafe_recent_orders");
        const existing = stored ? JSON.parse(stored) : [];
        const filtered = existing.filter((item: any) => item.trackingToken !== data.trackingToken);
        const updated = [
          {
            orderToken: data.orderToken || "#A-01",
            trackingToken: data.trackingToken,
            createdAt: new Date().toISOString(),
            totalAmount: data.amount || 0,
            itemCount: data.orderDetails?.items?.length || 1,
            status: data.orderDetails?.status || (data.status === "REVIEW_REQUIRED" ? "payment_received_review_required" : "placed"),
          },
          ...filtered,
        ].slice(0, 5);
        localStorage.setItem("404_cafe_recent_orders", JSON.stringify(updated));
      } catch (storageErr) {
        console.warn("Failed to save order to localStorage:", storageErr);
      }
    }
  }, [data]);

  return (
    <div className="flex flex-col min-h-screen">
      {/* Top Checkerboard */}
      <div className="w-full">
        <CheckerboardStrip variant="bold" height="md" />
      </div>

      <div className="max-w-md sm:max-w-2xl mx-auto px-4 sm:px-6 w-full py-6 flex flex-col gap-6 flex-1 justify-center">
        {/* Loading State */}
        {isLoading && (
          <div className="rounded-3xl border-2 border-[#8B1E1E]/20 bg-[#FAF4EA] p-8 sm:p-12 text-center shadow-lg flex flex-col items-center gap-4">
            <div className="w-16 h-16 rounded-full bg-[#8B1E1E]/10 border border-[#8B1E1E]/20 flex items-center justify-center text-[#8B1E1E] animate-pulse">
              <RefreshCw className="w-8 h-8 animate-spin" />
            </div>
            <div>
              <span className="text-[11px] font-bold uppercase tracking-widest text-[#8B1E1E]">
                Cashfree Gateway Verification
              </span>
              <h2 className="font-script font-bold text-3xl sm:text-4xl text-[#220707] mt-1">
                Verifying Payment...
              </h2>
              <p className="text-xs text-[#523A36] mt-2 max-w-xs mx-auto">
                Authoritatively confirming payment settlement with the bank. Please do not refresh or close this page.
              </p>
            </div>
          </div>
        )}

        {/* Missing Order Reference */}
        {!isLoading && errorMessage && !data && (
          <div className="rounded-3xl border-2 border-[#8B1E1E]/30 bg-[#FAF4EA] p-8 text-center shadow-md flex flex-col items-center gap-4">
            <div className="w-14 h-14 rounded-full bg-amber-100 border border-amber-300 flex items-center justify-center text-amber-800">
              <AlertCircle className="w-8 h-8" />
            </div>
            <div>
              <h2 className="font-script font-bold text-2xl text-[#220707]">
                Order Details Unavailable
              </h2>
              <p className="text-xs text-[#523A36] mt-1 max-w-sm mx-auto">
                {errorMessage}
              </p>
            </div>
            <Button
              asChild
              className="rounded-xl bg-[#8B1E1E] hover:bg-[#701515] text-[#FDF8F0] font-bold text-xs h-10 px-6 mt-2"
            >
              <Link href="/menu">
                <Utensils className="w-4 h-4 mr-2" />
                Return to Diner Menu
              </Link>
            </Button>
          </div>
        )}

        {/* 1. SUCCESS / PAID STATE */}
        {!isLoading && data && data.status === "PAID" && (
          <div className="rounded-3xl border-2 border-green-700/40 bg-[#FAF4EA] p-6 sm:p-8 shadow-xl text-center relative overflow-hidden flex flex-col gap-5">
            {/* Stamp Badge */}
            <div className="inline-flex items-center gap-1.5 bg-green-100 text-green-900 border border-green-300 text-[11px] font-bold uppercase tracking-widest px-3 py-1 rounded-full mx-auto">
              <ShieldCheck className="w-3.5 h-3.5 text-green-700" />
              <span>Payment Verified & Confirmed</span>
            </div>

            {/* Token Callout */}
            <div className="py-2">
              <span className="text-xs font-bold text-[#523A36] uppercase tracking-wider block">
                Your Pickup Callout Token
              </span>
              <div className="inline-block mt-1 px-6 py-2 rounded-2xl bg-[#8B1E1E] text-[#FDF8F0] font-mono font-black text-4xl sm:text-5xl shadow-md border-2 border-[#FAF4EA]">
                {data.orderToken || "#A-01"}
              </div>
              <p className="text-[11px] text-[#523A36] mt-2 font-medium">
                Keep this token handy. The counter will call out this number when your order is fresh off the grill.
              </p>
            </div>

            {/* Vector QR Code for live tracking */}
            {qrSvg && (
              <div className="flex flex-col items-center justify-center p-4 bg-[#FDF8F0] border border-[#8B1E1E]/15 rounded-2xl">
                <div
                  className="w-36 h-36 rounded-xl overflow-hidden border border-[#8B1E1E]/20 shadow-xs flex items-center justify-center bg-white p-2"
                  dangerouslySetInnerHTML={{ __html: qrSvg }}
                />
                <span className="text-[11px] font-bold text-[#8B1E1E] uppercase tracking-wider mt-2.5 flex items-center gap-1">
                  <QrCode className="w-3.5 h-3.5" />
                  Scan to Track on Mobile
                </span>
                <span className="text-[10px] text-[#523A36] mt-0.5">
                  Point any phone camera to track live kitchen preparation
                </span>
              </div>
            )}

            {/* Itemized Order Receipt Breakdown */}
            <div className="p-4 sm:p-5 rounded-2xl bg-[#FDF8F0] border border-[#8B1E1E]/15 text-left text-xs space-y-3">
              <div className="flex justify-between items-center pb-2 border-b border-[#8B1E1E]/10">
                <span className="font-bold text-[#220707] flex items-center gap-1.5">
                  <Receipt className="w-4 h-4 text-[#8B1E1E]" />
                  Itemized Diner Receipt
                </span>
                <span className="font-mono text-green-800 font-bold bg-green-100 px-2 py-0.5 rounded text-[10px]">
                  PAID IN FULL
                </span>
              </div>

              {/* Items List */}
              {data.orderDetails?.items && data.orderDetails.items.length > 0 && (
                <div className="space-y-2 py-1 border-b border-[#8B1E1E]/10">
                  {data.orderDetails.items.map((item, idx) => (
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
              )}

              {/* Price Breakdown */}
              <div className="space-y-1 text-xs text-[#523A36]">
                {data.orderDetails?.subtotal !== undefined && (
                  <div className="flex justify-between">
                    <span>Subtotal:</span>
                    <span className="font-mono text-[#220707]">
                      {formatCurrency(data.orderDetails.subtotal)}
                    </span>
                  </div>
                )}
                {data.orderDetails?.is_tax_applied && Number(data.orderDetails.tax_amount) > 0 && (
                  <div className="flex justify-between text-[11px]">
                    <span>Taxes & GST ({data.orderDetails.tax_rate_applied_snapshot}%):</span>
                    <span className="font-mono text-[#220707]">
                      {formatCurrency(data.orderDetails.tax_amount)}
                    </span>
                  </div>
                )}
                {data.orderDetails?.is_packaging_fee_applied && Number(data.orderDetails.packaging_fee) > 0 && (
                  <div className="flex justify-between text-[11px]">
                    <span>Packaging & Container Fee:</span>
                    <span className="font-mono text-[#220707]">
                      {formatCurrency(data.orderDetails.packaging_fee)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between pt-2 border-t border-[#8B1E1E]/15 font-bold text-sm text-[#220707]">
                  <span>Total Amount Paid:</span>
                  <span className="font-mono text-[#8B1E1E]">
                    {formatCurrency(data.amount || data.orderDetails?.total_amount || 0)}
                  </span>
                </div>
              </div>

              {/* Fulfillment & Notes */}
              <div className="pt-2 border-t border-[#8B1E1E]/10 flex flex-wrap justify-between items-center text-[11px] text-[#523A36]">
                <span>
                  Order Type:{" "}
                  <strong className="text-[#220707]">
                    {data.orderDetails?.order_type === "dine_in" ? "Dine-in" : "Takeaway Pickup"}
                  </strong>
                </span>
                <span>
                  Payment via: <strong className="text-[#220707]">Cashfree Payments</strong>
                </span>
              </div>
              {data.orderDetails?.notes && (
                <div className="text-[11px] text-[#523A36] bg-amber-50/80 p-2 rounded-lg border border-amber-200">
                  <span className="font-semibold text-amber-900">Kitchen Instructions: </span>
                  {data.orderDetails.notes}
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              {data.trackingToken && (
                <Button
                  asChild
                  className="flex-1 rounded-xl bg-[#8B1E1E] hover:bg-[#701515] text-[#FDF8F0] text-xs font-bold h-11 shadow-sm"
                >
                  <Link href={`/track/${data.trackingToken}`}>
                    <span>Track Live Order</span>
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </Link>
                </Button>
              )}
              <Button
                asChild
                variant="outline"
                className="flex-1 rounded-xl border-[#8B1E1E]/30 text-[#8B1E1E] hover:bg-[#8B1E1E]/5 text-xs font-bold h-11"
              >
                <Link href="/menu">
                  <span>Browse Diner Menu</span>
                </Link>
              </Button>
            </div>
          </div>
        )}

        {/* 1B. LATE PAYMENT SUCCESS — MANUAL REVIEW REQUIRED */}
        {!isLoading && data && data.status === "REVIEW_REQUIRED" && (
          <div className="rounded-3xl border-2 border-amber-600/40 bg-[#FAF4EA] p-6 sm:p-8 shadow-xl text-center relative overflow-hidden flex flex-col gap-5">
            <div className="inline-flex items-center gap-1.5 bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-bold uppercase tracking-widest px-3 py-1 rounded-full mx-auto">
              <ShieldCheck className="w-3.5 h-3.5 text-amber-800" />
              <span>Payment Received — Staff Review In Progress</span>
            </div>

            <div className="py-2">
              <span className="text-xs font-bold text-[#523A36] uppercase tracking-wider block">
                Pickup Callout Token
              </span>
              <div className="inline-block mt-1 px-6 py-2 rounded-2xl bg-amber-800 text-[#FDF8F0] font-mono font-black text-4xl sm:text-5xl shadow-md border-2 border-[#FAF4EA]">
                {data.orderToken || "#A-01"}
              </div>
              <p className="text-xs text-[#523A36] mt-3 font-medium max-w-sm mx-auto leading-relaxed">
                We have verified and received your payment of{" "}
                <span className="font-bold text-[#8B1E1E]">
                  {data.amount ? formatCurrency(data.amount) : "your order total"}
                </span>
                . Because payment confirmation took a moment, our diner staff is checking kitchen grill stock to confirm fresh preparation. Please inform the counter.
              </p>
            </div>

            {/* Vector QR Code for live tracking */}
            {qrSvg && (
              <div className="flex flex-col items-center justify-center p-4 bg-[#FDF8F0] border border-[#8B1E1E]/15 rounded-2xl">
                <div
                  className="w-36 h-36 rounded-xl overflow-hidden border border-[#8B1E1E]/20 shadow-xs flex items-center justify-center bg-white p-2"
                  dangerouslySetInnerHTML={{ __html: qrSvg }}
                />
                <span className="text-[11px] font-bold text-[#8B1E1E] uppercase tracking-wider mt-2.5 flex items-center gap-1">
                  <QrCode className="w-3.5 h-3.5" />
                  Scan to Track on Mobile
                </span>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              {data.trackingToken && (
                <Button
                  asChild
                  className="flex-1 rounded-xl bg-[#8B1E1E] hover:bg-[#701515] text-[#FDF8F0] text-xs font-bold h-11 shadow-sm"
                >
                  <Link href={`/track/${data.trackingToken}`}>
                    <span>View Order Tracking</span>
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </Link>
                </Button>
              )}
              <Button
                asChild
                variant="outline"
                className="flex-1 rounded-xl border-[#8B1E1E]/30 text-[#8B1E1E] hover:bg-[#8B1E1E]/5 text-xs font-bold h-11"
              >
                <Link href="/menu">Browse Menu</Link>
              </Button>
            </div>
          </div>
        )}

        {/* 2. PENDING STATE */}
        {!isLoading && data && data.status === "PENDING" && (
          <div className="rounded-3xl border-2 border-amber-500/40 bg-amber-50/70 p-6 sm:p-8 shadow-lg text-center flex flex-col gap-4">
            <div className="w-14 h-14 rounded-full bg-amber-100 border border-amber-300 flex items-center justify-center text-amber-800 mx-auto">
              <Clock className="w-8 h-8 animate-spin" />
            </div>
            <div>
              <span className="text-[11px] font-bold uppercase tracking-widest text-amber-800">
                Settlement In Progress
              </span>
              <h2 className="font-script font-bold text-3xl text-amber-950 mt-1">
                Payment Awaiting Confirmation
              </h2>
              <p className="text-xs text-amber-900 mt-2 max-w-sm mx-auto leading-relaxed">
                Your payment is currently being processed by your bank or UPI app. Please do not re-pay. We will confirm your order as soon as verification completes.
              </p>
            </div>

            {data.orderToken && (
              <div className="inline-block mx-auto bg-amber-100 border border-amber-300 rounded-xl px-4 py-1.5 text-xs font-mono font-bold text-amber-950">
                Pending Order: {data.orderToken}
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <Button
                onClick={() => verifyPayment()}
                className="flex-1 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold h-11 shadow-sm"
              >
                <RefreshCw className="w-4 h-4 mr-2" />
                Check Status Again
              </Button>
              <Button
                asChild
                variant="outline"
                className="flex-1 rounded-xl border-amber-700/30 text-amber-900 hover:bg-amber-100 text-xs font-bold h-11"
              >
                <Link href="/menu">Return to Menu</Link>
              </Button>
            </div>
          </div>
        )}

        {/* 3. RETRYABLE ATTEMPT FAILED / USER DROPPED (ORDER REMAINS ACTIVE & RESERVED) */}
        {!isLoading &&
          data &&
          (data.status === "ATTEMPT_FAILED" || (data.status === "USER_DROPPED" && data.canRetry)) && (
            <div className="rounded-3xl border-2 border-amber-600/40 bg-amber-50/70 p-6 sm:p-8 shadow-lg text-center flex flex-col gap-4">
              <div className="w-14 h-14 rounded-full bg-amber-100 border border-amber-300 flex items-center justify-center text-amber-800 mx-auto">
                <RotateCcw className="w-8 h-8" />
              </div>
              <div>
                <span className="text-[11px] font-bold uppercase tracking-widest text-amber-800">
                  Payment Attempt Incomplete
                </span>
                <h2 className="font-script font-bold text-3xl text-amber-950 mt-1">
                  {data.status === "USER_DROPPED" ? "Payment Window Closed" : "Attempt Declined"}
                </h2>
                <p className="text-xs text-amber-900 mt-2 max-w-sm mx-auto leading-relaxed">
                  {data.message ||
                    "Your payment attempt was not completed. Your order and held stock remain reserved. You can try again with another UPI app, card, or netbanking."}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <Button
                  asChild
                  className="flex-1 rounded-xl bg-[#8B1E1E] hover:bg-[#701515] text-[#FDF8F0] text-xs font-bold h-11 shadow-sm"
                >
                  <Link href="/checkout">
                    <ShoppingBag className="w-4 h-4 mr-2" />
                    Try Payment Again
                  </Link>
                </Button>
                <Button
                  onClick={() => verifyPayment()}
                  variant="outline"
                  className="flex-1 rounded-xl border-amber-700/30 text-amber-900 hover:bg-amber-100 text-xs font-bold h-11"
                >
                  <RefreshCw className="w-4 h-4 mr-2" />
                  Re-check Status
                </Button>
              </div>
            </div>
          )}

        {/* 4. TERMINAL EXPIRED / CANCELLED STATE */}
        {!isLoading &&
          data &&
          (data.status === "EXPIRED" || (data.status === "CANCELLED" && !data.canRetry) || (data.status === "FAILED" && !data.canRetry)) && (
            <div className="rounded-3xl border-2 border-red-500/40 bg-red-50/70 p-6 sm:p-8 shadow-lg text-center flex flex-col gap-4">
              <div className="w-14 h-14 rounded-full bg-red-100 border border-red-300 flex items-center justify-center text-red-700 mx-auto">
                <AlertCircle className="w-8 h-8" />
              </div>
              <div>
                <span className="text-[11px] font-bold uppercase tracking-widest text-red-800">
                  Order Session Terminated
                </span>
                <h2 className="font-script font-bold text-3xl text-red-950 mt-1">
                  Payment Session Expired
                </h2>
                <p className="text-xs text-red-900 mt-2 max-w-sm mx-auto leading-relaxed">
                  {data.message ||
                    "This payment session has expired or was cancelled. Held stock reservations have been safely released."}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <Button
                  asChild
                  className="flex-1 rounded-xl bg-[#8B1E1E] hover:bg-[#701515] text-[#FDF8F0] text-xs font-bold h-11 shadow-sm"
                >
                  <Link href="/menu">
                    <Utensils className="w-4 h-4 mr-2" />
                    Start New Order
                  </Link>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  className="flex-1 rounded-xl border-[#8B1E1E]/30 text-[#8B1E1E] hover:bg-[#8B1E1E]/5 text-xs font-bold h-11"
                >
                  <Link href="/cart">Review Cart</Link>
                </Button>
              </div>
            </div>
          )}
      </div>

      {/* Bottom Checkerboard */}
      <div className="w-full mt-auto">
        <CheckerboardStrip variant="bold" height="md" />
      </div>
    </div>
  );
}
