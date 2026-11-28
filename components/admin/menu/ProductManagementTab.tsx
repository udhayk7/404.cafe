"use client";

import { useState, useMemo } from "react";
import Image from "next/image";
import {
  Plus,
  Search,
  Filter,
  Edit2,
  Trash2,
  CheckCircle2,
  XCircle,
  ImageIcon,
  Flame,
  Leaf,
  Clock,
  Sparkles,
  Layers,
  ChevronDown,
  ChevronRight,
  PlusCircle,
  Lock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatCurrency } from "@/lib/utils";
import type { MenuProductAdmin, MenuCategoryAdmin, MenuVariantAdmin } from "@/types/menu";

interface ProductManagementTabProps {
  products: MenuProductAdmin[];
  categories: MenuCategoryAdmin[];
  isLoading: boolean;
  onRefresh: () => void;
  onAddProduct: () => void;
  onEditProduct: (product: MenuProductAdmin) => void;
  onDeleteProduct: (product: MenuProductAdmin) => void;
  onToggleProductActive: (product: MenuProductAdmin) => Promise<void>;
  onAddVariant: (product: MenuProductAdmin) => void;
  onEditVariant: (product: MenuProductAdmin, variant: MenuVariantAdmin) => void;
  onDeleteVariant: (product: MenuProductAdmin, variant: MenuVariantAdmin) => void;
  onToggleVariantActive: (variant: MenuVariantAdmin) => Promise<void>;
  currentRole: "owner" | "manager";
}

export function ProductManagementTab({
  products,
  categories,
  isLoading,
  onRefresh,
  onAddProduct,
  onEditProduct,
  onDeleteProduct,
  onToggleProductActive,
  onAddVariant,
  onEditVariant,
  onDeleteVariant,
  onToggleVariantActive,
  currentRole,
}: ProductManagementTabProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [vegFilter, setVegFilter] = useState<"all" | "veg" | "non-veg">("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");
  const [expandedProductIds, setExpandedProductIds] = useState<Set<string>>(new Set());

  const [togglingProductId, setTogglingProductId] = useState<string | null>(null);
  const [togglingVariantId, setTogglingVariantId] = useState<string | null>(null);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      // Search
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = p.name.toLowerCase().includes(q);
        const matchesSlug = p.slug.toLowerCase().includes(q);
        const matchesSku = p.variants?.some((v) => v.sku?.toLowerCase().includes(q));
        if (!matchesName && !matchesSlug && !matchesSku) return false;
      }

      // Category
      if (categoryFilter !== "all" && p.categoryId !== categoryFilter) {
        return false;
      }

      // Veg
      if (vegFilter === "veg" && !p.isVeg) return false;
      if (vegFilter === "non-veg" && p.isVeg) return false;

      // Status
      if (statusFilter === "active" && !p.isActive) return false;
      if (statusFilter === "inactive" && p.isActive) return false;

      return true;
    });
  }, [products, searchQuery, categoryFilter, vegFilter, statusFilter]);

  function toggleExpand(id: string) {
    setExpandedProductIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleToggleProduct(product: MenuProductAdmin) {
    setTogglingProductId(product.id);
    try {
      await onToggleProductActive(product);
    } finally {
      setTogglingProductId(null);
    }
  }

  async function handleToggleVariant(variant: MenuVariantAdmin) {
    setTogglingVariantId(variant.id);
    try {
      await onToggleVariantActive(variant);
    } finally {
      setTogglingVariantId(null);
    }
  }

  return (
    <div className="space-y-4">
      {/* Controls Bar */}
      <div className="flex flex-col gap-3 bg-white p-3.5 rounded-2xl border border-diner-cream-300 shadow-diner-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Search */}
          <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
            <Search className="w-3.5 h-3.5 absolute left-3 top-3 text-diner-espresso-400" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search products or SKU..."
              className="text-xs pl-8 bg-diner-cream-50/50"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Category Filter */}
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="text-xs rounded-xl border border-diner-cream-300 py-1.5 px-2.5 text-diner-espresso-800 bg-white"
            >
              <option value="all">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            {/* Veg Filter */}
            <select
              value={vegFilter}
              onChange={(e) => setVegFilter(e.target.value as any)}
              className="text-xs rounded-xl border border-diner-cream-300 py-1.5 px-2.5 text-diner-espresso-800 bg-white"
            >
              <option value="all">All Diets</option>
              <option value="veg">Vegetarian</option>
              <option value="non-veg">Non-Vegetarian</option>
            </select>

            {/* Status Filter */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="text-xs rounded-xl border border-diner-cream-300 py-1.5 px-2.5 text-diner-espresso-800 bg-white"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active Only</option>
              <option value="inactive">Inactive Only</option>
            </select>

            <Button
              type="button"
              onClick={onAddProduct}
              className="text-xs font-bold bg-diner-burgundy-600 hover:bg-diner-burgundy-700 text-white shrink-0"
            >
              <Plus className="w-3.5 h-3.5 mr-1.5" />
              Add Product
            </Button>
          </div>
        </div>
      </div>

      {/* Products Table */}
      <div className="rounded-2xl bg-white border border-diner-cream-300 shadow-diner-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-diner-cream-300 bg-diner-cream-50/80 text-diner-espresso-500 uppercase font-bold text-[10px] tracking-wider">
                <th className="py-3 px-3 w-8"></th>
                <th className="py-3 px-3">Product</th>
                <th className="py-3 px-3">Category</th>
                <th className="py-3 px-3">Diet</th>
                <th className="py-3 px-3">Variants & Pricing</th>
                <th className="py-3 px-3">Prep Time</th>
                <th className="py-3 px-3">Storefront Status</th>
                <th className="py-3 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-diner-cream-200">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-diner-espresso-400">
                    Loading products...
                  </td>
                </tr>
              ) : filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-diner-espresso-400">
                    No products found matching criteria.
                  </td>
                </tr>
              ) : (
                filteredProducts.map((prod) => {
                  const isExpanded = expandedProductIds.has(prod.id);
                  const variants = prod.variants || [];
                  const lowestPrice = variants.length > 0 ? Math.min(...variants.map((v) => v.price)) : 0;
                  const highestPrice = variants.length > 0 ? Math.max(...variants.map((v) => v.price)) : 0;

                  return (
                    <tr key={prod.id} className="group hover:bg-diner-cream-50/40 transition-colors">
                      <td colSpan={8} className="p-0">
                        {/* Master Row */}
                        <div className="flex items-center w-full py-3 px-3 divide-x-0 border-b border-transparent">
                          {/* Expand chevron */}
                          <div className="w-8 shrink-0 flex items-center justify-center">
                            <button
                              type="button"
                              onClick={() => toggleExpand(prod.id)}
                              className="p-1 rounded-md hover:bg-diner-cream-200 text-diner-espresso-500"
                              title={isExpanded ? "Collapse variants" : "Expand variants"}
                            >
                              {isExpanded ? (
                                <ChevronDown className="w-4 h-4 text-diner-burgundy-700" />
                              ) : (
                                <ChevronRight className="w-4 h-4" />
                              )}
                            </button>
                          </div>

                          {/* Thumbnail & Title */}
                          <div className="flex-1 min-w-[220px] flex items-center gap-3 pr-4">
                            <div className="relative w-11 h-11 rounded-lg overflow-hidden bg-diner-cream-200 shrink-0 border border-diner-cream-300 flex items-center justify-center">
                              {prod.imageUrl ? (
                                <Image
                                  src={prod.imageUrl}
                                  alt={prod.name}
                                  fill
                                  sizes="44px"
                                  className="object-cover"
                                />
                              ) : (
                                <ImageIcon className="w-4 h-4 text-diner-espresso-400" />
                              )}
                            </div>
                            <div>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <p className="font-bold text-sm text-diner-espresso-900 leading-tight">
                                  {prod.name}
                                </p>
                                {prod.isSignature && (
                                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-black bg-amber-100 text-amber-900 border border-amber-300">
                                    <Flame className="w-2.5 h-2.5 text-amber-600 fill-amber-600" />
                                    Signature
                                  </span>
                                )}
                              </div>
                              <p className="font-mono text-[10px] text-diner-espresso-500">
                                /{prod.slug}
                              </p>
                            </div>
                          </div>

                          {/* Category */}
                          <div className="w-32 shrink-0 px-3 hidden md:block">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-diner-cream-100 text-diner-espresso-800 border border-diner-cream-200">
                              {prod.category?.name || "General"}
                            </span>
                          </div>

                          {/* Veg / Non-veg */}
                          <div className="w-24 shrink-0 px-3">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold ${
                                prod.isVeg
                                  ? "bg-green-50 text-green-700 border border-green-200"
                                  : "bg-red-50 text-red-700 border border-red-200"
                              }`}
                            >
                              <Leaf className="w-3 h-3" />
                              {prod.isVeg ? "Veg" : "Non-Veg"}
                            </span>
                          </div>

                          {/* Variants & Pricing summary */}
                          <div className="w-44 shrink-0 px-3">
                            <p className="font-display font-bold text-xs text-diner-espresso-900">
                              {variants.length === 1
                                ? formatCurrency(variants[0].price)
                                : lowestPrice === highestPrice
                                ? formatCurrency(lowestPrice)
                                : `${formatCurrency(lowestPrice)} – ${formatCurrency(highestPrice)}`}
                            </p>
                            <button
                              type="button"
                              onClick={() => toggleExpand(prod.id)}
                              className="text-[11px] font-semibold text-diner-burgundy-700 hover:underline flex items-center gap-1"
                            >
                              <Layers className="w-3 h-3" />
                              {variants.length} {variants.length === 1 ? "variant" : "variants"}
                            </button>
                          </div>

                          {/* Prep Time */}
                          <div className="w-24 shrink-0 px-3 hidden sm:flex items-center gap-1 text-[11px] text-diner-espresso-600">
                            <Clock className="w-3 h-3 text-diner-espresso-400" />
                            <span>{prod.preparationTimeMinutes ?? 15}m</span>
                          </div>

                          {/* Status Toggle */}
                          <div className="w-28 shrink-0 px-3">
                            <button
                              type="button"
                              onClick={() => handleToggleProduct(prod)}
                              disabled={togglingProductId === prod.id}
                              className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold border transition-all ${
                                prod.isActive
                                  ? "bg-green-50 text-green-800 border-green-300 hover:bg-green-100"
                                  : "bg-neutral-100 text-neutral-600 border-neutral-300 hover:bg-neutral-200"
                              }`}
                            >
                              {prod.isActive ? (
                                <>
                                  <CheckCircle2 className="w-3 h-3 text-green-600" />
                                  Active
                                </>
                              ) : (
                                <>
                                  <XCircle className="w-3 h-3 text-neutral-500" />
                                  Hidden
                                </>
                              )}
                            </button>
                          </div>

                          {/* Actions */}
                          <div className="w-24 shrink-0 px-3 text-right flex items-center justify-end gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => onEditProduct(prod)}
                              className="h-8 px-2 text-diner-espresso-600 hover:text-diner-burgundy-700"
                              title="Edit Product Details"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => onDeleteProduct(prod)}
                              className="h-8 px-2 text-diner-espresso-600 hover:text-red-700"
                              title="Archive or Delete Product"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                        </div>

                        {/* Expanded Variants Subtable */}
                        {isExpanded && (
                          <div className="bg-diner-cream-50/70 p-4 border-t border-b border-diner-cream-300">
                            <div className="flex items-center justify-between mb-2">
                              <p className="font-display font-bold text-xs text-diner-espresso-900 flex items-center gap-1.5">
                                <Layers className="w-3.5 h-3.5 text-diner-burgundy-600" />
                                Product Variants for {prod.name}
                              </p>
                              <Button
                                type="button"
                                size="sm"
                                onClick={() => onAddVariant(prod)}
                                className="h-7 text-[11px] font-bold bg-diner-espresso-900 hover:bg-diner-espresso-800 text-white"
                              >
                                <PlusCircle className="w-3 h-3 mr-1" />
                                Add Variant
                              </Button>
                            </div>

                            <div className="rounded-xl bg-white border border-diner-cream-300 overflow-hidden">
                              <table className="w-full text-left text-xs">
                                <thead>
                                  <tr className="border-b border-diner-cream-200 bg-diner-cream-100/50 text-diner-espresso-500 text-[10px] font-bold uppercase">
                                    <th className="py-2 px-3">Variant Name</th>
                                    <th className="py-2 px-3">SKU</th>
                                    <th className="py-2 px-3">Selling Price</th>
                                    <th className="py-2 px-3">Default</th>
                                    <th className="py-2 px-3">Availability</th>
                                    <th className="py-2 px-3 text-right">Actions</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-diner-cream-200">
                                  {variants.map((v) => (
                                    <tr key={v.id} className="hover:bg-diner-cream-50/30">
                                      <td className="py-2.5 px-3 font-semibold text-diner-espresso-900">
                                        {v.name}
                                      </td>
                                      <td className="py-2.5 px-3 font-mono text-[11px] text-diner-espresso-600">
                                        {v.sku || "—"}
                                      </td>
                                      <td className="py-2.5 px-3 font-display font-bold text-diner-espresso-900">
                                        {formatCurrency(v.price)}
                                      </td>
                                      <td className="py-2.5 px-3">
                                        {v.isDefault ? (
                                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-diner-burgundy-50 text-diner-burgundy-800 border border-diner-burgundy-200">
                                            Default
                                          </span>
                                        ) : (
                                          <span className="text-[10px] text-diner-espresso-400">—</span>
                                        )}
                                      </td>
                                      <td className="py-2.5 px-3">
                                        <button
                                          type="button"
                                          onClick={() => handleToggleVariant(v)}
                                          disabled={togglingVariantId === v.id}
                                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border transition-all ${
                                            v.isActive
                                              ? "bg-green-50 text-green-800 border-green-300"
                                              : "bg-neutral-100 text-neutral-600 border-neutral-300"
                                          }`}
                                        >
                                          {v.isActive ? "Available" : "Unavailable"}
                                        </button>
                                      </td>
                                      <td className="py-2.5 px-3 text-right">
                                        <div className="flex items-center justify-end gap-1">
                                          <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => onEditVariant(prod, v)}
                                            className="h-7 px-2 text-diner-espresso-600 hover:text-diner-burgundy-700"
                                            title="Edit Variant"
                                          >
                                            <Edit2 className="w-3 h-3" />
                                          </Button>
                                          <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => onDeleteVariant(prod, v)}
                                            className="h-7 px-2 text-diner-espresso-600 hover:text-red-700"
                                            title="Archive or Delete Variant"
                                          >
                                            <Trash2 className="w-3 h-3" />
                                          </Button>
                                        </div>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
