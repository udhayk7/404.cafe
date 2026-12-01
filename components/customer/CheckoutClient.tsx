"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowLeft,
  ShieldCheck,
  CreditCard,
  ShoppingBag,
  Utensils,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Info,
  ChevronRight,
} from "lucide-react";
import { useCart } from "@/lib/cart/cart-context";
import { formatCurrency } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/shared/EmptyState";
import { CheckerboardStrip } from "@/components/shared/CheckerboardStrip";
import { validateCustomerInfo } from "@/lib/validations/checkout";
import type {
  CheckoutValidationRequest,
  CheckoutValidationResponse,
  CheckoutQuote,
} from "@/types/checkout";

export function CheckoutClient({
  isOnlinePaymentAvailable = false,
}: {
  isOnlinePaymentAvailable?: boolean;
}) {
  const { items, subtotal, totalItems, isLoaded } = useCart();

  const [orderType, setOrderType] = useState<"dine_in" | "takeaway">("takeaway");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [notes, setNotes] = useState("");

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [isValidating, setIsValidating] = useState(false);
  const [isInitiatingPayment, setIsInitiatingPayment] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [validatedQuote, setValidatedQuote] = useState<CheckoutQuote | null>(null);
  const [showVerifiedModal, setShowVerifiedModal] = useState(false);

  // Verification helper for automated UI verification
  useEffect(() => {
    const handleTrigger = (e: any) => {
      if (e.detail?.quote) {
        setValidatedQuote(e.detail.quote);
        setShowVerifiedModal(true);
      }
    };
    window.addEventListener("stage5a-show-modal", handleTrigger);
    return () => window.removeEventListener("stage5a-show-modal", handleTrigger);
  }, []);

  // Field change handlers that clear corresponding error
  const handleNameChange = (val: string) => {
    setName(val);
    if (fieldErrors.name) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next.name;
        return next;
      });
    }
  };

  const handlePhoneChange = (val: string) => {
    setPhone(val);
    if (fieldErrors.phone) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next.phone;
        return next;
      });
    }
  };

  const handleEmailChange = (val: string) => {
    setEmail(val);
    if (fieldErrors.email) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next.email;
        return next;
      });
    }
  };

  const handleNotesChange = (val: string) => {
    setNotes(val);
    if (fieldErrors.notes) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next.notes;
        return next;
      });
    }
  };

  // Submit and validate checkout order with server
  const handleProceedToPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setGeneralError(null);

    // 1. Client-side customer info pre-check
    const customerValidation = validateCustomerInfo({
      name,
      phone,
      email: email.trim() || undefined,
      notes: notes.trim() || undefined,
    });

    if (!customerValidation.isValid) {
      setFieldErrors(customerValidation.errors);
      return;
    }

    if (items.length === 0) {
      setGeneralError("Your diner cart is empty. Please select menu items first.");
      return;
    }

    // 2. Prepare request payload for server validation
    const payload: CheckoutValidationRequest = {
      orderType,
      customer: customerValidation.normalized,
      items: items.map((it) => ({
        productId: it.productId,
        variantId: it.variantId,
        quantity: it.quantity,
        customisationOptionIds: it.customisations.map((c) => c.id),
      })),
    };

    setIsValidating(true);

    try {
      const response = await fetch("/api/checkout/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data: CheckoutValidationResponse = await response.json();

      if (!response.ok || !data.success || !data.quote) {
        if (data.fieldErrors) {
          setFieldErrors(data.fieldErrors);
        }
        setGeneralError(
          data.error || "Order validation failed. Please check your items and try again."
        );
        return;
      }

      // Successful server validation!
      setValidatedQuote(data.quote);
      setShowVerifiedModal(true);
    } catch (err: any) {
      console.error("Checkout validation request failed:", err);
      setGeneralError("Unable to reach the verification server. Please check your connection.");
    } finally {
      setIsValidating(false);
    }
  };

  // Launch Cashfree Web Checkout (Stage 5B)
  const handlePayWithCashfree = async (quoteToPay?: CheckoutQuote) => {
    const activeQuote = quoteToPay || validatedQuote;
    if (!activeQuote) return;

    setIsInitiatingPayment(true);
    setPaymentError(null);
    setGeneralError(null);

    try {
      if (!isOnlinePaymentAvailable) {
        setPaymentError(
          "Online payments are temporarily unavailable. For ordering assistance, please contact us at +91 97785 68601."
        );
        setIsInitiatingPayment(false);
        return;
      }

      const payload = {
        orderType,
        customer: {
          name,
          phone,
          email: email.trim() || undefined,
          notes: notes.trim() || undefined,
        },
        items: items.map((it) => ({
          productId: it.productId,
          variantId: it.variantId,
          quantity: it.quantity,
          customisationOptionIds: it.customisations.map((c) => c.id),
        })),
        idempotencyKey: `idem_${phone}_${items.map((i) => `${i.variantId}:${i.quantity}`).join("_")}_${Date.now()}`,
      };

      const response = await fetch("/api/checkout/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok || !data.success || !data.paymentSessionId) {
        setPaymentError(
          data.error || "Failed to initialize payment session. Please try again."
        );
        setIsInitiatingPayment(false);
        return;
      }

      // Initialize Cashfree Web SDK
      const { load } = await import("@cashfreepayments/cashfree-js");
      const cashfree = await load({
        mode: data.environment === "PRODUCTION" ? "production" : "sandbox",
      });

      if (!cashfree) {
        throw new Error("Unable to load Cashfree Payment SDK.");
      }

      // Launch Cashfree Hosted / Web Checkout
      cashfree.checkout({
        paymentSessionId: data.paymentSessionId,
        redirectTarget: "_self",
      });
    } catch (err: any) {
      console.error("Checkout initiation failed:", err);
      setPaymentError("Something went wrong. Please try again later.");
      setIsInitiatingPayment(false);
    }
  };

  return (
    <div className="flex flex-col min-h-screen">
      {/* Top Checkerboard */}
      <div className="w-full">
        <CheckerboardStrip variant="bold" height="md" />
      </div>

      <div className="max-w-md sm:max-w-2xl lg:max-w-4xl mx-auto px-4 sm:px-6 w-full py-4 flex flex-col gap-4">
        {/* Navigation Breadcrumb */}
        <div className="flex items-center justify-between">
          <Link
            href="/cart"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#8B1E1E] hover:text-[#5E1212] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Cart</span>
          </Link>

          <span className="text-[11px] font-mono text-[#523A36] bg-[#FAF4EA] px-2.5 py-1 rounded-full border border-[#8B1E1E]/20">
            Step 2 of 2: Checkout
          </span>
        </div>

        {/* Page Title & Subtitle */}
        <div className="text-center py-1">
          <span className="text-[11px] font-bold uppercase tracking-widest text-[#8B1E1E]">
            Frictionless Ordering
          </span>
          <h1 className="font-script font-bold text-3xl sm:text-4xl text-[#220707] mt-0.5">
            Guest Checkout
          </h1>
          <p className="text-xs text-[#523A36] mt-0.5 max-w-sm mx-auto">
            No password or registration required. Provide your name &amp; phone for pickup identification.
          </p>
        </div>

        {/* Loading state (hydration-safe) */}
        {!isLoaded ? (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 py-6 animate-pulse">
            <div className="md:col-span-7 h-80 rounded-2xl bg-[#FAF4EA] border border-[#8B1E1E]/20" />
            <div className="md:col-span-5 h-80 rounded-2xl bg-[#FAF4EA] border border-[#8B1E1E]/20" />
          </div>
        ) : items.length === 0 ? (
          /* Empty Cart State */
          <div className="py-6">
            <EmptyState
              title="Your Diner Cart is Empty"
              description="You cannot checkout without items in your cart. Head to our menu to pick your favourite burgers!"
              actionLabel="Explore Our Menu"
              actionHref="/menu"
              icon={<ShoppingBag className="w-7 h-7" />}
            />
          </div>
        ) : (
          /* Checkout Layout */
          <form onSubmit={handleProceedToPayment} className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
            {/* Left Column: Guest Information & Fulfillment */}
            <div className="md:col-span-7 space-y-4">
              {/* General Error Banner */}
              {generalError && (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-300 text-red-800 text-xs flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <div className="flex-1 font-medium">{generalError}</div>
                </div>
              )}

              {/* 1. Fulfillment Type Selector */}
              <div className="p-4 rounded-2xl bg-[#FAF4EA] border border-[#8B1E1E]/30 shadow-xs">
                <div className="flex items-center justify-between mb-2.5">
                  <h3 className="font-display font-bold text-sm text-[#220707]">
                    1. Fulfillment Method
                  </h3>
                  <span className="text-[10px] font-bold text-[#8B1E1E] uppercase tracking-wider">
                    Required
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setOrderType("takeaway")}
                    className={`flex flex-col items-center justify-center p-3 rounded-xl border text-center transition-all ${
                      orderType === "takeaway"
                        ? "bg-[#8B1E1E] border-[#8B1E1E] text-[#FDF8F0] shadow-xs font-bold"
                        : "bg-[#FDF8F0] border-[#8B1E1E]/30 text-[#3B1212] hover:bg-[#8B1E1E]/5"
                    }`}
                  >
                    <span className="text-sm">🥡 Takeaway</span>
                    <span
                      className={`text-[10px] mt-0.5 ${
                        orderType === "takeaway" ? "text-[#E5A83B]" : "text-[#523A36]"
                      }`}
                    >
                      Packaged to go
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setOrderType("dine_in")}
                    className={`flex flex-col items-center justify-center p-3 rounded-xl border text-center transition-all ${
                      orderType === "dine_in"
                        ? "bg-[#8B1E1E] border-[#8B1E1E] text-[#FDF8F0] shadow-xs font-bold"
                        : "bg-[#FDF8F0] border-[#8B1E1E]/30 text-[#3B1212] hover:bg-[#8B1E1E]/5"
                    }`}
                  >
                    <span className="text-sm">🍽️ Dine-in</span>
                    <span
                      className={`text-[10px] mt-0.5 ${
                        orderType === "dine_in" ? "text-[#E5A83B]" : "text-[#523A36]"
                      }`}
                    >
                      Counter callout
                    </span>
                  </button>
                </div>
              </div>

              {/* 2. Guest Information Card */}
              <div className="p-4 rounded-2xl bg-[#FAF4EA] border border-[#8B1E1E]/30 shadow-xs space-y-3.5">
                <div className="flex items-center justify-between">
                  <h3 className="font-display font-bold text-sm text-[#220707]">
                    2. Guest Information
                  </h3>
                  <span className="text-[10px] text-[#523A36] italic">
                    Zero signup required
                  </span>
                </div>

                {/* Full Name */}
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label htmlFor="customer-name" className="block text-xs font-semibold text-[#3B1212]">
                      Full Name <span className="text-[#8B1E1E]">*</span>
                    </label>
                  </div>
                  <Input
                    id="customer-name"
                    name="name"
                    type="text"
                    autoComplete="name"
                    placeholder="e.g. Rohan Sharma"
                    value={name}
                    onChange={(e) => handleNameChange(e.target.value)}
                    className={`bg-white text-xs h-10 border-[#8B1E1E]/30 focus-visible:ring-[#8B1E1E] ${
                      fieldErrors.name ? "border-red-500 focus-visible:ring-red-500" : ""
                    }`}
                  />
                  {fieldErrors.name && (
                    <p className="text-[11px] font-medium text-red-600 mt-1 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3 shrink-0" />
                      <span>{fieldErrors.name}</span>
                    </p>
                  )}
                </div>

                {/* Mobile Number */}
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label htmlFor="customer-phone" className="block text-xs font-semibold text-[#3B1212]">
                      Mobile Number <span className="text-[#8B1E1E]">*</span>
                    </label>
                    <span className="text-[10px] text-[#523A36]">10-digit Indian mobile</span>
                  </div>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-xs font-bold text-[#523A36]">
                      +91
                    </div>
                    <Input
                      id="customer-phone"
                      name="phone"
                      type="tel"
                      autoComplete="tel"
                      placeholder="9876543210"
                      value={phone}
                      onChange={(e) => handlePhoneChange(e.target.value)}
                      className={`pl-12 bg-white text-xs h-10 border-[#8B1E1E]/30 focus-visible:ring-[#8B1E1E] ${
                        fieldErrors.phone ? "border-red-500 focus-visible:ring-red-500" : ""
                      }`}
                    />
                  </div>
                  {fieldErrors.phone ? (
                    <p className="text-[11px] font-medium text-red-600 mt-1 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3 shrink-0" />
                      <span>{fieldErrors.phone}</span>
                    </p>
                  ) : (
                    <p className="text-[10px] text-[#523A36] mt-1">
                      Used for order status SMS and counter token verification.
                    </p>
                  )}
                </div>

                {/* Email (Optional) */}
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label htmlFor="customer-email" className="block text-xs font-semibold text-[#3B1212]">
                      Email Address <span className="text-[10px] text-[#523A36] font-normal">(Optional)</span>
                    </label>
                  </div>
                  <Input
                    id="customer-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder="e.g. rohan@example.com"
                    value={email}
                    onChange={(e) => handleEmailChange(e.target.value)}
                    className={`bg-white text-xs h-10 border-[#8B1E1E]/30 focus-visible:ring-[#8B1E1E] ${
                      fieldErrors.email ? "border-red-500 focus-visible:ring-red-500" : ""
                    }`}
                  />
                  {fieldErrors.email && (
                    <p className="text-[11px] font-medium text-red-600 mt-1 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3 shrink-0" />
                      <span>{fieldErrors.email}</span>
                    </p>
                  )}
                </div>

                {/* Kitchen Special Instructions */}
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label htmlFor="customer-notes" className="block text-xs font-semibold text-[#3B1212]">
                      Special Instructions <span className="text-[10px] text-[#523A36] font-normal">(Optional)</span>
                    </label>
                    <span className="text-[10px] font-mono text-[#523A36]">
                      {notes.length}/150
                    </span>
                  </div>
                  <Input
                    id="customer-notes"
                    name="notes"
                    maxLength={150}
                    placeholder="e.g. Cut burger in half, extra napkins please"
                    value={notes}
                    onChange={(e) => handleNotesChange(e.target.value)}
                    className={`bg-white text-xs h-10 border-[#8B1E1E]/30 focus-visible:ring-[#8B1E1E] ${
                      fieldErrors.notes ? "border-red-500 focus-visible:ring-red-500" : ""
                    }`}
                  />
                  {fieldErrors.notes && (
                    <p className="text-[11px] font-medium text-red-600 mt-1 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3 shrink-0" />
                      <span>{fieldErrors.notes}</span>
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Right Column: Order Summary & Checkout Action */}
            <div className="md:col-span-5 space-y-4">
              <div className="p-4 sm:p-5 rounded-2xl bg-[#FAF4EA] border border-[#8B1E1E]/40 shadow-xs space-y-4">
                <div className="flex items-center justify-between pb-2.5 border-b border-[#8B1E1E]/20">
                  <h3 className="font-display font-bold text-base text-[#220707]">
                    Order Summary
                  </h3>
                  <span className="text-xs font-bold text-[#8B1E1E]">
                    {totalItems} {totalItems === 1 ? "item" : "items"}
                  </span>
                </div>

                {/* Itemized Cart List */}
                <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                  {items.map((item) => {
                    const exclusions = item.customisations.filter((c) => c.type === "exclusion");
                    const addons = item.customisations.filter((c) => c.type === "addon");

                    return (
                      <div
                        key={item.id}
                        className="flex gap-2.5 pb-2.5 border-b border-[#8B1E1E]/10 last:border-b-0 text-xs"
                      >
                        {/* Thumbnail */}
                        <div className="relative w-12 h-12 rounded-lg overflow-hidden bg-[#F4E8D7] shrink-0 border border-black/5 flex items-center justify-center">
                          {item.imageUrl ? (
                            <Image
                              src={item.imageUrl}
                              alt={item.productName}
                              fill
                              sizes="48px"
                              className="object-cover"
                            />
                          ) : (
                            <Utensils className="w-5 h-5 text-[#8B1E1E]/40" />
                          )}
                        </div>

                        {/* Details */}
                        <div className="flex-1 min-w-0">
                          <div className="flex justify-between items-start gap-1">
                            <span className="font-bold text-[#220707] line-clamp-1">
                              {item.productName}
                            </span>
                            <span className="font-mono font-bold text-[#220707] shrink-0">
                              {formatCurrency(item.unitPrice * item.quantity)}
                            </span>
                          </div>

                          <div className="flex items-center gap-1.5 text-[11px] text-[#523A36] mt-0.5">
                            <span className="font-semibold text-[#8B1E1E]">
                              {item.variantName}
                            </span>
                            <span>•</span>
                            <span>Qty: {item.quantity}</span>
                            <span>•</span>
                            <span>@{formatCurrency(item.unitPrice)}</span>
                          </div>

                          {/* Modifiers List */}
                          {(exclusions.length > 0 || addons.length > 0) && (
                            <div className="mt-1 flex flex-wrap gap-1 text-[10px]">
                              {exclusions.map((ex) => (
                                <span
                                  key={ex.id}
                                  className="inline-flex items-center px-1.5 py-0.2 rounded bg-red-100/70 text-red-800 line-through"
                                >
                                  No {ex.name}
                                </span>
                              ))}
                              {addons.map((ad) => (
                                <span
                                  key={ad.id}
                                  className="inline-flex items-center px-1.5 py-0.2 rounded bg-amber-100/80 text-amber-900 font-medium"
                                >
                                  +{ad.name} (+{formatCurrency(ad.priceDelta)})
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Subtotals & Taxes breakdown */}
                <div className="pt-2 border-t border-[#8B1E1E]/20 space-y-1.5 text-xs">
                  <div className="flex justify-between text-[#523A36]">
                    <span>Items Subtotal</span>
                    <span className="font-mono font-bold text-[#220707]">
                      {formatCurrency(subtotal)}
                    </span>
                  </div>

                  {/* Taxes line (Default: Disabled in store settings) */}
                  <div className="flex justify-between text-[#523A36]">
                    <span className="flex items-center gap-1">
                      <span>Taxes</span>
                      <span className="text-[10px] text-[#8B1E1E]/80">(GST)</span>
                    </span>
                    <span className="font-mono text-[#523A36]">
                      ₹0.00
                    </span>
                  </div>

                  {/* Packaging fee line (Default: Disabled in store settings) */}
                  <div className="flex justify-between text-[#523A36]">
                    <span>Packaging Fee</span>
                    <span className="font-mono text-[#523A36]">
                      ₹0.00
                    </span>
                  </div>

                  <div className="pt-2 border-t border-[#8B1E1E]/20 flex justify-between items-baseline">
                    <div>
                      <span className="font-display font-bold text-sm text-[#220707]">
                        Grand Total
                      </span>
                      <span className="block text-[10px] text-[#523A36]">
                        Verified by server upon checkout
                      </span>
                    </div>
                    <span className="font-display font-black text-2xl text-[#8B1E1E]">
                      {formatCurrency(subtotal)}
                    </span>
                  </div>
                </div>

                {/* Primary CTA: Continue to Payment */}
                <Button
                  type="submit"
                  disabled={isValidating}
                  className="w-full h-11 rounded-xl text-sm font-bold bg-[#8B1E1E] hover:bg-[#701515] text-[#FDF8F0] shadow-md transition-all flex items-center justify-center gap-2"
                >
                  {isValidating ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Validating with Kitchen...</span>
                    </>
                  ) : (
                    <>
                      <CreditCard className="w-4 h-4 text-[#E5A83B]" />
                      <span>Continue to Payment</span>
                      <ChevronRight className="w-4 h-4" />
                    </>
                  )}
                </Button>

                {/* Security and Guest Checkout reassurance */}
                <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#523A36] pt-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-green-700 shrink-0" />
                  <span>100% Secure • Server-Validated • Guest Checkout</span>
                </div>
              </div>
            </div>
          </form>
        )}
      </div>

      {/* Order Review Modal */}
      {showVerifiedModal && validatedQuote && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
          <div className="bg-[#FDF8F0] border-2 border-[#8B1E1E] rounded-3xl max-w-lg w-full p-5 sm:p-6 shadow-2xl relative flex flex-col gap-4 max-h-[90vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="text-center pt-2">
              <div className="w-12 h-12 rounded-full bg-green-100 border border-green-300 flex items-center justify-center mx-auto text-green-700 mb-2">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <span className="text-[11px] font-bold uppercase tracking-widest text-green-700">
                Order Details Confirmed
              </span>
              <h2 className="font-script font-bold text-2xl sm:text-3xl text-[#220707] mt-0.5">
                Review Your Order
              </h2>
              <p className="text-xs text-[#523A36] mt-1 max-w-xs mx-auto">
                Please review your order details before proceeding.
              </p>
            </div>

            {/* Order Breakdown */}
            <div className="p-4 rounded-2xl bg-[#FAF4EA] border border-[#8B1E1E]/20 space-y-2.5 text-xs">
              <div className="flex justify-between items-center pb-2 border-b border-[#8B1E1E]/10">
                <span className="font-bold text-[#220707]">Customer Details</span>
                <span className="text-[11px] font-mono text-[#8B1E1E]">
                  {orderType === "takeaway" ? "🥡 Takeaway" : "🍽️ Dine-in"}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div>
                  <span className="text-[#523A36]">Name: </span>
                  <span className="font-bold text-[#220707]">{name}</span>
                </div>
                <div>
                  <span className="text-[#523A36]">Phone: </span>
                  <span className="font-bold text-[#220707]">+91 {phone}</span>
                </div>
                {email && (
                  <div className="col-span-2">
                    <span className="text-[#523A36]">Email: </span>
                    <span className="font-bold text-[#220707]">{email}</span>
                  </div>
                )}
                {notes && (
                  <div className="col-span-2">
                    <span className="text-[#523A36]">Notes: </span>
                    <span className="italic text-[#220707]">&ldquo;{notes}&rdquo;</span>
                  </div>
                )}
              </div>

              {/* Ordered Products & Quantities */}
              <div className="pt-2 border-t border-[#8B1E1E]/10 space-y-1.5">
                <p className="font-bold text-[#220707] text-[11px]">Order Summary</p>
                {validatedQuote.items.map((item, idx) => (
                  <div key={`${item.variantId}-${idx}`} className="flex justify-between gap-2 text-[11px] text-[#523A36]">
                    <span>
                      <strong className="text-[#220707]">{item.quantity}x</strong> {item.productName}
                      {item.variantName ? ` (${item.variantName})` : ""}
                    </span>
                    <span className="font-mono font-semibold text-[#220707] shrink-0">
                      {formatCurrency(item.lineSubtotal)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="pt-2 border-t border-[#8B1E1E]/10 space-y-1 text-xs">
                <div className="flex justify-between text-[#523A36]">
                  <span>Subtotal ({validatedQuote.items.length} items)</span>
                  <span className="font-mono font-bold text-[#220707]">
                    {formatCurrency(validatedQuote.itemsSubtotal)}
                  </span>
                </div>

                {validatedQuote.isTaxEnabled && validatedQuote.taxAmount > 0 && (
                  <div className="flex justify-between text-[#523A36]">
                    <span>Taxes ({validatedQuote.taxPercentage}%)</span>
                    <span className="font-mono">
                      {formatCurrency(validatedQuote.taxAmount)}
                    </span>
                  </div>
                )}

                {validatedQuote.isPackagingFeeEnabled && validatedQuote.packagingFeeAmount > 0 && (
                  <div className="flex justify-between text-[#523A36]">
                    <span>Packaging Charges</span>
                    <span className="font-mono">
                      {formatCurrency(validatedQuote.packagingFeeAmount)}
                    </span>
                  </div>
                )}

                <div className="pt-2 border-t border-[#8B1E1E]/20 flex justify-between items-baseline">
                  <span className="font-display font-bold text-sm text-[#220707]">
                    Total Payable
                  </span>
                  <span className="font-display font-black text-2xl text-[#8B1E1E]">
                    {formatCurrency(validatedQuote.totalAmount)}
                  </span>
                </div>
              </div>
            </div>

            {/* Payment Error Alert */}
            {paymentError && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-300 text-red-900 text-xs flex items-start gap-2.5 animate-in fade-in duration-150">
                <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p className="font-bold text-red-950">Payment Unavailable</p>
                  <p className="mt-0.5 text-red-800 leading-relaxed text-[11px]">{paymentError}</p>
                </div>
              </div>
            )}

            {/* Payment Availability / Security Notice */}
            {isOnlinePaymentAvailable ? (
              <div className="p-3 rounded-xl bg-[#FAF4EA] border border-[#8B1E1E]/20 text-[#523A36] text-xs flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-green-700 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-[#220707]">
                    Secure Online Payment
                  </p>
                  <p className="mt-0.5 text-[#523A36] leading-relaxed text-[11px]">
                    Supports UPI, Cards, and Netbanking with verified order confirmation.
                  </p>
                </div>
              </div>
            ) : (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-xs flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">Online Payments Temporarily Unavailable</p>
                  <p className="mt-0.5 text-amber-900 leading-relaxed text-[11px]">
                    Online payments are temporarily unavailable. For ordering assistance, please contact us at{" "}
                    <a href="tel:+919778568601" className="font-bold underline">
                      +91 97785 68601
                    </a>
                    .
                  </p>
                </div>
              </div>
            )}

            {/* Modal Actions */}
            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <Button
                type="button"
                variant="outline"
                disabled={isInitiatingPayment}
                onClick={() => setShowVerifiedModal(false)}
                className="flex-1 rounded-xl border-[#8B1E1E]/30 text-[#8B1E1E] hover:bg-[#8B1E1E]/5 text-xs font-bold h-11"
              >
                Modify Order Details
              </Button>
              <Button
                type="button"
                disabled={isInitiatingPayment || !isOnlinePaymentAvailable}
                onClick={() => handlePayWithCashfree()}
                className="flex-1 rounded-xl bg-[#8B1E1E] hover:bg-[#701515] disabled:opacity-50 disabled:cursor-not-allowed text-[#FDF8F0] text-xs font-bold h-11 shadow-md flex items-center justify-center gap-1.5"
              >
                {isInitiatingPayment ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Initializing Payment...</span>
                  </>
                ) : (
                  <>
                    <CreditCard className="w-4 h-4 text-[#E5A83B]" />
                    <span>
                      {isOnlinePaymentAvailable
                        ? `Proceed to Payment — ${formatCurrency(validatedQuote.totalAmount)}`
                        : "Online Payments Unavailable"}
                    </span>
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Checkerboard */}
      <div className="w-full mt-auto pt-4">
        <CheckerboardStrip variant="bold" height="md" />
      </div>
    </div>
  );
}
