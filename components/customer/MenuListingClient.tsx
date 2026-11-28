"use client";

import { useState } from "react";
import Link from "next/link";
import { ProductCard } from "@/components/customer/ProductCard";
import type { MenuCategory, MenuProduct } from "@/lib/data/menu";
import { cn } from "@/lib/utils";
import { Utensils, Sparkles } from "lucide-react";

interface MenuListingClientProps {
  categories: MenuCategory[];
  products: MenuProduct[];
  isDemoPreview: boolean;
}

export function MenuListingClient({
  categories,
  products,
  isDemoPreview,
}: MenuListingClientProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [vegOnly, setVegOnly] = useState<boolean>(false);

  // Filter products by selected category and optional veg filter
  const filteredProducts = products.filter((product) => {
    const matchesCategory =
      selectedCategory === "all" || product.categorySlug === selectedCategory;
    const matchesDiet = !vegOnly || product.is_veg;
    return matchesCategory && matchesDiet;
  });

  return (
    <div className="flex flex-col gap-4 w-full">
      {/* Demonstration Preview Banner */}
      {isDemoPreview && (
        <div className="rounded-xl bg-[#FAF4EA] border border-[#E5A83B] p-3 flex items-center justify-between text-xs text-[#523A36] shadow-xs">
          <span className="flex items-center gap-2 font-medium">
            <Sparkles className="w-4 h-4 text-[#8B1E1E] shrink-0" />
            <span>
              <strong>Sample Preview:</strong> Illustrative products shown for layout inspection.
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

      {/* Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
        <button
          type="button"
          onClick={() => setSelectedCategory("all")}
          className={cn(
            "whitespace-nowrap px-3.5 py-1.5 rounded-full text-xs font-bold transition-all shrink-0 border",
            selectedCategory === "all"
              ? "bg-[#8B1E1E] text-[#FDF8F0] border-[#8B1E1E] shadow-xs"
              : "bg-[#FAF4EA] text-[#4A1515] border-[#8B1E1E]/30 hover:bg-[#8B1E1E]/10"
          )}
        >
          All Items ({products.length})
        </button>

        {categories.map((cat) => {
          const isSelected = selectedCategory === cat.slug;
          const count = products.filter((p) => p.categorySlug === cat.slug).length;

          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.slug)}
              className={cn(
                "whitespace-nowrap px-3.5 py-1.5 rounded-full text-xs font-bold transition-all shrink-0 border",
                isSelected
                  ? "bg-[#8B1E1E] text-[#FDF8F0] border-[#8B1E1E] shadow-xs"
                  : "bg-[#FAF4EA] text-[#4A1515] border-[#8B1E1E]/30 hover:bg-[#8B1E1E]/10"
              )}
            >
              {cat.name} {count > 0 ? `(${count})` : ""}
            </button>
          );
        })}
      </div>

      {/* Product List */}
      <div className="flex flex-col gap-3 sm:gap-3.5 mt-1">
        {filteredProducts.length > 0 ? (
          filteredProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              isDemoPreview={isDemoPreview}
            />
          ))
        ) : (
          <div className="text-center py-12 px-6 rounded-3xl bg-[#FAF4EA] border-2 border-[#8B1E1E]/20 shadow-xs flex flex-col items-center">
            <div className="w-14 h-14 rounded-full bg-[#FDF8F0] border border-[#8B1E1E]/30 flex items-center justify-center text-[#8B1E1E] mb-3 shadow-xs">
              <Utensils className="w-6 h-6 stroke-[1.8]" />
            </div>
            <h3 className="font-script font-bold text-2xl sm:text-3xl text-[#220707]">
              Selection Coming Soon
            </h3>
            <p className="text-xs sm:text-sm text-[#523A36] max-w-sm mx-auto mt-1.5 leading-relaxed">
              404.cafe is currently fire-testing and finalizing official recipes and pricing for our menu.
            </p>

            <div className="mt-5 flex flex-col sm:flex-row items-center gap-3">
              {selectedCategory !== "all" && (
                <button
                  type="button"
                  onClick={() => setSelectedCategory("all")}
                  className="px-5 py-2 rounded-full font-bold text-xs bg-[#8B1E1E] text-[#FDF8F0] shadow-xs hover:bg-[#701515] transition-colors"
                >
                  View All Categories
                </button>
              )}

              {!isDemoPreview && (
                <Link
                  href="/menu?preview=demo"
                  className="text-xs font-semibold text-[#8B1E1E] hover:underline px-3 py-1.5"
                >
                  Inspect Sample Preview →
                </Link>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
