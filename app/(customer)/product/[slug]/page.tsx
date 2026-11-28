import { notFound } from "next/navigation";
import { getProductBySlug } from "@/lib/data/menu";
import { CheckerboardStrip } from "@/components/shared/CheckerboardStrip";
import { ProductDetailsClient } from "@/components/customer/ProductDetailsClient";

interface ProductDetailsPageProps {
  params: Promise<{
    slug: string;
  }>;
  searchParams?: Promise<{
    preview?: string;
  }>;
}

export default async function ProductDetailsPage({
  params,
  searchParams,
}: ProductDetailsPageProps) {
  const { slug } = await params;
  const resolvedSearchParams = searchParams ? await searchParams : {};
  const allowDemoPreview = resolvedSearchParams.preview === "demo";

  const { product, isDemoPreview } = await getProductBySlug(slug, {
    allowDemoPreview,
  });

  if (!product) {
    notFound();
  }

  return (
    <div className="flex flex-col min-h-screen">
      {/* Top Checkerboard */}
      <div className="w-full">
        <CheckerboardStrip variant="bold" height="md" />
      </div>

      <div className="max-w-md sm:max-w-2xl lg:max-w-4xl mx-auto px-4 sm:px-6 w-full py-4">
        <ProductDetailsClient
          product={product}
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
