import { getActiveCategories, getAllActiveProducts } from "@/lib/data/menu";
import { CheckerboardStrip } from "@/components/shared/CheckerboardStrip";
import { MenuListingClient } from "@/components/customer/MenuListingClient";

interface CustomerMenuPageProps {
  searchParams?: Promise<{
    preview?: string;
  }>;
}

export default async function CustomerMenuPage({
  searchParams,
}: CustomerMenuPageProps) {
  const resolvedSearchParams = searchParams ? await searchParams : {};
  const allowDemoPreview = resolvedSearchParams.preview === "demo";

  const categories = await getActiveCategories();
  const { products, isDemoPreview } = await getAllActiveProducts({
    allowDemoPreview,
  });

  return (
    <div className="flex flex-col min-h-screen">
      {/* Top Checkerboard */}
      <div className="w-full">
        <CheckerboardStrip variant="bold" height="md" />
      </div>

      <div className="max-w-md sm:max-w-2xl lg:max-w-4xl mx-auto px-4 sm:px-6 w-full py-4 flex flex-col gap-4">
        {/* Page Header */}
        <div className="text-center py-2">
          <span className="text-[11px] font-bold uppercase tracking-widest text-[#8B1E1E]">
            Authentic Flat-Top Seared
          </span>
          <h1 className="font-script font-bold text-3xl sm:text-4xl lg:text-5xl text-[#220707] mt-0.5">
            Full Diner Menu
          </h1>
          <p className="text-xs sm:text-sm text-[#523A36] max-w-md mx-auto mt-1">
            Handcrafted smashed beef, crispy buttermilk chicken, loaded burgers, and cold diner drinks.
          </p>
        </div>

        {/* Client-side filterable menu listing */}
        <MenuListingClient
          categories={categories}
          products={products}
          isDemoPreview={isDemoPreview}
        />
      </div>

      {/* Bottom Checkerboard */}
      <div className="w-full mt-auto pt-4">
        <CheckerboardStrip variant="bold" height="md" />
      </div>
    </div>
  );
}
