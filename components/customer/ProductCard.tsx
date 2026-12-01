"use client";

import Link from "next/link";
import Image from "next/image";
import { ChevronRight, Sparkles, Utensils, Plus, Check, SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import type { Product } from "@/lib/demo-data";
import type { MenuProduct } from "@/lib/data/menu";
import { formatCurrency } from "@/lib/utils";
import { resolveProductImageUrl } from "@/lib/menu/image-fallbacks";
import { useCart } from "@/lib/cart/cart-context";
import { QuickCustomiseModal } from "./QuickCustomiseModal";

interface ProductCardProps {
  product: Product | MenuProduct;
  compact?: boolean;
  isDemoPreview?: boolean;
}

export function ProductCard({ product, compact = false, isDemoPreview = false }: ProductCardProps) {
  const { addItem } = useCart();
  const [selectedVariantIndex, setSelectedVariantIndex] = useState<number>(0);
  const [isAddedFeedback, setIsAddedFeedback] = useState<boolean>(false);
  const [isCustomiseOpen, setIsCustomiseOpen] = useState<boolean>(false);

  const rawVariants = product.variants || [];
  const variants = rawVariants.map((v, idx) => ({
    id: "id" in v ? (v as any).id || `var-${idx}` : `var-${idx}`,
    name: v.name,
    price: Number(v.price),
    isActive: "is_active" in v ? (v as any).is_active !== false : true,
  }));

  const currentVariant = variants[selectedVariantIndex] || variants[0] || {
    id: "var-0",
    name: "Regular",
    price: product.basePrice || 0,
    isActive: true,
  };
  const basePrice = product.basePrice ?? (variants[0] ? variants[0].price : 0);
  const currentPrice = currentVariant ? currentVariant.price : basePrice;

  const imageUrl = resolveProductImageUrl({
    imageUrl: "imageUrl" in product ? product.imageUrl : product.image_url,
    categorySlug: product.categorySlug,
    productName: product.name,
  });

  const isSignature =
    "isSignature" in product
      ? Boolean(product.isSignature)
      : "is_signature" in product
      ? Boolean((product as MenuProduct).is_signature)
      : false;

  const rawActive =
    "isAvailable" in product
      ? Boolean(product.isAvailable)
      : "is_active" in product
      ? Boolean((product as MenuProduct).is_active)
      : true;

  const hasAnyActiveVariant = variants.length === 0 || variants.some((v) => v.isActive);
  const isActive = rawActive && hasAnyActiveVariant;

  const cleanName = product.name.replace(" [Placeholder]", "");
  const cleanDescription = (
    product.description || "Freshly seared on the grill to order."
  )
    .replace("[Placeholder: ", "")
    .replace("]", "");

  const productHref = isDemoPreview
    ? `/product/${product.slug}?preview=demo`
    : `/product/${product.slug}`;

  // Customisations check
  const customisationGroups = "customisationGroups" in product && product.customisationGroups
    ? product.customisationGroups
    : [];
  const hasCustomisations = customisationGroups.length > 0;
  const hasRequiredCustomisations = customisationGroups.some(
    (g) => g.is_required || g.min_selection > 0
  );

  function handleQuickAdd(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();

    if (!isActive) return;

    // If item has mandatory selections, prompt modal
    if (hasRequiredCustomisations) {
      setIsCustomiseOpen(true);
      return;
    }

    if (isDemoPreview) {
      return;
    }

    if (currentVariant.isActive === false) {
      return;
    }

    const result = addItem({
      productId: product.id,
      productName: cleanName,
      productSlug: product.slug,
      imageUrl: imageUrl || "",
      variantId: currentVariant.id,
      variantName: currentVariant.name.replace(" [Placeholder]", ""),
      baseVariantPrice: currentVariant.price,
      quantity: 1,
      customisations: [],
    });

    if (result.success) {
      setIsAddedFeedback(true);
      setTimeout(() => setIsAddedFeedback(false), 1500);
    }
  }

  return (
    <>
      <div
        className={`group relative flex items-center gap-3 sm:gap-4 p-3 sm:p-4 rounded-2xl bg-[#FAF4EA] border border-[#8B1E1E]/30 hover:border-[#8B1E1E]/60 shadow-xs hover:shadow-md transition-all w-full overflow-hidden ${
          !isActive ? "opacity-75" : ""
        }`}
      >
        {/* Product Image */}
        <Link
          href={productHref}
          className="relative w-20 h-20 xs:w-24 xs:h-24 sm:w-28 sm:h-28 rounded-xl overflow-hidden shrink-0 shadow-xs border border-black/5 bg-[#F4E8D7] flex items-center justify-center"
        >
          {imageUrl ? (
            <Image
              src={imageUrl}
              alt={cleanName}
              fill
              sizes="(max-width: 640px) 96px, 120px"
              className="object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <Utensils className="w-8 h-8 text-[#8B1E1E]/40" />
          )}
        </Link>

        {/* Product Details & Actions */}
        <div className="flex-1 flex flex-col justify-between min-w-0 pr-1">
          {/* Title & Badge */}
          <div className="flex items-center justify-between gap-1.5 mb-1">
            <Link
              href={productHref}
              className="font-script font-bold text-base sm:text-lg md:text-xl text-[#220707] hover:text-[#8B1E1E] transition-colors leading-tight line-clamp-1"
            >
              {cleanName}
            </Link>

            <div className="flex items-center gap-1 shrink-0">
              {isSignature && (
                <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#8B1E1E] text-white text-[9px] font-bold shadow-xs">
                  <span>Signature</span>
                  <Sparkles className="w-2.5 h-2.5 text-[#E5A83B]" />
                </span>
              )}

              {!isActive && (
                <span className="inline-flex items-center px-1.5 py-0.5 rounded-full bg-[#523A36]/80 text-[#FDF8F0] text-[9px] font-bold">
                  Sold Out
                </span>
              )}
            </div>
          </div>

          {/* Short Description */}
          <p className="text-[11px] sm:text-xs text-[#523A36] line-clamp-2 mb-2 leading-tight">
            {cleanDescription}
          </p>

          {/* Price & Actions Row */}
          <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1.5 border-t border-[#8B1E1E]/10">
            {/* Price */}
            <span className="font-display font-black text-lg sm:text-2xl text-[#8B1E1E] leading-none shrink-0">
              {formatCurrency(currentPrice)}
            </span>

            {/* Interactive Action Controls */}
            {isActive ? (
              <div className="flex items-center gap-1.5 flex-wrap">
                {/* Variant Switchers (Single / Double) */}
                {variants.length > 1 && (
                  <div className="flex items-center gap-1">
                    {variants.map((v, idx) => {
                      const isSelected = selectedVariantIndex === idx;
                      const isDouble = idx > 0;
                      const delta = v.price - variants[0].price;
                      const isSoldOut = !v.isActive;

                      return (
                        <button
                          key={v.name}
                          type="button"
                          disabled={isSoldOut}
                          onClick={() => setSelectedVariantIndex(idx)}
                          className={`text-[10px] sm:text-xs px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full font-bold transition-all ${
                            isSoldOut
                              ? "opacity-40 line-through cursor-not-allowed border border-gray-300 text-gray-400"
                              : isSelected
                              ? "bg-[#8B1E1E] text-[#FDF8F0] shadow-xs"
                              : "bg-transparent text-[#8B1E1E] border border-[#8B1E1E]/60 hover:bg-[#8B1E1E]/10"
                          }`}
                        >
                          {isDouble ? `Double +₹${delta}` : "Single"}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Customise Modal Button */}
                {hasCustomisations && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setIsCustomiseOpen(true);
                    }}
                    className="text-[10px] sm:text-xs px-2 py-0.5 sm:py-1 rounded-full font-bold border border-[#2A1A17]/20 text-[#2A1A17] hover:bg-[#FAF4EA] hover:border-[#8B1E1E]/40 transition-colors flex items-center gap-1"
                    title="Customise toppings & add-ons"
                  >
                    <SlidersHorizontal className="w-3 h-3 text-[#8B1E1E]" />
                    <span>Customise</span>
                  </button>
                )}

                {/* Quick Add Button */}
                <button
                  type="button"
                  onClick={handleQuickAdd}
                  className={`text-[10px] sm:text-xs px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-full font-black transition-all shadow-xs flex items-center gap-1 ${
                    isAddedFeedback
                      ? "bg-green-600 text-white scale-105"
                      : "bg-[#8B1E1E] hover:bg-[#721818] text-[#FDF8F0]"
                  }`}
                  aria-label={`Add ${cleanName} to cart`}
                >
                  {isAddedFeedback ? (
                    <>
                      <Check className="w-3 h-3 stroke-[3]" />
                      <span>Added ✓</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-3 h-3 stroke-[3]" />
                      <span>Add</span>
                    </>
                  )}
                </button>
              </div>
            ) : (
              <span className="text-[10px] sm:text-xs px-2.5 py-0.5 sm:py-1 rounded-full font-medium bg-[#E4D2BF] text-[#523A36]">
                Unavailable
              </span>
            )}
          </div>
        </div>

        {/* Far Right Navigation Chevron - Vertically Centered */}
        <Link
          href={productHref}
          className="text-[#2A1A17]/60 hover:text-[#8B1E1E] p-1 transition-transform group-hover:translate-x-0.5 shrink-0 self-center hidden xs:block"
          aria-label={`View details for ${cleanName}`}
        >
          <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.5]" />
        </Link>
      </div>

      {/* Compact Customisation Modal */}
      <QuickCustomiseModal
        isOpen={isCustomiseOpen}
        product={product}
        initialVariantIndex={selectedVariantIndex}
        onClose={() => setIsCustomiseOpen(false)}
        onSuccess={() => {
          setIsAddedFeedback(true);
          setTimeout(() => setIsAddedFeedback(false), 1500);
        }}
        isDemoPreview={isDemoPreview}
      />
    </>
  );
}
