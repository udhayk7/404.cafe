// ============================================================================
// 404.cafe — Expense Management Types (Stage 10)
// Module: types/expenses.ts
// ============================================================================

export type ExpenseCategory =
  | "staff"
  | "generator"
  | "petrol"
  | "maintenance"
  | "utilities"
  | "packaging_supplies"
  | "miscellaneous";

export type PaymentMode = "cash" | "bank_transfer" | "upi" | "card";

export interface ExpenseRecord {
  id: string;
  outletId: string;
  category: ExpenseCategory;
  amount: number;
  paymentMode: PaymentMode;
  description: string;
  receiptUrl?: string | null;
  incurredOn: string; // YYYY-MM-DD
  loggedBy?: string | null;
  loggedByName?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateExpenseInput {
  category: ExpenseCategory;
  amount: number;
  paymentMode: PaymentMode;
  description: string;
  incurredOn: string; // YYYY-MM-DD
  receiptUrl?: string | null;
}

export interface UpdateExpenseInput {
  category?: ExpenseCategory;
  amount?: number;
  paymentMode?: PaymentMode;
  description?: string;
  incurredOn?: string;
  receiptUrl?: string | null;
}

export interface ExpenseFilter {
  startDate?: string;
  endDate?: string;
  category?: ExpenseCategory | "all";
  search?: string;
}

export interface ExpenseCategoryStat {
  category: ExpenseCategory;
  amount: number;
  count: number;
  percentage: number;
}

export interface ExpenseSummary {
  totalExpenses: number;
  expenseCount: number;
  byCategory: ExpenseCategoryStat[];
}
