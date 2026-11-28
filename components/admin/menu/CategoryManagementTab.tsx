"use client";

import { useState, useMemo } from "react";
import Image from "next/image";
import {
  FolderPlus,
  Search,
  Filter,
  Edit2,
  Trash2,
  CheckCircle2,
  XCircle,
  ImageIcon,
  ArrowUpDown,
  Layers,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { MenuCategoryAdmin } from "@/types/menu";

interface CategoryManagementTabProps {
  categories: MenuCategoryAdmin[];
  isLoading: boolean;
  onRefresh: () => void;
  onAddCategory: () => void;
  onEditCategory: (category: MenuCategoryAdmin) => void;
  onDeleteCategory: (category: MenuCategoryAdmin) => void;
  onToggleActive: (category: MenuCategoryAdmin) => Promise<void>;
  currentRole: "owner" | "manager";
}

export function CategoryManagementTab({
  categories,
  isLoading,
  onRefresh,
  onAddCategory,
  onEditCategory,
  onDeleteCategory,
  onToggleActive,
  currentRole,
}: CategoryManagementTabProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const filteredCategories = useMemo(() => {
    return categories.filter((cat) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = cat.name.toLowerCase().includes(q);
        const matchesSlug = cat.slug.toLowerCase().includes(q);
        if (!matchesName && !matchesSlug) return false;
      }
      if (statusFilter === "active" && !cat.isActive) return false;
      if (statusFilter === "inactive" && cat.isActive) return false;
      return true;
    });
  }, [categories, searchQuery, statusFilter]);

  async function handleToggle(cat: MenuCategoryAdmin) {
    setTogglingId(cat.id);
    try {
      await onToggleActive(cat);
    } finally {
      setTogglingId(null);
    }
  }

  return (
    <div className="space-y-4">
      {/* Controls Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3.5 rounded-2xl border border-diner-cream-300 shadow-diner-sm">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          {/* Search */}
          <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
            <Search className="w-3.5 h-3.5 absolute left-3 top-3 text-diner-espresso-400" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search categories..."
              className="text-xs pl-8 bg-diner-cream-50/50"
            />
          </div>

          {/* Status filter */}
          <div className="flex items-center gap-1 bg-diner-cream-100 p-1 rounded-xl border border-diner-cream-300">
            <button
              type="button"
              onClick={() => setStatusFilter("all")}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                statusFilter === "all"
                  ? "bg-white text-diner-espresso-900 shadow-sm"
                  : "text-diner-espresso-600 hover:text-diner-espresso-900"
              }`}
            >
              All ({categories.length})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter("active")}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                statusFilter === "active"
                  ? "bg-white text-diner-espresso-900 shadow-sm"
                  : "text-diner-espresso-600 hover:text-diner-espresso-900"
              }`}
            >
              Active ({categories.filter((c) => c.isActive).length})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter("inactive")}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                statusFilter === "inactive"
                  ? "bg-white text-diner-espresso-900 shadow-sm"
                  : "text-diner-espresso-600 hover:text-diner-espresso-900"
              }`}
            >
              Inactive ({categories.filter((c) => !c.isActive).length})
            </button>
          </div>
        </div>

        <Button
          type="button"
          onClick={onAddCategory}
          className="text-xs font-bold bg-diner-burgundy-600 hover:bg-diner-burgundy-700 text-white shrink-0"
        >
          <FolderPlus className="w-3.5 h-3.5 mr-1.5" />
          Add Category
        </Button>
      </div>

      {/* Categories Table */}
      <div className="rounded-2xl bg-white border border-diner-cream-300 shadow-diner-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-diner-cream-300 bg-diner-cream-50/80 text-diner-espresso-500 uppercase font-bold text-[10px] tracking-wider">
                <th className="py-3 px-4 w-12 text-center">Order</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Slug</th>
                <th className="py-3 px-4">Products</th>
                <th className="py-3 px-4">Storefront Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-diner-cream-200">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-diner-espresso-400">
                    Loading categories...
                  </td>
                </tr>
              ) : filteredCategories.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-diner-espresso-400">
                    No categories found matching criteria.
                  </td>
                </tr>
              ) : (
                filteredCategories.map((cat) => (
                  <tr key={cat.id} className="hover:bg-diner-cream-50/50 transition-colors">
                    {/* Order */}
                    <td className="py-3 px-4 text-center font-mono font-bold text-diner-espresso-600">
                      #{cat.displayOrder}
                    </td>

                    {/* Image & Title */}
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="relative w-10 h-10 rounded-lg overflow-hidden bg-diner-cream-200 shrink-0 border border-diner-cream-300 flex items-center justify-center">
                          {cat.imageUrl ? (
                            <Image
                              src={cat.imageUrl}
                              alt={cat.name}
                              fill
                              sizes="40px"
                              className="object-cover"
                            />
                          ) : (
                            <ImageIcon className="w-4 h-4 text-diner-espresso-400" />
                          )}
                        </div>
                        <div>
                          <p className="font-bold text-sm text-diner-espresso-900 leading-tight">
                            {cat.name}
                          </p>
                          {cat.description && (
                            <p className="text-[11px] text-diner-espresso-500 line-clamp-1 max-w-xs">
                              {cat.description}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* Slug */}
                    <td className="py-3 px-4 font-mono text-[11px] text-diner-espresso-600">
                      /{cat.slug}
                    </td>

                    {/* Product count */}
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-diner-cream-100 text-diner-espresso-800 border border-diner-cream-300">
                        <Layers className="w-3 h-3 text-diner-burgundy-600" />
                        {cat.productCount ?? 0} {cat.productCount === 1 ? "item" : "items"}
                      </span>
                    </td>

                    {/* Status Toggle */}
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => handleToggle(cat)}
                        disabled={togglingId === cat.id}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all ${
                          cat.isActive
                            ? "bg-green-50 text-green-800 border-green-300 hover:bg-green-100"
                            : "bg-neutral-100 text-neutral-600 border-neutral-300 hover:bg-neutral-200"
                        }`}
                      >
                        {cat.isActive ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 text-green-600" />
                            Active
                          </>
                        ) : (
                          <>
                            <XCircle className="w-3.5 h-3.5 text-neutral-500" />
                            Hidden
                          </>
                        )}
                      </button>
                    </td>

                    {/* Actions */}
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => onEditCategory(cat)}
                          className="h-8 px-2 text-diner-espresso-600 hover:text-diner-burgundy-700"
                          title="Edit Category"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => onDeleteCategory(cat)}
                          className="h-8 px-2 text-diner-espresso-600 hover:text-red-700"
                          title="Delete Category"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
