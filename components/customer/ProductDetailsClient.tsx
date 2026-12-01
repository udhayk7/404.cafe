"use client";

import { useState, useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  Plus,
  Minus,
  Check,
  ShoppingBag,
  Clock,
  Sparkles,
  Utensils,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import type { MenuProduct } from "@/lib/data/menu";
import type { CartCustomisation } from "@/types/cart";
import { useCart } from "@/lib/cart/cart-context";
import { formatCurrency, cn } from "@/lib/utils";
import { resolveProductImageUrl } from "@/lib/menu/image-fallbacks";
import { Button } from "@/components/ui/button";

interface ProductDetailsClientProps {
  product: MenuProduct;
  isDemoPreview: boolean;
}

export function ProductDetailsClient({
  product,
  isDemoPreview,
}: ProductDetailsClientProps) {
  const { addItem } = useCart();

  // State
  const [selectedVariantIndex, setSelectedVariantIndex] = useState(0);
  const [selectedExclusionIds, setSelectedExclusionIds] = useState<string[]>([]);
  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [addedFeedback, setAddedFeedback] = useState<boolean>(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  // Variants
  const variants = useMemo(
    () =>
      product.variants && product.variants.length > 0
        ? product.variants
        : [{ id: "default-var", name: "Standard", price: product.basePrice ?? 0 }],
    [product.variants, product.basePrice]
  );

  const currentVariant = variants[selectedVariantIndex] || variants[0];

  // Customisations
  const customisationGroups = useMemo(
    () => product.customisationGroups || [],
    [product.customisationGroups]
  );

  const exclusionOptions = useMemo(() => {
    return customisationGroups
      .flatMap((g) => g.options)
      .filter((o) => o.type === "exclusion");
  }, [customisationGroups]);

  const addonOptions = useMemo(() => {
    return customisationGroups
      .flatMap((g) => g.options)
      .filter((o) => o.type === "addon");
  }, [customisationGroups]);

  // Toggle handlers
  const toggleExclusion = (id: string) => {
    setSelectedExclusionIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleAddon = (id: string) => {
    setSelectedAddonIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      return [...prev, id];
    });
  };

  // Pricing calculations (precise integer/float rounding)
  const addonsTotal = useMemo(() => {
    const total = selectedAddonIds.reduce((sum, id) => {
      const opt = addonOptions.find((o) => o.id === id);
      return sum + (opt ? opt.price_delta : 0);
    }, 0);
    return Math.round(total * 100) / 100;
  }, [selectedAddonIds, addonOptions]);

  const exclusionsDelta = useMemo(() => {
    const total = selectedExclusionIds.reduce((sum, id) => {
      const opt = exclusionOptions.find((o) => o.id === id);
      return sum + (opt ? opt.price_delta : 0);
    }, 0);
    return Math.round(total * 100) / 100;
  }, [selectedExclusionIds, exclusionOptions]);

  const unitPrice = useMemo(
    () => Math.round((currentVariant.price + addonsTotal + exclusionsDelta) * 100) / 100,
    [currentVariant.price, addonsTotal, exclusionsDelta]
  );

  const itemSubtotal = useMemo(
    () => Math.round(unitPrice * quantity * 100) / 100,
    [unitPrice, quantity]
  );

  // Add to cart handler
  const handleAddToCart = () => {
    setValidationError(null);

    // 1. Prevent demo preview items from entering cart
    if (isDemoPreview) {
      setValidationError("Sample preview products cannot be added to the live cart.");
      return;
    }

    // 2. Validate product availability
    if (!product.is_active) {
      setValidationError("This product is currently unavailable.");
      return;
    }

    if (currentVariant.is_active === false) {
      setValidationError(`Portion '${currentVariant.name.replace(" [Placeholder]", "")}' is currently sold out.`);
      return;
    }

    // 3. Assemble customisations
    const cartCustomisations: CartCustomisation[] = [];

    selectedExclusionIds.forEach((id) => {
      const opt = exclusionOptions.find((o) => o.id === id);
      if (opt) {
        cartCustomisations.push({
          id: opt.id,
          name: opt.name,
          priceDelta: opt.price_delta,
          type: "exclusion",
        });
      }
    });

    selectedAddonIds.forEach((id) => {
      const opt = addonOptions.find((o) => o.id === id);
      if (opt) {
        cartCustomisations.push({
          id: opt.id,
          name: opt.name,
          priceDelta: opt.price_delta,
          type: "addon",
        });
      }
    });

    const result = addItem({
      productId: product.id,
      productName: cleanName,
      productSlug: product.slug,
      imageUrl: imageUrl || "",
      variantId: currentVariant.id || `var-${selectedVariantIndex}`,
      variantName: currentVariant.name.replace(" [Placeholder]", ""),
      baseVariantPrice: currentVariant.price,
      quantity,
      customisations: cartCustomisations,
    });

    if (result.success) {
      setAddedFeedback(true);
      setTimeout(() => setAddedFeedback(false), 2500);
    } else {
      setValidationError(result.reason || "Failed to add item to cart.");
    }
  };

  const imageUrl = resolveProductImageUrl({
    imageUrl: product.image_url,
    categorySlug: product.categorySlug,
    productName: product.name,
  });

  const cleanName = product.name.replace(" [Placeholder]", "");
  const cleanDescription = (
    product.description || "Prepared with fresh ingredients seared to perfection on the flat-top."
  )
    .replace("[Placeholder: ", "")
    .replace("]", "");

  const backHref = product.categorySlug ? `/menu/${product.categorySlug}` : "/menu";

  return (
    <div className="flex flex-col gap-5 w-full">
      {/* Back Link */}
      <div>
        <Link
          href={backHref}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#8B1E1E] hover:text-[#5E1212] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Category</span>
        </Link>
      </div>

      {/* Demonstration Notice */}
      {isDemoPreview && (
        <div className="rounded-xl bg-[#FAF4EA] border border-[#E5A83B] p-3 flex items-center justify-between text-xs text-[#523A36] shadow-xs">
          <span className="flex items-center gap-2 font-medium">
            <Sparkles className="w-4 h-4 text-[#8B1E1E] shrink-0" />
            <span>
              <strong>Sample Preview Mode:</strong> Illustrative product shown for layout verification. Ordering is disabled.
            </span>
          </span>
          <Link
            href="/menu"
            className="text-[#8B1E1E] underline font-bold shrink-0 ml-2"
          >
            Exit Preview
          </Link>
        </div>
      )}

      {/* Error banner */}
      {validationError && (
        <div className="rounded-xl bg-red-50 border border-red-300 p-3 flex items-center gap-2 text-xs text-red-800 shadow-xs">
          <AlertCircle className="w-4 h-4 text-red-700 shrink-0" />
          <span>{validationError}</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
        {/* Left Column: Food Imagery & Badges */}
        <div className="md:col-span-6">
          <div className="relative aspect-square w-full rounded-2xl overflow-hidden border border-[#8B1E1E]/30 shadow-md bg-[#FAF4EA] flex items-center justify-center">
            {imageUrl ? (
              <Image
                src={imageUrl}
                alt={cleanName}
                fill
                priority
                sizes="(max-width: 768px) 100vw, 500px"
                className="object-cover"
              />
            ) : (
              <Utensils className="w-16 h-16 text-[#8B1E1E]/30" />
            )}

            {/* Signature / Veg Badges */}
            <div className="absolute top-3 left-3 z-10 flex items-center gap-2">
              {product.is_signature && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#8B1E1E] text-white text-xs font-bold shadow-md">
                  <span>Signature Special</span>
                  <Sparkles className="w-3 h-3 text-[#E5A83B]" />
                </span>
              )}
            </div>

            <div className="absolute bottom-3 left-3 right-3 bg-[#240A0A]/90 backdrop-blur-md text-[#FDF8F0] p-2.5 rounded-xl flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 font-medium">
                <Clock className="w-3.5 h-3.5 text-[#E5A83B]" />
                Prep time: ~{product.preparation_time_minutes || 10} mins
              </span>
              <span className="text-[#E5A83B] font-bold uppercase text-[10px] tracking-wider">
                Smashed Fresh
              </span>
            </div>
          </div>
        </div>

        {/* Right Column: Customisation Options & Actions */}
        <div className="md:col-span-6 flex flex-col gap-4">
          {/* Title & Description */}
          <div>
            <h1 className="font-script font-bold text-3xl sm:text-4xl text-[#220707] leading-tight">
              {cleanName}
            </h1>
            <p className="text-sm text-[#523A36] mt-1.5 leading-relaxed">
              {cleanDescription}
            </p>
          </div>

          {/* 1. VARIANT SELECTION (Single vs Double / Portion) */}
          {variants.length > 0 && (
            <div className="p-4 rounded-2xl bg-[#FAF4EA] border border-[#8B1E1E]/30 shadow-xs">
              <div className="flex items-center justify-between mb-2.5">
                <h3 className="font-display font-bold text-sm text-[#220707]">
                  Choose Portion / Size
                </h3>
                <span className="text-[10px] font-bold uppercase tracking-wider bg-[#8B1E1E] text-[#FDF8F0] px-2 py-0.5 rounded-full">
                  Required
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {variants.map((v, idx) => {
                  const isSelected = selectedVariantIndex === idx;
                  const isSoldOut = v.is_active === false;
                  return (
                    <button
                      key={v.name + idx}
                      type="button"
                      disabled={isSoldOut}
                      onClick={() => setSelectedVariantIndex(idx)}
                      className={cn(
                        "flex flex-col p-3 rounded-xl border text-left transition-all relative",
                        isSoldOut
                          ? "bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed opacity-60"
                          : isSelected
                          ? "bg-[#8B1E1E] text-[#FDF8F0] border-[#8B1E1E] shadow-xs"
                          : "bg-[#FDF8F0] text-[#3B1212] border-[#8B1E1E]/30 hover:bg-[#8B1E1E]/5"
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-xs">
                          {v.name.replace(" [Placeholder]", "")}
                        </span>
                        {isSoldOut && (
                          <span className="text-[9px] font-bold text-red-700 bg-red-100 px-1.5 py-0.5 rounded">
                            Sold Out
                          </span>
                        )}
                      </div>
                      <span
                        className={cn(
                          "font-display font-black text-sm mt-0.5",
                          isSoldOut
                            ? "text-gray-400 line-through"
                            : isSelected
                            ? "text-[#E5A83B]"
                            : "text-[#8B1E1E]"
                        )}
                      >
                        {formatCurrency(v.price)}
                      </span>
                      {isSelected && !isSoldOut && (
                        <div className="absolute top-2 right-2 w-4 h-4 rounded-full bg-white text-[#8B1E1E] flex items-center justify-center">
                          <Check className="w-2.5 h-2.5 stroke-[3]" />
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 2. INGREDIENT EXCLUSIONS (Functional Free Exclusions) */}
          {exclusionOptions.length > 0 && (
            <div className="p-4 rounded-2xl bg-[#FAF4EA] border border-[#8B1E1E]/30 shadow-xs">
              <div className="flex items-center justify-between mb-1">
                <h3 className="font-display font-bold text-sm text-[#220707]">
                  Remove Ingredients (Free)
                </h3>
                <span className="text-[9.5px] font-semibold text-[#523A36]">
                  Optional
                </span>
              </div>
              <p className="text-[11px] text-[#523A36] mb-2.5">
                Tap to exclude standard toppings:
              </p>

              <div className="flex flex-wrap gap-2">
                {exclusionOptions.map((opt) => {
                  const isExcluded = selectedExclusionIds.includes(opt.id);
                  const isAvailable = opt.is_available !== false;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={!isAvailable}
                      onClick={() => toggleExclusion(opt.id)}
                      className={cn(
                        "px-3 py-1.5 rounded-full text-xs font-semibold border transition-all select-none",
                        !isAvailable
                          ? "bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed opacity-50"
                          : isExcluded
                          ? "bg-red-100 text-red-800 border-red-300 line-through"
                          : "bg-[#FDF8F0] text-[#3B1212] border-[#8B1E1E]/30 hover:bg-[#8B1E1E]/10"
                      )}
                    >
                      {opt.name.replace(" [Placeholder]", "")}
                      {!isAvailable && " (Unavailable)"}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 3. PAID ADD-ONS (Functional Upgrades) */}
          {addonOptions.length > 0 && (
            <div className="p-4 rounded-2xl bg-[#FAF4EA] border border-[#8B1E1E]/30 shadow-xs">
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-display font-bold text-sm text-[#220707]">
                  Available Extras &amp; Upgrades
                </h3>
                <span className="text-[9.5px] font-semibold text-[#523A36]">
                  Optional
                </span>
              </div>
              <div className="space-y-2">
                {addonOptions.map((opt) => {
                  const isChecked = selectedAddonIds.includes(opt.id);
                  const isAvailable = opt.is_available !== false;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={!isAvailable}
                      onClick={() => toggleAddon(opt.id)}
                      className={cn(
                        "w-full flex items-center justify-between p-2.5 rounded-xl border text-xs font-semibold transition-all",
                        !isAvailable
                          ? "bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed opacity-60"
                          : isChecked
                          ? "bg-[#8B1E1E] text-[#FDF8F0] border-[#8B1E1E] cursor-pointer"
                          : "bg-[#FDF8F0] border-[#8B1E1E]/30 text-[#3B1212] hover:bg-[#8B1E1E]/5 cursor-pointer"
                      )}
                    >
                      <div className="flex items-center gap-2">
                        <div
                          className={cn(
                            "w-4 h-4 rounded flex items-center justify-center border",
                            !isAvailable
                              ? "border-gray-300 bg-gray-200"
                              : isChecked
                              ? "bg-white border-white text-[#8B1E1E]"
                              : "border-[#8B1E1E]/50 bg-white"
                          )}
                        >
                          {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                        </div>
                        <span>
                          {opt.name.replace(" [Placeholder]", "")}
                          {!isAvailable && " (Sold Out)"}
                        </span>
                      </div>
                      <span
                        className={cn(
                          "font-bold",
                          !isAvailable
                            ? "text-gray-400 line-through"
                            : isChecked
                            ? "text-[#E5A83B]"
                            : "text-[#8B1E1E]"
                        )}
                      >
                        +{formatCurrency(opt.price_delta)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 4. QUANTITY & ADD TO CART BAR */}
          <div className="p-3.5 rounded-2xl bg-[#FAF4EA] border border-[#8B1E1E]/40 shadow-sm flex items-center justify-between gap-3">
            {/* Quantity Stepper (Min: 1) */}
            <div className="flex items-center gap-2 bg-[#FDF8F0] border border-[#8B1E1E]/30 rounded-xl p-1">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                disabled={quantity <= 1 || isDemoPreview}
                className="w-8 h-8 rounded-lg flex items-center justify-center bg-white border border-[#8B1E1E]/20 text-[#3B1212] disabled:opacity-40 hover:bg-[#8B1E1E]/5"
                aria-label="Decrease quantity"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="w-6 text-center font-bold text-sm text-[#220707]">
                {quantity}
              </span>
              <button
                type="button"
                onClick={() => setQuantity((q) => q + 1)}
                disabled={isDemoPreview}
                className="w-8 h-8 rounded-lg flex items-center justify-center bg-white border border-[#8B1E1E]/20 text-[#3B1212] disabled:opacity-40 hover:bg-[#8B1E1E]/5"
                aria-label="Increase quantity"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Action CTA: Live Add to Cart vs Disabled Demo Preview */}
            {isDemoPreview ? (
              <div className="flex-1 h-11 rounded-xl text-xs sm:text-sm font-bold bg-[#8B1E1E]/60 text-white flex items-center justify-between px-3 sm:px-4 cursor-not-allowed shadow-inner">
                <span className="truncate">Sample Preview</span>
                <span className="font-display font-black text-sm sm:text-base text-[#E5A83B] shrink-0">
                  {formatCurrency(itemSubtotal)}
                </span>
              </div>
            ) : addedFeedback ? (
              <div className="flex-1 h-11 rounded-xl text-xs sm:text-sm font-bold bg-green-700 text-white flex items-center justify-between px-3 sm:px-4 shadow-md animate-in fade-in">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-white" />
                  <span>Added to Cart!</span>
                </span>
                <Link
                  href="/cart"
                  className="text-[11px] underline font-extrabold text-[#FDF8F0] hover:text-white"
                >
                  View Cart →
                </Link>
              </div>
            ) : (
              <Button
                type="button"
                onClick={handleAddToCart}
                disabled={!product.is_active || currentVariant.is_active === false}
                className="flex-1 h-11 rounded-xl text-sm font-bold bg-[#8B1E1E] hover:bg-[#701515] text-[#FDF8F0] shadow-md flex items-center justify-between px-4 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <span className="flex items-center gap-2">
                  <ShoppingBag className="w-4 h-4" />
                  <span>
                    {!product.is_active
                      ? "Product Sold Out"
                      : currentVariant.is_active === false
                      ? "Portion Sold Out"
                      : "Add to Cart"}
                  </span>
                </span>
                <span className="font-display font-black text-base text-[#E5A83B]">
                  {formatCurrency(itemSubtotal)}
                </span>
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
