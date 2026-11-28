"use client";

import { useState, useEffect } from "react";
import { X, Sparkles, FolderPlus, Edit3, Image as ImageIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { MenuCategoryAdmin, CreateCategoryInput, UpdateCategoryInput } from "@/types/menu";

interface CategoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  category?: MenuCategoryAdmin | null;
  currentRole: "owner" | "manager";
}

export function CategoryModal({
  isOpen,
  onClose,
  onSuccess,
  category,
  currentRole,
}: CategoryModalProps) {
  const isEditing = Boolean(category);

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [displayOrder, setDisplayOrder] = useState("1");
  const [isActive, setIsActive] = useState(true);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (category) {
      setName(category.name);
      setSlug(category.slug);
      setDescription(category.description || "");
      setImageUrl(category.imageUrl || "");
      setDisplayOrder(String(category.displayOrder ?? 1));
      setIsActive(category.isActive);
    } else {
      setName("");
      setSlug("");
      setDescription("");
      setImageUrl("");
      setDisplayOrder("1");
      setIsActive(true);
    }
    setError(null);
  }, [category, isOpen]);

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
      setError("Category name is required.");
      return;
    }
    if (!slug.trim()) {
      setError("Slug is required.");
      return;
    }

    const orderNum = parseInt(displayOrder, 10);
    if (isNaN(orderNum) || orderNum < 1) {
      setError("Display order must be a positive integer.");
      return;
    }

    setIsSubmitting(true);

    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        "x-staff-role": currentRole,
      };

      if (isEditing && category) {
        const payload: UpdateCategoryInput = {
          name: name.trim(),
          slug: slug.trim(),
          description: description.trim() || undefined,
          imageUrl: imageUrl.trim() || undefined,
          displayOrder: orderNum,
          isActive: isActive,
        };

        const res = await fetch(`/api/admin/menu/categories/${category.id}`, {
          method: "PATCH",
          headers,
          body: JSON.stringify(payload),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to update category.");
        }
      } else {
        const payload: CreateCategoryInput = {
          name: name.trim(),
          slug: slug.trim(),
          description: description.trim() || undefined,
          imageUrl: imageUrl.trim() || undefined,
          displayOrder: orderNum,
          isActive: isActive,
        };

        const res = await fetch("/api/admin/menu/categories", {
          method: "POST",
          headers,
          body: JSON.stringify(payload),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to create category.");
        }
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || "An error occurred while saving the category.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-diner-espresso-900/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-lg bg-white rounded-2xl border-2 border-diner-cream-300 shadow-diner-lg overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-diner-cream-300 bg-diner-cream-50/70">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-diner-burgundy-50 border border-diner-burgundy-200 flex items-center justify-center text-diner-burgundy-700">
              {isEditing ? <Edit3 className="w-4 h-4" /> : <FolderPlus className="w-4 h-4" />}
            </div>
            <div>
              <h3 className="font-display font-black text-lg text-diner-espresso-900">
                {isEditing ? "Edit Category" : "Add New Category"}
              </h3>
              <p className="text-xs text-diner-espresso-500">
                {isEditing ? "Update category details and storefront visibility" : "Create a new catalog group for the 404 menu"}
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
                Category Name <span className="text-red-500">*</span>
              </label>
              <Input
                value={name}
                onChange={handleNameChange}
                placeholder="e.g. Classic Smash Burgers"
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
                placeholder="e.g. classic-smash-burgers"
                required
                className="text-xs font-mono"
              />
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-bold text-diner-espresso-700 mb-1">
              Description (Optional)
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Hand-smashed patties served on toasted potato buns"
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
            <p className="text-[10px] text-diner-espresso-400 mt-1">
              Provide an image URL to represent this category on the storefront.
            </p>
          </div>

          {/* Display Order & Active Toggle */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-diner-cream-200">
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
              <p className="text-[10px] text-diner-espresso-400 mt-1">
                Categories are sorted lowest order first.
              </p>
            </div>

            <div className="flex flex-col justify-center">
              <label className="block text-xs font-bold text-diner-espresso-700 mb-1">
                Catalog Status
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer mt-1">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="w-4 h-4 rounded text-diner-burgundy-600 focus:ring-diner-burgundy-500 border-diner-cream-300"
                />
                <span className="text-xs font-semibold text-diner-espresso-800">
                  Visible on Customer Storefront
                </span>
              </label>
            </div>
          </div>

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
              disabled={isSubmitting}
              className="text-xs font-bold bg-diner-burgundy-600 hover:bg-diner-burgundy-700 text-white"
            >
              {isSubmitting ? "Saving..." : isEditing ? "Save Changes" : "Create Category"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
