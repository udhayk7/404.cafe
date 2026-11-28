"use client";

import Link from "next/link";
import Image from "next/image";
import {
  Trash2,
  Plus,
  Minus,
  ShoppingBag,
  ArrowRight,
  ShieldCheck,
  Utensils,
  ArrowLeft,
  RotateCcw,
} from "lucide-react";
import { useCart } from "@/lib/cart/cart-context";
import { formatCurrency } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/EmptyState";
import { CheckerboardStrip } from "@/components/shared/CheckerboardStrip";

export default function CustomerCartPage() {
  const { items, subtotal, totalItems, isLoaded, updateQuantity, removeItem, clearCart } =
    useCart();

  return (
    <div className="flex flex-col min-h-screen">
      {/* Top Checkerboard */}
      <div className="w-full">
        <CheckerboardStrip variant="bold" height="md" />
      </div>

      <div className="max-w-md sm:max-w-2xl lg:max-w-4xl mx-auto px-4 sm:px-6 w-full py-4 flex flex-col gap-4">
        {/* Header */}
        <div className="text-center py-2">
          <span className="text-[11px] font-bold uppercase tracking-widest text-[#8B1E1E]">
            Review &amp; Checkout
          </span>
          <h1 className="font-script font-bold text-3xl sm:text-4xl text-[#220707] mt-0.5">
            Your Diner Cart {isLoaded && totalItems > 0 ? `(${totalItems})` : ""}
          </h1>
        </div>

        {/* Loading state (hydration-safe) */}
        {!isLoaded ? (
          <div className="flex flex-col gap-3 py-8 animate-pulse">
            <div className="h-28 rounded-2xl bg-[#FAF4EA] border border-[#8B1E1E]/20" />
            <div className="h-28 rounded-2xl bg-[#FAF4EA] border border-[#8B1E1E]/20" />
          </div>
        ) : items.length === 0 ? (
          /* Empty Cart State */
          <EmptyState
            title="Your Diner Cart is Empty"
            description="Looks like you haven't added any delicious smashed burgers or refreshing drinks yet!"
            actionLabel="Explore Our Menu"
            actionHref="/menu"
            icon={<ShoppingBag className="w-7 h-7" />}
          />
        ) : (
          /* Active Cart State */
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
            {/* Left Column: Cart Items List */}
            <div className="md:col-span-7 space-y-3">
              {items.map((item) => {
                const exclusions = item.customisations.filter((c) => c.type === "exclusion");
                const addons = item.customisations.filter((c) => c.type === "addon");

                return (
                  <div
                    key={item.id}
                    className="flex gap-3.5 p-3.5 rounded-2xl bg-[#FAF4EA] border border-[#8B1E1E]/30 shadow-xs"
                  >
                    {/* Product Thumbnail */}
                    <div className="relative w-20 h-20 rounded-xl overflow-hidden bg-[#F4E8D7] shrink-0 border border-black/5 flex items-center justify-center">
                      {item.imageUrl ? (
                        <Image
                          src={item.imageUrl}
                          alt={item.productName}
                          fill
                          sizes="80px"
                          className="object-cover"
                        />
                      ) : (
                        <Utensils className="w-8 h-8 text-[#8B1E1E]/40" />
                      )}
                    </div>

                    {/* Info & Modifiers */}
                    <div className="flex-1 flex flex-col justify-between min-w-0">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <Link
                            href={`/product/${item.productSlug}`}
                            className="font-script font-bold text-lg text-[#220707] hover:text-[#8B1E1E] transition-colors leading-tight line-clamp-1"
                          >
                            {item.productName}
                          </Link>
                          <button
                            type="button"
                            onClick={() => removeItem(item.id)}
                            className="text-[#8B1E1E]/60 hover:text-red-700 transition-colors p-1"
                            title="Remove item from cart"
                            aria-label={`Remove ${item.productName} from cart`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        {/* Variant label */}
                        <p className="text-xs font-semibold text-[#8B1E1E] mt-0.5">
                          {item.variantName}
                        </p>

                        {/* Customisation Pills */}
                        {(exclusions.length > 0 || addons.length > 0) && (
                          <div className="flex flex-wrap gap-1 mt-1.5">
                            {exclusions.map((e) => (
                              <span
                                key={e.id}
                                className="inline-block px-2 py-0.5 rounded-full bg-red-50 text-[10px] font-medium text-red-800 border border-red-200 line-through"
                              >
                                {e.name}
                              </span>
                            ))}
                            {addons.map((a) => (
                              <span
                                key={a.id}
                                className="inline-block px-2 py-0.5 rounded-full bg-[#FDF8F0] text-[10px] font-medium text-[#523A36] border border-[#8B1E1E]/30"
                              >
                                +{a.name} ({formatCurrency(a.priceDelta)})
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Quantity Stepper & Item Subtotal */}
                      <div className="flex items-center justify-between mt-2 pt-2 border-t border-[#8B1E1E]/10">
                        <div className="flex items-center gap-1.5 bg-[#FDF8F0] border border-[#8B1E1E]/30 rounded-lg p-0.5">
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.id, -1)}
                            className="w-6 h-6 rounded flex items-center justify-center bg-white border border-[#8B1E1E]/20 text-[#3B1212] hover:bg-[#8B1E1E]/5 transition-colors"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-5 text-center font-bold text-xs text-[#220707]">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.id, 1)}
                            className="w-6 h-6 rounded flex items-center justify-center bg-white border border-[#8B1E1E]/20 text-[#3B1212] hover:bg-[#8B1E1E]/5 transition-colors"
                            aria-label="Increase quantity"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>

                        <span className="font-display font-black text-base text-[#8B1E1E]">
                          {formatCurrency(item.unitPrice * item.quantity)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Action Links */}
              <div className="pt-2 flex items-center justify-between">
                <Link
                  href="/menu"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#8B1E1E] hover:underline"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Continue Shopping</span>
                </Link>

                <button
                  type="button"
                  onClick={() => clearCart()}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#523A36]/80 hover:text-red-700 transition-colors"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Clear Cart</span>
                </button>
              </div>
            </div>

            {/* Right Column: Order Bill Summary */}
            <div className="md:col-span-5">
              <div className="p-4 sm:p-5 rounded-2xl bg-[#FAF4EA] border border-[#8B1E1E]/40 shadow-xs">
                <h3 className="font-display font-bold text-base text-[#220707] mb-3 pb-2 border-b border-[#8B1E1E]/20">
                  Order Bill Summary
                </h3>

                <div className="space-y-2 text-xs">
                  <div className="flex justify-between text-[#523A36]">
                    <span>Items Subtotal ({totalItems} {totalItems === 1 ? "item" : "items"})</span>
                    <span className="font-bold text-[#220707]">
                      {formatCurrency(subtotal)}
                    </span>
                  </div>

                  <div className="flex justify-between text-[#523A36]/80">
                    <span>Packaging Fee</span>
                    <span className="italic text-[#523A36]/60">Disabled by default (₹0)</span>
                  </div>

                  <div className="flex justify-between text-[#523A36]/80">
                    <span>Taxes (GST)</span>
                    <span className="italic text-[#523A36]/60">Disabled by default (₹0)</span>
                  </div>

                  <div className="pt-3 border-t border-[#8B1E1E]/20 flex justify-between items-baseline">
                    <div>
                      <span className="font-display font-bold text-base text-[#220707]">
                        To Pay
                      </span>
                      <p className="text-[10px] text-[#523A36]">
                        Includes all current charges
                      </p>
                    </div>
                    <span className="font-display font-black text-xl text-[#8B1E1E]">
                      {formatCurrency(subtotal)}
                    </span>
                  </div>
                </div>

                {/* Checkout CTA (Navigates to /checkout; non-functional until Stage 5) */}
                <Button
                  asChild
                  className="w-full mt-5 h-11 rounded-xl text-sm font-bold bg-[#8B1E1E] hover:bg-[#701515] text-[#FDF8F0] shadow-md"
                >
                  <Link
                    href="/checkout"
                    className="flex items-center justify-center gap-2"
                  >
                    <span>Proceed to Guest Checkout</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </Button>

                <div className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-[#523A36]">
                  <ShieldCheck className="w-3.5 h-3.5 text-green-700" />
                  <span>No login required • Instant order token at counter</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Checkerboard */}
      <div className="w-full mt-auto pt-4">
        <CheckerboardStrip variant="bold" height="md" />
      </div>
    </div>
  );
}
