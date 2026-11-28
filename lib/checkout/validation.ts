// ============================================================================
// 404.cafe — Server-Side Checkout & Cart Validation Engine (Stage 5A)
// ============================================================================

import type {
  CheckoutValidationRequest,
  CheckoutValidationResponse,
  ValidatedQuoteItem,
  ValidatedCustomisation,
} from "@/types/checkout";
import { validateCheckoutPayloadStructure } from "@/lib/validations/checkout";
import {
  toPaise,
  fromPaise,
  toBasisPoints,
  fromBasisPoints,
  calculateUnitPricePaise,
  calculateLineSubtotalPaise,
  calculateTaxPaise,
  calculatePackagingFeePaise,
  calculateTotalPaise,
} from "@/lib/checkout/money";
import { isSupabaseConfigured } from "@/lib/utils";

export interface ValidationEngineOptions {
  supabaseClient?: any;
}

const PRIMARY_OUTLET_ID = "00000000-0000-0000-0000-000000000001";

/**
 * Independently validates a checkout submission against canonical database records.
 * NEVER trusts client-submitted prices, discounts, or subtotals.
 * Returns an authoritative quote or structured validation errors.
 */
export async function validateCheckoutOrder(
  rawPayload: unknown,
  options: ValidationEngineOptions = {}
): Promise<CheckoutValidationResponse> {
  // 1. Validate envelope and schema structure
  const structuralCheck = validateCheckoutPayloadStructure(rawPayload);
  if (!structuralCheck.isValid || !structuralCheck.data) {
    return {
      success: false,
      error: structuralCheck.error || "Invalid checkout request format.",
      fieldErrors: structuralCheck.fieldErrors,
    };
  }

  const payload = structuralCheck.data;

  // 2. Obtain Supabase client (injected in unit tests or server client in runtime)
  let supabase = options.supabaseClient;
  if (!supabase && isSupabaseConfigured()) {
    try {
      const { createClient } = await import("@/lib/supabase/server");
      supabase = await createClient();
    } catch {
      try {
        const { createAdminClient } = await import("@/lib/supabase/admin");
        supabase = createAdminClient();
      } catch {
        // No client available
      }
    }
  }

  // 3. Query Store Settings (Pause state, Taxes, Packaging, Minimum Order)
  let isOrderingPaused = false;
  let pauseReason: string | null = null;
  let isTaxEnabled = false;
  let taxPercentage = 0.0;
  let isPackagingFeeEnabled = false;
  let packagingFeeAmount = 0.0;
  let minimumOrderValue = 0.0;
  let estimatedPrepTimeMinutes = 15;

  try {
    let settings: any = null;
    if (supabase) {
      try {
        const { data: sData, error: sErr } = await supabase
          .from("store_settings")
          .select("*")
          .eq("outlet_id", PRIMARY_OUTLET_ID)
          .maybeSingle();
        if (!sErr && sData) settings = sData;
      } catch {
        // Fall back
      }
    }

    if (settings) {
      const now = Date.now();
      const autoResumeAt = settings.auto_resume_at;
      const isAutoResumeExpired = autoResumeAt && new Date(autoResumeAt).getTime() <= now;

      // Automatic pause expiry: if auto_resume_at has passed, store is no longer paused
      if (settings.is_ordering_paused && !isAutoResumeExpired) {
        isOrderingPaused = true;
        pauseReason = settings.pause_reason;
      } else {
        isOrderingPaused = false;
        pauseReason = null;
      }

      isTaxEnabled = Boolean(settings.is_tax_enabled);
      taxPercentage = Number(settings.tax_percentage || 0);
      isPackagingFeeEnabled = Boolean(settings.is_packaging_fee_enabled);
      packagingFeeAmount = Number(settings.packaging_fee_amount || 0);
      minimumOrderValue = Number(settings.minimum_order_value || 0);

      // Wait-time configuration from kitchen settings
      const defaultWaitMins = Number(settings.default_estimated_wait_time_minutes || 15);
      const overrideMins =
        settings.current_wait_time_override_minutes !== null &&
        settings.current_wait_time_override_minutes !== undefined
          ? Number(settings.current_wait_time_override_minutes)
          : null;
      estimatedPrepTimeMinutes = overrideMins !== null && overrideMins > 0 ? overrideMins : defaultWaitMins;
    }
  } catch (err) {
    console.warn("Could not query store_settings, proceeding with strict defaults:", err);
  }

  // Check if store is currently paused
  if (isOrderingPaused) {
    return {
      success: false,
      error: pauseReason || "Online ordering is temporarily paused by the kitchen. Please check back shortly.",
    };
  }

  // 4. Validate every submitted cart item against database records
  const validatedItems: ValidatedQuoteItem[] = [];

  for (let idx = 0; idx < payload.items.length; idx++) {
    const item = payload.items[idx];

    // A. Reject demo items
    if (item.productId.startsWith("demo-")) {
      return {
        success: false,
        error: `Item at index ${idx} is a demonstration preview and cannot be ordered.`,
      };
    }

    // B. Fetch Product
    let product: any = null;
    if (supabase) {
      try {
        const { data: pData, error: pErr } = await supabase
          .from("products")
          .select("id, name, slug, is_active")
          .eq("id", item.productId)
          .maybeSingle();
        if (!pErr && pData) product = pData;
      } catch {
        // Fall back
      }
    }

    if (!product) {
      return {
        success: false,
        error: `Product at item ${idx + 1} does not exist or is no longer available.`,
      };
    }

    if (!product.is_active) {
      return {
        success: false,
        error: `Product '${product.name}' is currently unavailable for ordering.`,
      };
    }

    // C. Fetch Variant
    let variant: any = null;
    if (supabase) {
      try {
        const { data: vData, error: vErr } = await supabase
          .from("product_variants")
          .select("id, product_id, name, price, is_active")
          .eq("id", item.variantId)
          .maybeSingle();
        if (!vErr && vData) variant = vData;
      } catch {
        // Fall back
      }
    }

    if (!variant) {
      return {
        success: false,
        error: `Selected portion/variant for '${product.name}' does not exist.`,
      };
    }

    if (variant.product_id !== product.id) {
      return {
        success: false,
        error: `Selected variant does not belong to '${product.name}'.`,
      };
    }

    if (!variant.is_active) {
      return {
        success: false,
        error: `Portion '${variant.name}' for '${product.name}' is currently sold out.`,
      };
    }

    const baseVariantPricePaise = toPaise(variant.price);
    if (isNaN(baseVariantPricePaise) || baseVariantPricePaise < 0) {
      return {
        success: false,
        error: `Invalid canonical price configured for variant '${variant.name}'.`,
      };
    }
    const baseVariantPrice = fromPaise(baseVariantPricePaise);

    // D. Fetch and Validate Customisations
    const validatedCustomisations: ValidatedCustomisation[] = [];
    const optionIds = item.customisationOptionIds || [];

    if (optionIds.length > 0) {
      // Fetch all selected options
      let optionsData: any = null;
      if (supabase) {
        try {
          const { data: oData, error: oErr } = await supabase
            .from("customisation_options")
            .select(`
              id,
              group_id,
              name,
              price_delta,
              is_available,
              customisation_groups (
                id,
                name,
                max_selection,
                min_selection,
                is_required
              )
            `)
            .in("id", optionIds);
          if (!oErr && oData && oData.length === optionIds.length) {
            optionsData = oData;
          }
        } catch {
          // Fall back
        }
      }

      if (!optionsData || optionsData.length !== optionIds.length) {
        return {
          success: false,
          error: `One or more selected customisation options for '${product.name}' are invalid.`,
        };
      }

      // Check group links to this product
      const groupIds = Array.from(new Set(optionsData.map((o: any) => o.group_id)));
      let groupLinks: any = null;
      if (supabase) {
        try {
          const { data: gData, error: gErr } = await supabase
            .from("product_customisation_groups")
            .select("group_id")
            .eq("product_id", product.id)
            .in("group_id", groupIds);
          if (!gErr && gData && gData.length === groupIds.length) {
            groupLinks = gData;
          }
        } catch {
          // Fall back
        }
      }

      if (!groupLinks || groupLinks.length !== groupIds.length) {
        return {
          success: false,
          error: `Selected customisation options do not belong to an allowed group for '${product.name}'.`,
        };
      }

      // Count selections per group to verify max_selection limits
      const groupCounts: Record<string, { count: number; max: number; name: string }> = {};

      for (const opt of optionsData as any[]) {
        if (!opt.is_available) {
          return {
            success: false,
            error: `Customisation option '${opt.name}' is currently unavailable.`,
          };
        }

        const grp = opt.customisation_groups;
        const grpId = opt.group_id;
        if (!groupCounts[grpId]) {
          groupCounts[grpId] = {
            count: 0,
            max: grp?.max_selection || 10,
            name: grp?.name || "Options",
          };
        }
        groupCounts[grpId].count += 1;

        if (groupCounts[grpId].count > groupCounts[grpId].max) {
          return {
            success: false,
            error: `Maximum selection limit of ${groupCounts[grpId].max} exceeded for '${groupCounts[grpId].name}'.`,
          };
        }

        const priceDeltaPaise = toPaise(opt.price_delta || 0);
        const priceDelta = fromPaise(priceDeltaPaise);
        const type: "exclusion" | "addon" =
          priceDeltaPaise > 0 || (grp?.name && grp.name.toLowerCase().includes("extra"))
            ? "addon"
            : "exclusion";

        validatedCustomisations.push({
          id: opt.id,
          name: opt.name,
          priceDelta,
          priceDeltaPaise,
          type,
        });
      }
    }

    // E. Calculate authoritative unit price and line subtotal in integer paise
    const addonDeltasPaise = validatedCustomisations
      .filter((c) => c.type === "addon")
      .map((c) => c.priceDeltaPaise ?? toPaise(c.priceDelta));

    const unitPricePaise = calculateUnitPricePaise(
      baseVariantPricePaise,
      addonDeltasPaise
    );
    const lineSubtotalPaise = calculateLineSubtotalPaise(
      unitPricePaise,
      item.quantity
    );

    const canonicalUnitPrice = fromPaise(unitPricePaise);
    const lineSubtotal = fromPaise(lineSubtotalPaise);

    validatedItems.push({
      productId: product.id,
      productName: product.name,
      variantId: variant.id,
      variantName: variant.name,
      baseVariantPrice,
      baseVariantPricePaise,
      unitPrice: canonicalUnitPrice,
      unitPricePaise,
      quantity: item.quantity,
      lineSubtotal,
      lineSubtotalPaise,
      customisations: validatedCustomisations,
    });
  }

  // 5. Calculate authoritative order totals using integer paise
  const itemsSubtotalPaise = validatedItems.reduce(
    (sum, item) => sum + (item.lineSubtotalPaise ?? toPaise(item.lineSubtotal)),
    0
  );
  const itemsSubtotal = fromPaise(itemsSubtotalPaise);

  // Minimum Order Value check (converted to paise)
  const minimumOrderValuePaise = toPaise(minimumOrderValue);
  if (minimumOrderValuePaise > 0 && itemsSubtotalPaise < minimumOrderValuePaise) {
    return {
      success: false,
      error: `Minimum order value of ₹${fromPaise(minimumOrderValuePaise).toFixed(2)} is required to place an order.`,
    };
  }

  // Tax percentage converted to integer Basis Points (e.g. 5% -> 500 bps, 5.5% -> 550 bps)
  const taxRateBasisPoints = toBasisPoints(taxPercentage);

  // Tax calculation in integer paise using Integer-Only Basis Points arithmetic
  const taxAmountPaise = calculateTaxPaise(
    itemsSubtotalPaise,
    taxRateBasisPoints,
    isTaxEnabled
  );
  const taxAmount = fromPaise(taxAmountPaise);

  // Packaging fee calculation in integer paise
  const packagingFeePaise = calculatePackagingFeePaise(
    packagingFeeAmount,
    isPackagingFeeEnabled
  );
  const calculatedPackagingFee = fromPaise(packagingFeePaise);

  // Final Total Amount in integer paise
  const totalAmountPaise = calculateTotalPaise(
    itemsSubtotalPaise,
    taxAmountPaise,
    packagingFeePaise
  );
  const totalAmount = fromPaise(totalAmountPaise);

  return {
    success: true,
    quote: {
      items: validatedItems,
      itemsSubtotal,
      itemsSubtotalPaise,
      isTaxEnabled,
      taxPercentage: fromBasisPoints(taxRateBasisPoints),
      taxRateBasisPoints,
      taxAmount,
      taxAmountPaise,
      isPackagingFeeEnabled,
      packagingFeeAmount: calculatedPackagingFee,
      packagingFeeAmountPaise: packagingFeePaise,
      totalAmount,
      totalAmountPaise,
      estimatedPrepTimeMinutes,
      currency: "INR",
    },
    customer: payload.customer,
    orderType: payload.orderType,
  };
}
