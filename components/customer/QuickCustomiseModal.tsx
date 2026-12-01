"use client";

import { useState, useMemo } from "react";
import Image from "next/image";
import { X, Check, Plus, Minus, Sparkles, Utensils, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/utils";
import { resolveProductImageUrl } from "@/lib/menu/image-fallbacks";
import { useCart } from "@/lib/cart/cart-context";
import type { MenuProduct, MenuProductVariant, MenuCustomisationGroup } from "@/lib/data/menu";
import type { Product } from "@/lib/demo-data";
import type { CartCustomisation } from "@/types/cart";

interface QuickCustomiseModalProps {
  isOpen: boolean;
  product: MenuProduct | Product;
  initialVariantIndex?: number;
  onClose: () => void;
  onSuccess?: () => void;
  isDemoPreview?: boolean;
}

export function QuickCustomiseModal({
  isOpen,
  product,
  initialVariantIndex = 0,
  onClose,
  onSuccess,
  isDemoPreview = false,
}: QuickCustomiseModalProps) {
  const { addItem } = useCart();
  const [selectedVariantIndex, setSelectedVariantIndex] = useState(initialVariantIndex);
  const [selectedExclusionIds, setSelectedExclusionIds] = useState<string[]>([]);
  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [isAdded, setIsAdded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const rawVariants = product.variants || [];
  const variants = rawVariants.map((v, idx) => ({
    id: "id" in v ? (v as any).id || `var-${idx}` : `var-${idx}`,
    name: v.name.replace(" [Placeholder]", ""),
    price: Number(v.price),
    isActive: "is_active" in v ? (v as any).is_active !== false : true,
  }));

  const currentVariant = variants[selectedVariantIndex] || variants[0] || {
    id: "var-0",
    name: "Regular",
    price: product.basePrice || 0,
    isActive: true,
  };

  const customisationGroups = useMemo<MenuCustomisationGroup[]>(() => {
    if ("customisationGroups" in product && product.customisationGroups) {
      return product.customisationGroups;
    }
    return [];
  }, [product]);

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

  const addonsTotal = useMemo(() => {
    const total = selectedAddonIds.reduce((sum, id) => {
      const opt = addonOptions.find((o) => o.id === id);
      return sum + (opt ? opt.price_delta : 0);
    }, 0);
    return Math.round(total * 100) / 100;
  }, [selectedAddonIds, addonOptions]);

  const unitPrice = useMemo(() => {
    return Math.round((currentVariant.price + addonsTotal) * 100) / 100;
  }, [currentVariant.price, addonsTotal]);

  const totalPrice = useMemo(() => {
    return Math.round(unitPrice * quantity * 100) / 100;
  }, [unitPrice, quantity]);

  if (!isOpen) return null;

  function toggleExclusion(id: string) {
    setSelectedExclusionIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  }

  function toggleAddon(id: string) {
    setSelectedAddonIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  }

  function handleAddToCart() {
    setError(null);

    if (isDemoPreview) {
      setError("Preview items cannot be added to the live cart.");
      return;
    }

    if (currentVariant.isActive === false) {
      setError(`Selected variant '${currentVariant.name}' is sold out.`);
      return;
    }

    // Assemble cart customisations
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

    const imageUrl = resolveProductImageUrl({
      imageUrl: "imageUrl" in product ? product.imageUrl : product.image_url,
      categorySlug: product.categorySlug,
      productName: product.name,
    }) || "";

    const cleanName = product.name.replace(" [Placeholder]", "");

    const result = addItem({
      productId: product.id,
      productName: cleanName,
      productSlug: product.slug,
      imageUrl,
      variantId: currentVariant.id,
      variantName: currentVariant.name,
      baseVariantPrice: currentVariant.price,
      quantity,
      customisations: cartCustomisations,
    });

    if (result.success) {
      setIsAdded(true);
      if (onSuccess) onSuccess();
      setTimeout(() => {
        setIsAdded(false);
        onClose();
      }, 700);
    } else {
      setError(result.reason || "Failed to add item to cart.");
    }
  }

  const imageUrl = resolveProductImageUrl({
    imageUrl: "imageUrl" in product ? product.imageUrl : product.image_url,
    categorySlug: product.categorySlug,
    productName: product.name,
  });
  const cleanName = product.name.replace(" [Placeholder]", "");

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs">
      <div className="w-full max-w-lg max-h-[85vh] sm:max-h-[80vh] bg-[#FAF4EA] border-t-2 sm:border-2 border-[#8B1E1E]/40 rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col animate-in fade-in slide-in-from-bottom duration-200">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-[#8B1E1E] text-[#FDF8F0] shrink-0">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#E5A83B]" />
            <h3 className="font-display font-black text-base md:text-lg">Customise Your Order</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-full hover:bg-white/10 text-white/80 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Product Summary Header */}
        <div className="p-4 bg-white border-b border-[#8B1E1E]/10 flex items-center gap-3 shrink-0">
          <div className="relative w-14 h-14 rounded-xl overflow-hidden bg-[#FAF4EA] border border-black/5 shrink-0">
            {imageUrl ? (
              <Image src={imageUrl} alt={cleanName} fill sizes="56px" className="object-cover" />
            ) : (
              <Utensils className="w-6 h-6 text-[#8B1E1E]/30 m-auto" />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <h4 className="font-script font-bold text-lg text-[#2A1A17] truncate leading-tight">
              {cleanName}
            </h4>
            <p className="text-xs font-display font-black text-[#8B1E1E]">
              {formatCurrency(unitPrice)}
            </p>
          </div>
        </div>

        {/* Scrollable Customisation Options */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {error && (
            <div className="p-2.5 text-xs font-bold text-red-900 bg-red-100 border border-red-300 rounded-xl">
              {error}
            </div>
          )}

          {/* Variants Selector */}
          {variants.length > 1 && (
            <div>
              <span className="text-[11px] font-black uppercase tracking-wider text-[#2A1A17]/70 block mb-2">
                1. Select Portion
              </span>
              <div className="grid grid-cols-2 gap-2">
                {variants.map((v, idx) => {
                  const isSelected = selectedVariantIndex === idx;
                  const isSoldOut = !v.isActive;

                  return (
                    <button
                      key={v.name}
                      type="button"
                      disabled={isSoldOut}
                      onClick={() => setSelectedVariantIndex(idx)}
                      className={`p-2.5 rounded-xl border text-left flex items-center justify-between transition-all ${
                        isSoldOut
                          ? "opacity-40 cursor-not-allowed border-gray-200 bg-gray-50 line-through"
                          : isSelected
                          ? "border-[#8B1E1E] bg-[#8B1E1E]/10 shadow-xs ring-1 ring-[#8B1E1E]"
                          : "border-[#2A1A17]/20 bg-white hover:bg-[#FAF4EA]"
                      }`}
                    >
                      <span className="text-xs font-bold text-[#2A1A17]">{v.name}</span>
                      <span className="text-xs font-display font-black text-[#8B1E1E]">
                        {formatCurrency(v.price)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Exclusions */}
          {exclusionOptions.length > 0 && (
            <div>
              <span className="text-[11px] font-black uppercase tracking-wider text-[#2A1A17]/70 block mb-2">
                2. Remove Ingredients (Free)
              </span>
              <div className="grid grid-cols-2 gap-2">
                {exclusionOptions.map((opt) => {
                  const isExcluded = selectedExclusionIds.includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => toggleExclusion(opt.id)}
                      className={`p-2 rounded-xl border text-xs font-bold flex items-center justify-between transition-all ${
                        isExcluded
                          ? "border-[#8B1E1E] bg-[#8B1E1E] text-white"
                          : "border-[#2A1A17]/20 bg-white text-[#2A1A17] hover:bg-[#FAF4EA]"
                      }`}
                    >
                      <span>{opt.name}</span>
                      {isExcluded && <Check className="w-3.5 h-3.5" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Add-ons */}
          {addonOptions.length > 0 && (
            <div>
              <span className="text-[11px] font-black uppercase tracking-wider text-[#2A1A17]/70 block mb-2">
                3. Extra Add-ons
              </span>
              <div className="grid grid-cols-2 gap-2">
                {addonOptions.map((opt) => {
                  const isSelected = selectedAddonIds.includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => toggleAddon(opt.id)}
                      className={`p-2 rounded-xl border text-xs font-bold flex items-center justify-between transition-all ${
                        isSelected
                          ? "border-[#8B1E1E] bg-[#8B1E1E] text-white"
                          : "border-[#2A1A17]/20 bg-white text-[#2A1A17] hover:bg-[#FAF4EA]"
                      }`}
                    >
                      <span className="truncate pr-1">{opt.name}</span>
                      <span className={isSelected ? "text-amber-200 shrink-0" : "text-[#8B1E1E] shrink-0"}>
                        +{formatCurrency(opt.price_delta)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Quantity Selector */}
          <div className="pt-2 border-t border-[#8B1E1E]/10 flex items-center justify-between">
            <span className="text-xs font-bold text-[#2A1A17]">Quantity</span>
            <div className="flex items-center gap-2 bg-white rounded-xl border border-[#2A1A17]/20 p-1">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                disabled={quantity <= 1}
                className="w-7 h-7 rounded-lg flex items-center justify-center text-[#2A1A17] hover:bg-[#FAF4EA] disabled:opacity-40"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="w-8 text-center text-xs font-bold text-[#2A1A17]">{quantity}</span>
              <button
                type="button"
                onClick={() => setQuantity((q) => q + 1)}
                className="w-7 h-7 rounded-lg flex items-center justify-center text-[#2A1A17] hover:bg-[#FAF4EA]"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Footer CTA */}
        <div className="p-4 bg-white border-t border-[#8B1E1E]/10 flex items-center justify-between gap-3 shrink-0">
          <div>
            <span className="text-[10px] uppercase font-bold text-[#2A1A17]/60 block">Total</span>
            <span className="font-display font-black text-xl text-[#8B1E1E]">
              {formatCurrency(totalPrice)}
            </span>
          </div>

          <Button
            type="button"
            onClick={handleAddToCart}
            disabled={isAdded}
            className={`font-bold text-xs px-6 py-2.5 rounded-xl transition-all shadow-md ${
              isAdded
                ? "bg-green-600 text-white hover:bg-green-600"
                : "bg-[#8B1E1E] hover:bg-[#721818] text-[#FDF8F0]"
            }`}
          >
            {isAdded ? (
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-white" />
                Added ✓
              </span>
            ) : (
              `Add to Cart • ${formatCurrency(totalPrice)}`
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
