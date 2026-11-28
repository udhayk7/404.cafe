// ============================================================================
// 404.cafe — Kitchen Modifier Parsing & Formatting Utilities
// ============================================================================

export interface FormattedModifier {
  text: string;
  isExclusion: boolean;
  isAddon: boolean;
}

/**
 * Parses any customisation snapshot format (JSONB array, objects, or strings)
 * into a standardized structure highlighting exclusions and add-ons for the kitchen.
 *
 * Rules:
 * - Exclusions: strikethrough red badge (e.g. <s>NO PICKLES</s>)
 * - Add-ons: golden badge (e.g. [+ EXTRA CHEDDAR])
 */
export function parseCustomisations(raw: any): FormattedModifier[] {
  if (!raw) return [];
  if (!Array.isArray(raw)) return [];

  return raw.map((item) => {
    if (typeof item === "string") {
      const trimmed = item.trim();
      const lower = trimmed.toLowerCase();
      const isExclusion =
        lower.startsWith("no ") ||
        lower.startsWith("without ") ||
        lower.startsWith("remove ") ||
        lower.startsWith("-");
      const isAddon =
        lower.startsWith("+") ||
        lower.includes("extra") ||
        lower.includes("double") ||
        lower.includes("add ");

      return {
        text: trimmed.toUpperCase(),
        isExclusion,
        isAddon,
      };
    }

    if (typeof item === "object" && item !== null) {
      const name = item.name || item.option_name || item.label || "";
      const lower = name.toLowerCase();
      const isExclusion =
        item.type === "exclusion" ||
        lower.startsWith("no ") ||
        lower.startsWith("without ") ||
        lower.startsWith("remove ");
      const isAddon =
        item.type === "addon" ||
        (typeof item.priceDelta === "number" && item.priceDelta > 0) ||
        (typeof item.price_delta === "number" && item.price_delta > 0) ||
        lower.startsWith("+") ||
        lower.includes("extra") ||
        lower.includes("add ");

      const cleanName = name.replace(/^(\+|-)\s*/, "");
      const formattedText = isAddon
        ? `+ ${cleanName}`.toUpperCase()
        : isExclusion && !lower.startsWith("no ")
        ? `NO ${cleanName}`.toUpperCase()
        : name.toUpperCase();

      return {
        text: formattedText,
        isExclusion,
        isAddon,
      };
    }

    return {
      text: String(item).toUpperCase(),
      isExclusion: false,
      isAddon: false,
    };
  });
}
