// ============================================================================
// 404.cafe — Server-Side Menu Data Access Layer
// Module: lib/data/menu.ts
// Description: Typed data-access layer for customer-facing categories, products,
// and variants using Supabase Server Client & Admin Client. Handles empty states and fallback preview.
// ============================================================================

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/types/database";
import { DEMO_CATEGORIES, DEMO_PRODUCTS } from "@/lib/demo-data";

export type CategoryRow = Database["public"]["Tables"]["categories"]["Row"];
export type ProductRow = Database["public"]["Tables"]["products"]["Row"];
export type ProductVariantRow = Database["public"]["Tables"]["product_variants"]["Row"];

export interface DbProductWithRelations extends ProductRow {
  categories?: { id: string; slug: string; name: string } | null;
  product_variants?: ProductVariantRow[];
}

export interface MenuProductVariant {
  id?: string;
  name: string;
  price: number;
  sku?: string | null;
  is_default?: boolean;
  is_active?: boolean;
}

export interface MenuCustomisationOption {
  id: string;
  name: string;
  price_delta: number;
  is_default: boolean;
  is_available: boolean;
  display_order: number;
  type: "exclusion" | "addon";
}

export interface MenuCustomisationGroup {
  id: string;
  name: string;
  description: string | null;
  min_selection: number;
  max_selection: number;
  is_required: boolean;
  options: MenuCustomisationOption[];
}

export interface MenuProduct {
  id: string;
  category_id?: string;
  categorySlug?: string;
  name: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  is_veg: boolean;
  is_active: boolean;
  is_signature: boolean;
  preparation_time_minutes: number;
  display_order: number;
  variants: MenuProductVariant[];
  basePrice?: number;
  customisationGroups?: MenuCustomisationGroup[];
}

export function formatDbCustomisationGroups(rawGroups: any[]): MenuCustomisationGroup[] {
  if (!rawGroups || !Array.isArray(rawGroups)) return [];
  return rawGroups
    .filter((pg: any) => pg && pg.customisation_groups)
    .sort((a: any, b: any) => (a.display_order || 0) - (b.display_order || 0))
    .map((pg: any) => {
      const g = pg.customisation_groups;
      const opts = (g.customisation_options || [])
        .filter((o: any) => o.is_available !== false)
        .sort((a: any, b: any) => (a.display_order || 0) - (b.display_order || 0))
        .map((o: any) => ({
          id: o.id,
          name: o.name,
          price_delta: Number(o.price_delta || 0),
          is_default: Boolean(o.is_default),
          is_available: Boolean(o.is_available),
          display_order: o.display_order || 0,
          type: (Number(o.price_delta) > 0 || (g.name && g.name.toLowerCase().includes("extra")))
            ? ("addon" as const)
            : ("exclusion" as const),
        }));
      return {
        id: g.id,
        name: g.name,
        description: g.description,
        min_selection: g.min_selection || 0,
        max_selection: g.max_selection || 10,
        is_required: Boolean(g.is_required),
        options: opts,
      };
    });
}

export interface MenuCategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  display_order: number;
  is_active: boolean;
  imageUrl: string;
  iconName: string;
}

// ----------------------------------------------------------------------------
// Approved Category Visual Asset Mappings (Matching Reference Image 1 & 2)
// ----------------------------------------------------------------------------
const CATEGORY_ASSET_MAP: Record<string, { imageUrl: string; iconName: string }> = {
  "classic-chicken": {
    imageUrl:
      "https://images.unsplash.com/photo-1625813506062-0aeb1d7a094b?auto=format&fit=crop&w=600&q=80",
    iconName: "Drumstick",
  },
  "chicken-smash": {
    imageUrl:
      "https://images.unsplash.com/photo-1586190848861-99aa4a171e90?auto=format&fit=crop&w=600&q=80",
    iconName: "Flame",
  },
  "beef-smash": {
    imageUrl:
      "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=600&q=80",
    iconName: "Beef",
  },
  "loaded-burgers": {
    imageUrl:
      "https://images.unsplash.com/photo-1594212699903-ec8a3eca50f5?auto=format&fit=crop&w=600&q=80",
    iconName: "Layers",
  },
  drinks: {
    imageUrl:
      "https://images.unsplash.com/photo-1551024709-8f23befc6f87?auto=format&fit=crop&w=600&q=80",
    iconName: "GlassWater",
  },
};

function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return Boolean(
    url &&
    key &&
    !url.includes("placeholder-project") &&
    !url.includes("your-project-ref")
  );
}

const DEFAULT_CATEGORY_ASSET = {
  imageUrl:
    "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=600&q=80",
  iconName: "Utensils",
};

export function getCategoryAssets(slug: string) {
  return CATEGORY_ASSET_MAP[slug] || DEFAULT_CATEGORY_ASSET;
}

async function getSupabaseMenuClient() {
  if (!isSupabaseConfigured()) return null;
  try {
    return await createClient();
  } catch {
    try {
      return createAdminClient();
    } catch {
      return null;
    }
  }
}

/**
 * Retrieves all active categories from Supabase, ordered by display_order.
 * If database is unreachable or in development preview with placeholder URL,
 * gracefully falls back to the approved 5 categories.
 */
export async function getActiveCategories(): Promise<MenuCategory[]> {
  try {
    const supabase = await getSupabaseMenuClient();

    if (supabase) {
      const { data, error } = await (supabase as any)
        .from("categories")
        .select("*")
        .eq("is_active", true)
        .order("display_order", { ascending: true });

      if (!error && data && data.length > 0) {
        const rows = data as CategoryRow[];
        return rows.map((cat) => {
          const assets = getCategoryAssets(cat.slug);
          return {
            id: cat.id,
            name: cat.name,
            slug: cat.slug,
            description: cat.description,
            display_order: cat.display_order,
            is_active: cat.is_active,
            imageUrl: (cat as any).image_url || assets.imageUrl,
            iconName: assets.iconName,
          };
        });
      }
    }

    // Fallback to approved categories definition if DB is not yet populated
    return DEMO_CATEGORIES.map((cat, idx) => ({
      id: cat.id,
      name: cat.name,
      slug: cat.slug,
      description: cat.description,
      display_order: idx + 1,
      is_active: true,
      imageUrl: cat.imageUrl,
      iconName: cat.iconName,
    }));
  } catch (err: any) {
    if (err?.digest === "DYNAMIC_SERVER_USAGE") {
      throw err;
    }

    console.warn("Could not query categories from Supabase, using fallback:", err);
    return DEMO_CATEGORIES.map((cat, idx) => ({
      id: cat.id,
      name: cat.name,
      slug: cat.slug,
      description: cat.description,
      display_order: idx + 1,
      is_active: true,
      imageUrl: cat.imageUrl,
      iconName: cat.iconName,
    }));
  }
}

/**
 * Retrieves a single active category by its URL slug.
 */
export async function getCategoryBySlug(slug: string): Promise<MenuCategory | null> {
  const categories = await getActiveCategories();
  const category = categories.find((c) => c.slug === slug);
  return category || null;
}

/**
 * Retrieves active products for a category, including active variants and prices.
 * Returns an empty array if no finalized products exist in the database for this category.
 */
export async function getProductsByCategorySlug(
  categorySlug: string,
  options: { allowDemoPreview?: boolean } = {}
): Promise<{ category: MenuCategory | null; products: MenuProduct[]; isDemoPreview: boolean }> {
  const category = await getCategoryBySlug(categorySlug);

  if (!category) {
    return { category: null, products: [], isDemoPreview: false };
  }

  try {
    const supabase = await getSupabaseMenuClient();

    if (supabase) {
      const { data: dbProducts, error } = await (supabase as any)
        .from("products")
        .select(`
          id,
          outlet_id,
          category_id,
          name,
          slug,
          description,
          image_url,
          is_veg,
          is_active,
          is_signature,
          preparation_time_minutes,
          display_order,
          product_variants (
            id,
            name,
            sku,
            price,
            is_default,
            is_active
          )
        `)
        .eq("category_id", category.id)
        .eq("is_active", true)
        .order("display_order", { ascending: true });

      if (!error && dbProducts && dbProducts.length > 0) {
        const rows = dbProducts as DbProductWithRelations[];
        const formatted: MenuProduct[] = rows.map((p) => {
          const rawVariants = p.product_variants || [];

          const activeVariants: MenuProductVariant[] = rawVariants
            .filter((v) => v.is_active !== false)
            .sort((a, b) => Number(a.price) - Number(b.price))
            .map((v) => ({
              id: v.id,
              name: v.name,
              sku: v.sku,
              price: Number(v.price),
              is_default: v.is_default,
              is_active: v.is_active,
            }));

          return {
            id: p.id,
            category_id: p.category_id,
            categorySlug,
            name: p.name,
            slug: p.slug,
            description: p.description,
            image_url: p.image_url,
            is_veg: p.is_veg,
            is_active: p.is_active,
            is_signature: p.is_signature,
            preparation_time_minutes: p.preparation_time_minutes,
            display_order: p.display_order,
            variants: activeVariants,
            basePrice: activeVariants[0]?.price ?? 0,
          };
        });

        return { category, products: formatted, isDemoPreview: false };
      }
    }

    if (options.allowDemoPreview && process.env.NODE_ENV !== "production") {
      const demoItems = DEMO_PRODUCTS.filter((item) => item.categorySlug === categorySlug);
      const demoFormatted: MenuProduct[] = demoItems.map((item) => ({
        id: item.id,
        categorySlug: item.categorySlug,
        name: item.name,
        slug: item.slug,
        description: item.description,
        image_url: item.imageUrl,
        is_veg: item.isVeg,
        is_active: item.isAvailable,
        is_signature: item.isSignature || false,
        preparation_time_minutes: item.preparationMinutes,
        display_order: 1,
        variants: item.variants.map((v) => ({ name: v.name, price: v.price })),
        basePrice: item.basePrice,
      }));

      return { category, products: demoFormatted, isDemoPreview: true };
    }

    return { category, products: [], isDemoPreview: false };
  } catch (err: any) {
    if (err?.digest === "DYNAMIC_SERVER_USAGE") {
      throw err;
    }

    if (options.allowDemoPreview && process.env.NODE_ENV !== "production") {
      const demoItems = DEMO_PRODUCTS.filter((item) => item.categorySlug === categorySlug);
      const demoFormatted: MenuProduct[] = demoItems.map((item) => ({
        id: item.id,
        categorySlug: item.categorySlug,
        name: item.name,
        slug: item.slug,
        description: item.description,
        image_url: item.imageUrl,
        is_veg: item.isVeg,
        is_active: item.isAvailable,
        is_signature: item.isSignature || false,
        preparation_time_minutes: item.preparationMinutes,
        display_order: 1,
        variants: item.variants.map((v) => ({ name: v.name, price: v.price })),
        basePrice: item.basePrice,
      }));

      return { category, products: demoFormatted, isDemoPreview: true };
    }

    return { category, products: [], isDemoPreview: false };
  }
}

/**
 * Retrieves all active products across all categories.
 */
export async function getAllActiveProducts(
  options: { allowDemoPreview?: boolean } = {}
): Promise<{ products: MenuProduct[]; isDemoPreview: boolean }> {
  try {
    const supabase = await getSupabaseMenuClient();

    if (supabase) {
      const { data: dbProducts, error } = await (supabase as any)
        .from("products")
        .select(`
          id,
          outlet_id,
          category_id,
          name,
          slug,
          description,
          image_url,
          is_veg,
          is_active,
          is_signature,
          preparation_time_minutes,
          display_order,
          categories (
            id,
            slug,
            name
          ),
          product_variants (
            id,
            name,
            sku,
            price,
            is_default,
            is_active
          )
        `)
        .eq("is_active", true)
        .order("display_order", { ascending: true });

      if (!error && dbProducts && dbProducts.length > 0) {
        const rows = dbProducts as DbProductWithRelations[];
        const formatted: MenuProduct[] = rows.map((p) => {
          const cat = p.categories as { id: string; slug: string; name: string } | null;
          const rawVariants = p.product_variants || [];

          const activeVariants: MenuProductVariant[] = rawVariants
            .filter((v) => v.is_active !== false)
            .sort((a, b) => Number(a.price) - Number(b.price))
            .map((v) => ({
              id: v.id,
              name: v.name,
              sku: v.sku,
              price: Number(v.price),
              is_default: v.is_default,
              is_active: v.is_active,
            }));

          return {
            id: p.id,
            category_id: p.category_id,
            categorySlug: cat?.slug || "general",
            name: p.name,
            slug: p.slug,
            description: p.description,
            image_url: p.image_url,
            is_veg: p.is_veg,
            is_active: p.is_active,
            is_signature: p.is_signature,
            preparation_time_minutes: p.preparation_time_minutes,
            display_order: p.display_order,
            variants: activeVariants,
            basePrice: activeVariants[0]?.price ?? 0,
          };
        });

        return { products: formatted, isDemoPreview: false };
      }
    }

    if (options.allowDemoPreview && process.env.NODE_ENV !== "production") {
      const demoFormatted: MenuProduct[] = DEMO_PRODUCTS.map((item) => ({
        id: item.id,
        categorySlug: item.categorySlug,
        name: item.name,
        slug: item.slug,
        description: item.description,
        image_url: item.imageUrl,
        is_veg: item.isVeg,
        is_active: item.isAvailable,
        is_signature: item.isSignature || false,
        preparation_time_minutes: item.preparationMinutes,
        display_order: 1,
        variants: item.variants.map((v) => ({ name: v.name, price: v.price })),
        basePrice: item.basePrice,
      }));

      return { products: demoFormatted, isDemoPreview: true };
    }

    return { products: [], isDemoPreview: false };
  } catch (err: any) {
    if (err?.digest === "DYNAMIC_SERVER_USAGE") {
      throw err;
    }

    if (options.allowDemoPreview && process.env.NODE_ENV !== "production") {
      const demoFormatted: MenuProduct[] = DEMO_PRODUCTS.map((item) => ({
        id: item.id,
        categorySlug: item.categorySlug,
        name: item.name,
        slug: item.slug,
        description: item.description,
        image_url: item.imageUrl,
        is_veg: item.isVeg,
        is_active: item.isAvailable,
        is_signature: item.isSignature || false,
        preparation_time_minutes: item.preparationMinutes,
        display_order: 1,
        variants: item.variants.map((v) => ({ name: v.name, price: v.price })),
        basePrice: item.basePrice,
      }));

      return { products: demoFormatted, isDemoPreview: true };
    }

    return { products: [], isDemoPreview: false };
  }
}

/**
 * Retrieves a single active product by its URL slug, including its active variants and customisations.
 */
export async function getProductBySlug(
  slug: string,
  options: { allowDemoPreview?: boolean } = {}
): Promise<{ product: MenuProduct | null; isDemoPreview: boolean }> {
  const lookupSlug = slug === "classic-cheeseburger" ? "og-beef-smash" : slug;

  try {
    const supabase = await getSupabaseMenuClient();

    if (supabase) {
      const { data: p, error } = await (supabase as any)
        .from("products")
        .select(`
          id,
          outlet_id,
          category_id,
          name,
          slug,
          description,
          image_url,
          is_veg,
          is_active,
          is_signature,
          preparation_time_minutes,
          display_order,
          categories (
            id,
            slug,
            name
          ),
          product_variants (
            id,
            name,
            sku,
            price,
            is_default,
            is_active
          ),
          product_customisation_groups (
            display_order,
            customisation_groups (
              id,
              name,
              description,
              min_selection,
              max_selection,
              is_required,
              customisation_options (
                id,
                name,
                price_delta,
                is_default,
                is_available,
                display_order
              )
            )
          )
        `)
        .eq("slug", lookupSlug)
        .eq("is_active", true)
        .maybeSingle();

      if (!error && p) {
        const row = p as DbProductWithRelations;
        const cat = row.categories as { id: string; slug: string; name: string } | null;
        const rawVariants = row.product_variants || [];

        const activeVariants: MenuProductVariant[] = rawVariants
          .filter((v) => v.is_active !== false)
          .sort((a, b) => Number(a.price) - Number(b.price))
          .map((v) => ({
            id: v.id,
            name: v.name,
            sku: v.sku,
            price: Number(v.price),
            is_default: v.is_default,
            is_active: v.is_active,
          }));

        const rawGroups = (row as any).product_customisation_groups || [];
        const customisationGroups: MenuCustomisationGroup[] = rawGroups
          .filter((pg: any) => pg && pg.customisation_groups)
          .sort((a: any, b: any) => a.display_order - b.display_order)
          .map((pg: any) => {
            const g = pg.customisation_groups;
            const opts = (g.customisation_options || [])
              .filter((o: any) => o.is_available !== false)
              .sort((a: any, b: any) => a.display_order - b.display_order)
              .map((o: any) => ({
                id: o.id,
                name: o.name,
                price_delta: Number(o.price_delta || 0),
                is_default: Boolean(o.is_default),
                is_available: Boolean(o.is_available),
                display_order: o.display_order || 0,
                type: (Number(o.price_delta) > 0 || (g.name && g.name.toLowerCase().includes("extra")))
                  ? ("addon" as const)
                  : ("exclusion" as const),
              }));
            return {
              id: g.id,
              name: g.name,
              description: g.description,
              min_selection: g.min_selection || 0,
              max_selection: g.max_selection || 10,
              is_required: Boolean(g.is_required),
              options: opts,
            };
          });

        return {
          product: {
            id: row.id,
            category_id: row.category_id,
            categorySlug: cat?.slug || "general",
            name: row.name,
            slug: row.slug,
            description: row.description,
            image_url: row.image_url,
            is_veg: row.is_veg,
            is_active: row.is_active,
            is_signature: row.is_signature,
            preparation_time_minutes: row.preparation_time_minutes,
            display_order: row.display_order,
            variants: activeVariants,
            basePrice: activeVariants[0]?.price ?? 0,
            customisationGroups,
          },
          isDemoPreview: false,
        };
      }
    }

    if (options.allowDemoPreview && process.env.NODE_ENV !== "production") {
      const demo = DEMO_PRODUCTS.find((item) => item.slug === lookupSlug);
      if (demo) {
        return {
          product: {
            id: demo.id,
            categorySlug: demo.categorySlug,
            name: demo.name,
            slug: demo.slug,
            description: demo.description,
            image_url: demo.imageUrl,
            is_veg: demo.isVeg,
            is_active: demo.isAvailable,
            is_signature: demo.isSignature || false,
            preparation_time_minutes: demo.preparationMinutes,
            display_order: 1,
            variants: demo.variants.map((v) => ({ name: v.name, price: v.price })),
            basePrice: demo.basePrice,
          },
          isDemoPreview: true,
        };
      }
    }
    return { product: null, isDemoPreview: false };
  } catch (err: any) {
    if (err?.digest === "DYNAMIC_SERVER_USAGE") {
      throw err;
    }

    if (options.allowDemoPreview && process.env.NODE_ENV !== "production") {
      const demo = DEMO_PRODUCTS.find((item) => item.slug === lookupSlug);
      if (demo) {
        return {
          product: {
            id: demo.id,
            categorySlug: demo.categorySlug,
            name: demo.name,
            slug: demo.slug,
            description: demo.description,
            image_url: demo.imageUrl,
            is_veg: demo.isVeg,
            is_active: demo.isAvailable,
            is_signature: demo.isSignature || false,
            preparation_time_minutes: demo.preparationMinutes,
            display_order: 1,
            variants: demo.variants.map((v) => ({ name: v.name, price: v.price })),
            basePrice: demo.basePrice,
          },
          isDemoPreview: true,
        };
      }
    }
    return { product: null, isDemoPreview: false };
  }
}
