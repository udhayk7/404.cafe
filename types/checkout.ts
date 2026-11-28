// ============================================================================
// 404.cafe — Checkout Types & Data Contracts (Stage 5A)
// ============================================================================

export interface CheckoutCustomerInfo {
  name: string;
  phone: string;
  email?: string;
  notes?: string;
}

export interface CheckoutItemInput {
  productId: string;
  variantId: string;
  customisationOptionIds?: string[];
  quantity: number;
}

export interface CheckoutValidationRequest {
  customer: CheckoutCustomerInfo;
  orderType: "dine_in" | "takeaway";
  items: CheckoutItemInput[];
}

export interface ValidatedCustomisation {
  id: string;
  name: string;
  priceDelta: number; // in Rupees
  priceDeltaPaise?: number; // in Integer Paise
  type: "exclusion" | "addon";
}

export interface ValidatedQuoteItem {
  productId: string;
  productName: string;
  variantId: string;
  variantName: string;
  baseVariantPrice: number; // in Rupees
  baseVariantPricePaise?: number; // in Integer Paise
  unitPrice: number; // in Rupees
  unitPricePaise?: number; // in Integer Paise
  quantity: number;
  lineSubtotal: number; // in Rupees
  lineSubtotalPaise?: number; // in Integer Paise
  customisations: ValidatedCustomisation[];
}

export interface CheckoutQuote {
  items: ValidatedQuoteItem[];
  itemsSubtotal: number; // in Rupees
  itemsSubtotalPaise?: number; // in Integer Paise
  isTaxEnabled: boolean;
  taxPercentage: number;
  taxRateBasisPoints?: number; // Integer Basis Points (e.g. 500 for 5%, 550 for 5.5%)
  taxAmount: number; // in Rupees
  taxAmountPaise?: number; // in Integer Paise
  isPackagingFeeEnabled: boolean;
  packagingFeeAmount: number; // in Rupees
  packagingFeeAmountPaise?: number; // in Integer Paise
  totalAmount: number; // in Rupees
  estimatedPrepTimeMinutes?: number;
  totalAmountPaise?: number; // in Integer Paise
  currency: "INR";
}

export interface CheckoutValidationResponse {
  success: boolean;
  quote?: CheckoutQuote;
  customer?: CheckoutCustomerInfo;
  orderType?: "dine_in" | "takeaway";
  error?: string;
  fieldErrors?: Record<string, string>;
  itemErrors?: Array<{ index: number; message: string }>;
}
