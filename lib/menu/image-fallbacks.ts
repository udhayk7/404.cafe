// ============================================================================
// 404.cafe — Category-Aware Product Image Fallback Resolver
// Module: lib/menu/image-fallbacks.ts
// ============================================================================

const CATEGORY_FALLBACK_IMAGES: Record<string, string> = {
  "classic-chicken":
    "https://images.unsplash.com/photo-1625813506062-0aeb1d7a094b?auto=format&fit=crop&w=800&q=80",
  "chicken-smash":
    "https://images.unsplash.com/photo-1586190848861-99aa4a171e90?auto=format&fit=crop&w=800&q=80",
  "beef-smash":
    "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=800&q=80",
  "loaded-burgers":
    "https://images.unsplash.com/photo-1594212699903-ec8a3eca50f5?auto=format&fit=crop&w=800&q=80",
  drinks:
    "https://images.unsplash.com/photo-1551024709-8f23befc6f87?auto=format&fit=crop&w=800&q=80",
};

const DRINK_FALLBACK_IMAGE = CATEGORY_FALLBACK_IMAGES.drinks;
const BURGER_FALLBACK_IMAGE = CATEGORY_FALLBACK_IMAGES["beef-smash"];

const DRINK_NAME_KEYWORDS = ["mojito", "drink", "juice", "cooler", "soda", "cola", "shake", "iced tea", "lemonade"];

/**
 * Resolves the display image URL for a product:
 * 1. Always prefers the database-stored `imageUrl` when present.
 * 2. Falls back to the appropriate category-specific image (drinks never use burger images).
 * 3. Returns `null` for unknown categories so the UI renders a neutral diner icon.
 */
export function resolveProductImageUrl(input: {
  imageUrl?: string | null;
  categorySlug?: string | null;
  productName?: string | null;
}): string | null {
  const dbUrl = input.imageUrl?.trim();
  if (dbUrl) {
    return dbUrl;
  }

  const slug = input.categorySlug?.trim().toLowerCase();
  if (slug && CATEGORY_FALLBACK_IMAGES[slug]) {
    return CATEGORY_FALLBACK_IMAGES[slug];
  }

  const name = (input.productName || "").toLowerCase();
  if (DRINK_NAME_KEYWORDS.some((kw) => name.includes(kw))) {
    return DRINK_FALLBACK_IMAGE;
  }

  if (name.includes("burger") || name.includes("smash") || name.includes("jawbreaker") || name.includes("chicken")) {
    return BURGER_FALLBACK_IMAGE;
  }

  return null;
}
