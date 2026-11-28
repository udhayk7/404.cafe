"use client";

import { useState, useEffect } from "react";
import { X, Sparkles, Plus, Edit3, Image as ImageIcon, Flame, Leaf, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { MenuProductAdmin, MenuCategoryAdmin, CreateProductInput, UpdateProductInput } from "@/types/menu";

interface ProductModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  product?: MenuProductAdmin | null;
  categories: MenuCategoryAdmin[];
  currentRole: "owner" | "manager";
}

export function ProductModal({
  isOpen,
  onClose,
  onSuccess,
  product,
  categories,
  currentRole,
}: ProductModalProps) {
  const isEditing = Boolean(product);

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [isVeg, setIsVeg] = useState(false);
  const [isSignature, setIsSignature] = useState(false);
  const [prepTime, setPrepTime] = useState("15");
  const [displayOrder, setDisplayOrder] = useState("1");
  const [isActive, setIsActive] = useState(true);

  // Variant fields for new product creation
  const [variantName, setVariantName] = useState("Regular");
  const [variantPrice, setVariantPrice] = useState("199");
  const [variantSku, setVariantSku] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (product) {
      setName(product.name);
      setSlug(product.slug);
      setCategoryId(product.categoryId);
      setDescription(product.description || "");
      setImageUrl(product.imageUrl || "");
      setIsVeg(product.isVeg);
      setIsSignature(product.isSignature);
      setPrepTime(String(product.preparationTimeMinutes ?? 15));
      setDisplayOrder(String(product.displayOrder ?? 1));
      setIsActive(product.isActive);
    } else {
      setName("");
      setSlug("");
      setCategoryId(categories[0]?.id || "");
      setDescription("");
      setImageUrl("");
      setIsVeg(false);
      setIsSignature(false);
      setPrepTime("15");
      setDisplayOrder("1");
      setIsActive(true);
      setVariantName("Regular");
      setVariantPrice("199");
      setVariantSku("");
    }
    setError(null);
  }, [product, categories, isOpen]);

  // Auto-generate slug from name if creating
  function handleNameChange(e: React.ChangeEvent<HTMLInputElement>) {
    const val = e.target.value;
    setName(val);
    if (!isEditing) {
      const generated = val
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)+/g, "");
      setSlug(generated);
    }
  }

  if (!isOpen) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError("Product name is required.");
      return;
    }
    if (!slug.trim()) {
      setError("Slug is required.");
      return;
    }
    if (!categoryId) {
      setError("Please select a category.");
      return;
    }

    const prepMinutes = parseInt(prepTime, 10);
    if (isNaN(prepMinutes) || prepMinutes < 1) {
      setError("Preparation time must be at least 1 minute.");
      return;
    }

    const orderNum = parseInt(displayOrder, 10);
    if (isNaN(orderNum) || orderNum < 1) {
      setError("Display order must be a positive integer.");
      return;
    }

    if (!isEditing) {
      const priceNum = parseFloat(variantPrice);
      if (isNaN(priceNum) || priceNum <= 0) {
        setError("Base variant price must be greater than zero.");
        return;
      }
      if (currentRole === "manager") {
        setError("Only the Cafe Owner can configure product prices and create products with pricing.");
        return;
      }
    }

    setIsSubmitting(true);

    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        "x-staff-role": currentRole,
      };

      if (isEditing && product) {
        const payload: UpdateProductInput = {
          categoryId: categoryId,
          name: name.trim(),
          slug: slug.trim(),
          description: description.trim() || undefined,
          imageUrl: imageUrl.trim() || undefined,
          isVeg: isVeg,
          isActive: isActive,
          isSignature: isSignature,
          preparationTimeMinutes: prepMinutes,
          displayOrder: orderNum,
        };

        const res = await fetch(`/api/admin/menu/products/${product.id}`, {
          method: "PATCH",
          headers,
          body: JSON.stringify(payload),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to update product.");
        }
      } else {
        const payload: CreateProductInput = {
          categoryId: categoryId,
          name: name.trim(),
          slug: slug.trim(),
          description: description.trim() || undefined,
          imageUrl: imageUrl.trim() || undefined,
          isVeg: isVeg,
          isActive: isActive,
          isSignature: isSignature,
          preparationTimeMinutes: prepMinutes,
          displayOrder: orderNum,
          variantName: variantName.trim() || "Regular",
          price: parseFloat(variantPrice),
          sku: variantSku.trim() || undefined,
        };

        const res = await fetch("/api/admin/menu/products", {
          method: "POST",
          headers,
          body: JSON.stringify(payload),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to create product.");
        }
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || "An error occurred while saving the product.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-diner-espresso-900/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-xl bg-white rounded-2xl border-2 border-diner-cream-300 shadow-diner-lg overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-diner-cream-300 bg-diner-cream-50/70">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-diner-burgundy-50 border border-diner-burgundy-200 flex items-center justify-center text-diner-burgundy-700">
              {isEditing ? <Edit3 className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            </div>
            <div>
              <h3 className="font-display font-black text-lg text-diner-espresso-900">
                {isEditing ? "Edit Product" : "Add New Product"}
              </h3>
              <p className="text-xs text-diner-espresso-500">
                {isEditing ? "Update product metadata and storefront presentation" : "Add an authentic diner offering with initial variant"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-diner-espresso-400 hover:text-diner-espresso-700 hover:bg-diner-cream-200 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 font-semibold">
              {error}
            </div>
          )}

          {/* Name & Slug */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-diner-espresso-700 mb-1">
                Product Name <span className="text-red-500">*</span>
              </label>
              <Input
                value={name}
                onChange={handleNameChange}
                placeholder="e.g. Classic Oklahoma Onion Smash"
                required
                className="text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-diner-espresso-700 mb-1">
                URL Slug <span className="text-red-500">*</span>
              </label>
              <Input
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="e.g. oklahoma-onion-smash"
                required
                className="text-xs font-mono"
              />
            </div>
          </div>

          {/* Category Dropdown */}
          <div>
            <label className="block text-xs font-bold text-diner-espresso-700 mb-1">
              Category <span className="text-red-500">*</span>
            </label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              required
              className="w-full text-xs rounded-xl border border-diner-cream-300 p-2.5 text-diner-espresso-900 bg-white focus:outline-none focus:ring-2 focus:ring-diner-burgundy-500/20 focus:border-diner-burgundy-600"
            >
              <option value="" disabled>Select category...</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.slug})
                </option>
              ))}
            </select>
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-bold text-diner-espresso-700 mb-1">
              Description (Optional)
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Double smashed patties, paper-thin shaved sweet onions, American cheese, diner sauce"
              rows={2}
              className="w-full text-xs rounded-xl border border-diner-cream-300 p-2.5 text-diner-espresso-900 focus:outline-none focus:ring-2 focus:ring-diner-burgundy-500/20 focus:border-diner-burgundy-600 bg-white"
            />
          </div>

          {/* Image URL */}
          <div>
            <label className="block text-xs font-bold text-diner-espresso-700 mb-1">
              Image URL (Optional)
            </label>
            <div className="relative">
              <Input
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://images.unsplash.com/photo-..."
                className="text-xs pl-8 font-mono"
              />
              <ImageIcon className="w-3.5 h-3.5 absolute left-2.5 top-3 text-diner-espresso-400" />
            </div>
          </div>

          {/* Flags: Veg, Signature, Active */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 rounded-xl bg-diner-cream-50/80 border border-diner-cream-200">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isVeg}
                onChange={(e) => setIsVeg(e.target.checked)}
                className="w-4 h-4 rounded text-green-600 focus:ring-green-500 border-diner-cream-300"
              />
              <span className="text-xs font-semibold text-diner-espresso-800 flex items-center gap-1">
                <Leaf className="w-3.5 h-3.5 text-green-600" />
                Vegetarian
              </span>
            </label>

            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isSignature}
                onChange={(e) => setIsSignature(e.target.checked)}
                className="w-4 h-4 rounded text-diner-burgundy-600 focus:ring-diner-burgundy-500 border-diner-cream-300"
              />
              <span className="text-xs font-semibold text-diner-espresso-800 flex items-center gap-1">
                <Flame className="w-3.5 h-3.5 text-diner-burgundy-600" />
                Signature Item
              </span>
            </label>

            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="w-4 h-4 rounded text-diner-burgundy-600 focus:ring-diner-burgundy-500 border-diner-cream-300"
              />
              <span className="text-xs font-semibold text-diner-espresso-800">
                Active in Store
              </span>
            </label>
          </div>

          {/* Prep time & Display order */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-diner-espresso-700 mb-1">
                Kitchen Prep Time (Minutes)
              </label>
              <Input
                type="number"
                min="1"
                value={prepTime}
                onChange={(e) => setPrepTime(e.target.value)}
                className="text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-diner-espresso-700 mb-1">
                Display Order
              </label>
              <Input
                type="number"
                min="1"
                value={displayOrder}
                onChange={(e) => setDisplayOrder(e.target.value)}
                className="text-xs font-mono"
              />
            </div>
          </div>

          {/* Default Variant Section (Only when creating) */}
          {!isEditing && (
            <div className="p-4 rounded-xl border-2 border-dashed border-diner-cream-300 bg-white space-y-3">
              <div className="flex items-center justify-between">
                <p className="font-display font-bold text-xs text-diner-espresso-900">
                  Initial Default Variant
                </p>
                {currentRole === "manager" && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
                    <Lock className="w-3 h-3" />
                    Owner Only
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-diner-espresso-600 mb-1">
                    Variant Name
                  </label>
                  <Input
                    value={variantName}
                    onChange={(e) => setVariantName(e.target.value)}
                    placeholder="e.g. Regular"
                    className="text-xs"
                    disabled={currentRole === "manager"}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-diner-espresso-600 mb-1">
                    Base Price (₹)
                  </label>
                  <Input
                    type="number"
                    step="0.01"
                    min="1"
                    value={variantPrice}
                    onChange={(e) => setVariantPrice(e.target.value)}
                    placeholder="199"
                    className="text-xs font-mono"
                    disabled={currentRole === "manager"}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-diner-espresso-600 mb-1">
                    SKU (Optional)
                  </label>
                  <Input
                    value={variantSku}
                    onChange={(e) => setVariantSku(e.target.value)}
                    placeholder="e.g. BGR-001"
                    className="text-xs font-mono"
                    disabled={currentRole === "manager"}
                  />
                </div>
              </div>

              {currentRole === "manager" && (
                <p className="text-[10px] text-amber-800 bg-amber-50/80 p-2 rounded-lg border border-amber-200">
                  Managers cannot set product pricing. Please request the Cafe Owner to create new menu products with pricing.
                </p>
              )}
            </div>
          )}

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-diner-cream-300">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isSubmitting}
              className="text-xs font-bold"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting || (!isEditing && currentRole === "manager")}
              className="text-xs font-bold bg-diner-burgundy-600 hover:bg-diner-burgundy-700 text-white"
            >
              {isSubmitting ? "Saving..." : isEditing ? "Save Changes" : "Create Product"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
