import Link from "next/link";
import { notFound } from "next/navigation";
import { getProductsByCategorySlug } from "@/lib/data/menu";
import { ProductCard } from "@/components/customer/ProductCard";
import { CategoryHeroBanner } from "@/components/customer/CategoryHeroBanner";
import { CheckerboardStrip } from "@/components/shared/CheckerboardStrip";
import { Utensils, Sparkles, ArrowLeft } from "lucide-react";

interface CategoryPageProps {
  params: Promise<{
    category: string;
  }>;
  searchParams?: Promise<{
    preview?: string;
  }>;
}

export default async function CustomerCategoryPage({
  params,
  searchParams,
}: CategoryPageProps) {
  const { category: categorySlug } = await params;
  const resolvedSearchParams = searchParams ? await searchParams : {};
  const allowDemoPreview = resolvedSearchParams.preview === "demo";

  const { category, products, isDemoPreview } = await getProductsByCategorySlug(
    categorySlug,
    { allowDemoPreview }
  );

  if (!category) {
    notFound();
  }

  return (
    <div className="flex flex-col min-h-screen">
      {/* 1. Top Dual-Row Checkerboard Divider (Under Header, matching Image 2) */}
      <div className="w-full">
        <CheckerboardStrip variant="bold" height="md" />
      </div>

      <div className="max-w-md sm:max-w-2xl lg:max-w-4xl mx-auto px-4 sm:px-6 w-full py-4 flex flex-col gap-4">
        {/* Back Link */}
        <div>
          <Link
            href="/menu"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#8B1E1E] hover:text-[#5E1212] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>All Categories</span>
          </Link>
        </div>

        {/* 2. Category Hero Banner (Matching Image 2) */}
        <CategoryHeroBanner category={category} />

        {/* Demonstration Preview Banner (if activated) */}
        {isDemoPreview && (
          <div className="rounded-xl bg-[#FAF4EA] border border-[#E5A83B] p-3 flex items-center justify-between text-xs text-[#523A36] shadow-xs">
            <span className="flex items-center gap-2 font-medium">
              <Sparkles className="w-4 h-4 text-[#8B1E1E] shrink-0" />
              <span>
                <strong>Sample Preview:</strong> Illustrative items shown for layout inspection.
              </span>
            </span>
            <Link
              href={`/menu/${category.slug}`}
              className="text-[#8B1E1E] underline font-bold shrink-0 ml-2"
            >
              Exit Preview
            </Link>
          </div>
        )}

        {/* 3. Product Cards Stack (Matching Image 2) */}
        <div className="flex flex-col gap-3 sm:gap-3.5 mt-1">
          {products.length > 0 ? (
            products.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                isDemoPreview={isDemoPreview}
              />
            ))
          ) : (
            /* Retro Diner Empty State */
            <div className="text-center py-12 px-6 rounded-3xl bg-[#FAF4EA] border-2 border-[#8B1E1E]/20 shadow-xs flex flex-col items-center">
              <div className="w-14 h-14 rounded-full bg-[#FDF8F0] border border-[#8B1E1E]/30 flex items-center justify-center text-[#8B1E1E] mb-3 shadow-xs">
                <Utensils className="w-6 h-6 stroke-[1.8]" />
              </div>
              <h3 className="font-script font-bold text-2xl sm:text-3xl text-[#220707]">
                Selection Coming Soon
              </h3>
              <p className="text-xs sm:text-sm text-[#523A36] max-w-sm mx-auto mt-1.5 leading-relaxed">
                404.cafe is currently fire-testing and perfecting our official recipes and portion sizes for {category.name}. Check back shortly!
              </p>

              <div className="mt-5 flex flex-col sm:flex-row items-center gap-3">
                <Link
                  href="/menu"
                  className="px-5 py-2 rounded-full font-bold text-xs bg-[#8B1E1E] text-[#FDF8F0] shadow-xs hover:bg-[#701515] transition-colors"
                >
                  Browse Other Categories
                </Link>

                <Link
                  href={`/menu/${category.slug}?preview=demo`}
                  className="text-xs font-semibold text-[#8B1E1E] hover:underline px-3 py-1.5"
                >
                  Inspect Sample Preview →
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 4. Bottom Dual-Row Checkerboard Divider (Before Bottom Navigation, matching Image 2) */}
      <div className="w-full mt-auto pt-4">
        <CheckerboardStrip variant="bold" height="md" />
      </div>
    </div>
  );
}
