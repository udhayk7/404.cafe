// ============================================================================
// 404.cafe — Cart Utility Functions & Pure Logic (Stage 4)
// ============================================================================

import type { CartItem, CartCustomisation } from "@/types/cart";

/**
 * Calculates the unit price for a configured product line.
 * baseVariantPrice + sum(paid addon priceDelta) + sum(exclusion priceDelta, if any)
 * Rounded to 2 decimal places to avoid IEEE 754 floating-point inaccuracies.
 */
export function calculateUnitPrice(
  baseVariantPrice: number,
  customisations: CartCustomisation[]
): number {
  const addonTotal = customisations
    .filter((c) => c.type === "addon")
    .reduce((sum, c) => sum + c.priceDelta, 0);
  const exclusionTotal = customisations
    .filter((c) => c.type === "exclusion")
    .reduce((sum, c) => sum + (c.priceDelta || 0), 0);
  return Math.round((baseVariantPrice + addonTotal + exclusionTotal) * 100) / 100;
}

/**
 * Generates a deterministic line ID for deduplication and line merging.
 * Sorts customisations by ID alphabetically so order of selection does not affect identity.
 * Format: `${productId}_${variantId}_${sortedCustomisations}`
 */
export function generateCartLineId(
  productId: string,
  variantId: string,
  customisations: CartCustomisation[]
): string {
  const sortedCustomisations = [...customisations]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((c) => `${c.id}:${c.type}`)
    .join("|");
  return `${productId}_${variantId}_${sortedCustomisations}`;
}

/**
 * Sanitizes and validates cart items loaded from persistent storage (e.g. localStorage).
 * Purges corrupted data, missing properties, non-numeric prices, zero/negative quantities,
 * and strictly filters out demo preview items (IDs starting with 'demo-').
 */
export function sanitizeStoredCart(rawItems: unknown): CartItem[] {
  if (!Array.isArray(rawItems)) return [];
  return rawItems.filter(
    (item: any): item is CartItem =>
      item &&
      typeof item.id === "string" &&
      typeof item.productId === "string" &&
      !item.productId.startsWith("demo-") &&
      typeof item.variantId === "string" &&
      typeof item.quantity === "number" &&
      item.quantity > 0 &&
      typeof item.unitPrice === "number" &&
      item.unitPrice >= 0 &&
      Array.isArray(item.customisations)
  );
}

/**
 * Computes aggregate total items and subtotal for a list of cart items.
 */
export function calculateCartTotals(items: CartItem[]): { totalItems: number; subtotal: number } {
  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal =
    Math.round(
      items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0) * 100
    ) / 100;
  return { totalItems, subtotal };
}
