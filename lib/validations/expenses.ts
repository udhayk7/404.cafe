// ============================================================================
// 404.cafe — Expense Input Validation (Stage 10)
// Module: lib/validations/expenses.ts
// Pure TypeScript validation adhering to zero-unnecessary-dependency commandment
// ============================================================================

import type {
  CreateExpenseInput,
  UpdateExpenseInput,
  ExpenseCategory,
  PaymentMode,
} from "@/types/expenses";

export const VALID_EXPENSE_CATEGORIES: ExpenseCategory[] = [
  "staff",
  "generator",
  "petrol",
  "maintenance",
  "utilities",
  "packaging_supplies",
  "miscellaneous",
];

export const VALID_PAYMENT_MODES: PaymentMode[] = [
  "cash",
  "bank_transfer",
  "upi",
  "card",
];

export function validateCreateExpense(input: any): {
  success: boolean;
  data?: CreateExpenseInput;
  error?: string;
} {
  if (!input || typeof input !== "object") {
    return { success: false, error: "Invalid request payload." };
  }

  // 1. Category
  if (!VALID_EXPENSE_CATEGORIES.includes(input.category)) {
    return {
      success: false,
      error: `Invalid expense category '${input.category}'. Must be one of: ${VALID_EXPENSE_CATEGORIES.join(", ")}`,
    };
  }

  // 2. Amount
  const amount = Number(input.amount);
  if (isNaN(amount) || amount <= 0) {
    return { success: false, error: "Expense amount must be greater than zero." };
  }
  if (amount > 1000000) {
    return { success: false, error: "Expense amount cannot exceed ₹10,00,000." };
  }

  // 3. Payment Mode
  if (!VALID_PAYMENT_MODES.includes(input.paymentMode)) {
    return {
      success: false,
      error: `Invalid payment mode '${input.paymentMode}'. Must be one of: ${VALID_PAYMENT_MODES.join(", ")}`,
    };
  }

  // 4. Description
  if (
    !input.description ||
    typeof input.description !== "string" ||
    input.description.trim().length < 3
  ) {
    return { success: false, error: "Description must be at least 3 characters." };
  }
  if (input.description.trim().length > 500) {
    return { success: false, error: "Description cannot exceed 500 characters." };
  }

  // 5. Incurred Date
  if (
    !input.incurredOn ||
    typeof input.incurredOn !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(input.incurredOn)
  ) {
    return { success: false, error: "Incurred date must be in YYYY-MM-DD format." };
  }

  // 6. Optional Receipt URL
  if (input.receiptUrl && typeof input.receiptUrl !== "string") {
    return { success: false, error: "Receipt URL must be a valid URL string." };
  }

  return {
    success: true,
    data: {
      category: input.category,
      amount: Math.round(amount * 100) / 100,
      paymentMode: input.paymentMode,
      description: input.description.trim(),
      incurredOn: input.incurredOn,
      receiptUrl: input.receiptUrl || null,
    },
  };
}

export function validateUpdateExpense(input: any): {
  success: boolean;
  data?: UpdateExpenseInput;
  error?: string;
} {
  if (!input || typeof input !== "object") {
    return { success: false, error: "Invalid request payload." };
  }

  const data: UpdateExpenseInput = {};

  if (input.category !== undefined) {
    if (!VALID_EXPENSE_CATEGORIES.includes(input.category)) {
      return {
        success: false,
        error: `Invalid expense category '${input.category}'. Must be one of: ${VALID_EXPENSE_CATEGORIES.join(", ")}`,
      };
    }
    data.category = input.category;
  }

  if (input.amount !== undefined) {
    const amount = Number(input.amount);
    if (isNaN(amount) || amount <= 0) {
      return { success: false, error: "Expense amount must be greater than zero." };
    }
    if (amount > 1000000) {
      return { success: false, error: "Expense amount cannot exceed ₹10,00,000." };
    }
    data.amount = Math.round(amount * 100) / 100;
  }

  if (input.paymentMode !== undefined) {
    if (!VALID_PAYMENT_MODES.includes(input.paymentMode)) {
      return {
        success: false,
        error: `Invalid payment mode '${input.paymentMode}'. Must be one of: ${VALID_PAYMENT_MODES.join(", ")}`,
      };
    }
    data.paymentMode = input.paymentMode;
  }

  if (input.description !== undefined) {
    if (
      typeof input.description !== "string" ||
      input.description.trim().length < 3
    ) {
      return { success: false, error: "Description must be at least 3 characters." };
    }
    if (input.description.trim().length > 500) {
      return { success: false, error: "Description cannot exceed 500 characters." };
    }
    data.description = input.description.trim();
  }

  if (input.incurredOn !== undefined) {
    if (
      typeof input.incurredOn !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(input.incurredOn)
    ) {
      return { success: false, error: "Incurred date must be in YYYY-MM-DD format." };
    }
    data.incurredOn = input.incurredOn;
  }

  if (input.receiptUrl !== undefined) {
    data.receiptUrl = input.receiptUrl || null;
  }

  return { success: true, data };
}
