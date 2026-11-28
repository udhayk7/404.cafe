// ============================================================================
// 404.cafe — Checkout Input Validation (Stage 5A)
// ============================================================================

import type {
  CheckoutCustomerInfo,
  CheckoutValidationRequest,
} from "@/types/checkout";

/**
 * Validates an Indian mobile phone number.
 * Accepts 10 digits starting with 6, 7, 8, or 9.
 * Permits optional country code (+91 or 91) and leading zero.
 * Strips whitespace, dashes, and parentheses before validation.
 */
export function validateIndianPhoneNumber(rawPhone: string): {
  isValid: boolean;
  normalized: string;
  error?: string;
} {
  if (!rawPhone || typeof rawPhone !== "string") {
    return {
      isValid: false,
      normalized: "",
      error: "Phone number is required for order pickup identification.",
    };
  }

  // Remove common punctuation and whitespace
  let clean = rawPhone.replace(/[\s\-\(\)\.]/g, "");

  // Handle +91 or 91 prefix
  if (clean.startsWith("+91")) {
    clean = clean.slice(3);
  } else if (clean.startsWith("91") && clean.length === 12) {
    clean = clean.slice(2);
  } else if (clean.startsWith("0") && clean.length === 11) {
    clean = clean.slice(1);
  }

  // Standard Indian 10-digit mobile check: must start with 6, 7, 8, or 9
  const indianMobileRegex = /^[6-9]\d{9}$/;

  if (!indianMobileRegex.test(clean)) {
    return {
      isValid: false,
      normalized: clean,
      error: "Please enter a valid 10-digit Indian mobile number (e.g. 9876543210).",
    };
  }

  return {
    isValid: true,
    normalized: clean,
  };
}

/**
 * Validates customer contact and identification fields for guest checkout.
 */
export function validateCustomerInfo(customer: CheckoutCustomerInfo): {
  isValid: boolean;
  normalized: CheckoutCustomerInfo;
  errors: Record<string, string>;
} {
  const errors: Record<string, string> = {};

  // 1. Full Name (Required)
  const trimmedName = (customer.name || "").trim();
  if (!trimmedName) {
    errors.name = "Full name is required for order pickup identification.";
  } else if (trimmedName.length < 2) {
    errors.name = "Full name must be at least 2 characters.";
  } else if (trimmedName.length > 100) {
    errors.name = "Full name cannot exceed 100 characters.";
  }

  // 2. Mobile Number (Required)
  const phoneValidation = validateIndianPhoneNumber(customer.phone);
  if (!phoneValidation.isValid) {
    errors.phone = phoneValidation.error || "Invalid mobile number.";
  }

  // 3. Email (Optional, but validated if provided)
  const trimmedEmail = (customer.email || "").trim();
  if (trimmedEmail) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      errors.email = "Please enter a valid email address.";
    } else if (trimmedEmail.length > 150) {
      errors.email = "Email address cannot exceed 150 characters.";
    }
  }

  // 4. Special Instructions (Optional, max 150 chars)
  const trimmedNotes = (customer.notes || "").trim();
  if (trimmedNotes && trimmedNotes.length > 150) {
    errors.notes = "Special cooking notes cannot exceed 150 characters.";
  }

  return {
    isValid: Object.keys(errors).length === 0,
    normalized: {
      name: trimmedName,
      phone: phoneValidation.normalized || customer.phone,
      email: trimmedEmail || undefined,
      notes: trimmedNotes || undefined,
    },
    errors,
  };
}

/**
 * Validates basic request envelope and structural integrity before DB lookups.
 */
export function validateCheckoutPayloadStructure(payload: any): {
  isValid: boolean;
  data?: CheckoutValidationRequest;
  error?: string;
  fieldErrors?: Record<string, string>;
} {
  if (!payload || typeof payload !== "object") {
    return { isValid: false, error: "Invalid request payload. Expected JSON object." };
  }

  // Order type
  const orderType = payload.orderType;
  if (orderType !== "takeaway" && orderType !== "dine_in") {
    return {
      isValid: false,
      error: "Order fulfillment type must be either 'takeaway' or 'dine_in'.",
    };
  }

  // Customer info
  if (!payload.customer || typeof payload.customer !== "object") {
    return {
      isValid: false,
      error: "Customer information is required.",
      fieldErrors: { name: "Name is required", phone: "Phone is required" },
    };
  }

  const customerValidation = validateCustomerInfo(payload.customer);
  if (!customerValidation.isValid) {
    return {
      isValid: false,
      error: "Please correct the customer information errors.",
      fieldErrors: customerValidation.errors,
    };
  }

  // Cart items array
  if (!Array.isArray(payload.items) || payload.items.length === 0) {
    return {
      isValid: false,
      error: "Your cart is empty. Please add items before checking out.",
    };
  }

  if (payload.items.length > 50) {
    return {
      isValid: false,
      error: "Order contains too many items. Please contact staff for bulk catering.",
    };
  }

  // Verify each item's basic schema
  for (let idx = 0; idx < payload.items.length; idx++) {
    const item = payload.items[idx];
    if (!item || typeof item !== "object") {
      return { isValid: false, error: `Item at index ${idx} is malformed.` };
    }

    if (!item.productId || typeof item.productId !== "string") {
      return { isValid: false, error: `Item at index ${idx} is missing a valid productId.` };
    }

    if (item.productId.startsWith("demo-")) {
      return {
        isValid: false,
        error: "Illustrative demo preview products cannot be added to a real order.",
      };
    }

    if (!item.variantId || typeof item.variantId !== "string") {
      return { isValid: false, error: `Item at index ${idx} is missing a valid variantId.` };
    }

    if (typeof item.quantity !== "number" || !Number.isInteger(item.quantity) || item.quantity < 1) {
      return { isValid: false, error: `Item at index ${idx} must have an integer quantity of at least 1.` };
    }

    if (item.quantity > 25) {
      return { isValid: false, error: `Item at index ${idx} exceeds the per-item limit of 25.` };
    }

    if (item.customisationOptionIds !== undefined) {
      if (!Array.isArray(item.customisationOptionIds)) {
        return { isValid: false, error: `Item at index ${idx} has invalid customisation options format.` };
      }
      for (const optId of item.customisationOptionIds) {
        if (typeof optId !== "string") {
          return { isValid: false, error: `Item at index ${idx} has an invalid customisation option ID.` };
        }
      }
    }
  }

  return {
    isValid: true,
    data: {
      customer: customerValidation.normalized,
      orderType,
      items: payload.items,
    },
  };
}
