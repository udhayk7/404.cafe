// ============================================================================
// 404.cafe — Expense Database Service (Stage 10)
// Module: lib/expenses/db-service.ts
// Handles expense CRUD, ledger filtering, and summary metrics
// using cloud-compatible Supabase Admin Client (PostgREST)
// ============================================================================

import { createAdminClient } from "@/lib/supabase/admin";
import type {
  ExpenseRecord,
  CreateExpenseInput,
  UpdateExpenseInput,
  ExpenseFilter,
  ExpenseSummary,
  ExpenseCategoryStat,
  ExpenseCategory,
  PaymentMode,
} from "@/types/expenses";

/**
 * Retrieves a list of expenses matching the given filter.
 */
export async function getExpensesDb(
  outletId: string,
  filter?: ExpenseFilter
): Promise<ExpenseRecord[]> {
  const admin = createAdminClient();
  let query = admin
    .from("expenses")
    .select(`
      id,
      outlet_id,
      category,
      amount,
      payment_mode,
      description,
      receipt_url,
      incurred_on,
      logged_by,
      created_at,
      updated_at,
      user_profiles:logged_by (full_name)
    `)
    .eq("outlet_id", outletId)
    .order("incurred_on", { ascending: false })
    .order("created_at", { ascending: false });

  if (filter?.startDate) {
    query = query.gte("incurred_on", filter.startDate);
  }
  if (filter?.endDate) {
    query = query.lte("incurred_on", filter.endDate);
  }
  if (filter?.category && filter.category !== "all") {
    query = query.eq("category", filter.category);
  }
  if (filter?.search) {
    query = query.ilike("description", `%${filter.search}%`);
  }

  const { data, error } = await query;
  if (error || !data) {
    return [];
  }

  return data.map((row: any) => ({
    id: row.id,
    outletId: row.outlet_id,
    category: row.category as ExpenseCategory,
    amount: Number(row.amount),
    paymentMode: row.payment_mode as PaymentMode,
    description: row.description,
    receiptUrl: row.receipt_url,
    incurredOn: row.incurred_on,
    loggedBy: row.logged_by,
    loggedByName: row.user_profiles?.full_name || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}

/**
 * Retrieves a single expense record by ID.
 */
export async function getExpenseByIdDb(id: string): Promise<ExpenseRecord | null> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("expenses")
    .select(`
      id,
      outlet_id,
      category,
      amount,
      payment_mode,
      description,
      receipt_url,
      incurred_on,
      logged_by,
      created_at,
      updated_at,
      user_profiles:logged_by (full_name)
    `)
    .eq("id", id)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  return {
    id: data.id,
    outletId: data.outlet_id,
    category: data.category as ExpenseCategory,
    amount: Number(data.amount),
    paymentMode: data.payment_mode as PaymentMode,
    description: data.description,
    receiptUrl: data.receipt_url,
    incurredOn: data.incurred_on,
    loggedBy: data.logged_by,
    loggedByName: (data as any).user_profiles?.full_name || null,
    createdAt: data.created_at,
    updatedAt: data.updated_at,
  };
}

/**
 * Creates a new expense entry. Database triggers record audit logs.
 */
export async function createExpenseDb(
  outletId: string,
  input: CreateExpenseInput,
  actorId?: string
): Promise<ExpenseRecord> {
  if (input.amount <= 0) {
    throw new Error("Expense amount must be greater than zero.");
  }
  if (!input.description || input.description.trim().length === 0) {
    throw new Error("Expense description is required.");
  }

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("expenses")
    .insert({
      outlet_id: outletId,
      category: input.category,
      amount: input.amount,
      payment_mode: input.paymentMode,
      description: input.description.trim(),
      incurred_on: input.incurredOn,
      receipt_url: input.receiptUrl || null,
      logged_by: actorId || null,
    })
    .select(`
      id,
      outlet_id,
      category,
      amount,
      payment_mode,
      description,
      receipt_url,
      incurred_on,
      logged_by,
      created_at,
      updated_at,
      user_profiles:logged_by (full_name)
    `)
    .single();

  if (error || !data) {
    throw new Error(`Failed to create expense: ${error?.message || "Unknown error"}`);
  }

  return {
    id: data.id,
    outletId: data.outlet_id,
    category: data.category as ExpenseCategory,
    amount: Number(data.amount),
    paymentMode: data.payment_mode as PaymentMode,
    description: data.description,
    receiptUrl: data.receipt_url,
    incurredOn: data.incurred_on,
    loggedBy: data.logged_by,
    loggedByName: (data as any).user_profiles?.full_name || null,
    createdAt: data.created_at,
    updatedAt: data.updated_at,
  };
}

/**
 * Updates an existing expense entry. Database triggers record audit logs.
 */
export async function updateExpenseDb(
  id: string,
  input: UpdateExpenseInput,
  actorId?: string
): Promise<ExpenseRecord> {
  const existing = await getExpenseByIdDb(id);
  if (!existing) {
    throw new Error(`Expense with ID ${id} not found.`);
  }

  if (input.amount !== undefined && input.amount <= 0) {
    throw new Error("Expense amount must be greater than zero.");
  }

  const admin = createAdminClient();
  const updatePayload: any = {
    updated_at: new Date().toISOString(),
  };
  if (input.category) updatePayload.category = input.category;
  if (input.amount !== undefined) updatePayload.amount = input.amount;
  if (input.paymentMode) updatePayload.payment_mode = input.paymentMode;
  if (input.description !== undefined) updatePayload.description = input.description.trim();
  if (input.incurredOn) updatePayload.incurred_on = input.incurredOn;
  if (input.receiptUrl !== undefined) updatePayload.receipt_url = input.receiptUrl;

  const { data, error } = await admin
    .from("expenses")
    .update(updatePayload)
    .eq("id", id)
    .select(`
      id,
      outlet_id,
      category,
      amount,
      payment_mode,
      description,
      receipt_url,
      incurred_on,
      logged_by,
      created_at,
      updated_at,
      user_profiles:logged_by (full_name)
    `)
    .single();

  if (error || !data) {
    throw new Error(`Failed to update expense: ${error?.message || "Unknown error"}`);
  }

  return {
    id: data.id,
    outletId: data.outlet_id,
    category: data.category as ExpenseCategory,
    amount: Number(data.amount),
    paymentMode: data.payment_mode as PaymentMode,
    description: data.description,
    receiptUrl: data.receipt_url,
    incurredOn: data.incurred_on,
    loggedBy: data.logged_by,
    loggedByName: (data as any).user_profiles?.full_name || null,
    createdAt: data.created_at,
    updatedAt: data.updated_at,
  };
}

/**
 * Deletes or voids an expense entry.
 * Note: Enforced as Owner-only by trigger trg_protect_expense_deletion.
 */
export async function deleteExpenseDb(id: string, actorId?: string): Promise<void> {
  const existing = await getExpenseByIdDb(id);
  if (!existing) {
    throw new Error(`Expense with ID ${id} not found.`);
  }

  const admin = createAdminClient();
  const { error } = await admin.from("expenses").delete().eq("id", id);
  if (error) {
    throw new Error(`Failed to delete expense: ${error.message}`);
  }
}

/**
 * Aggregates expense summary metrics (total and by category) for a date range.
 */
export async function getExpenseSummaryDb(
  outletId: string,
  startDate?: string,
  endDate?: string
): Promise<ExpenseSummary> {
  const admin = createAdminClient();
  let query = admin
    .from("expenses")
    .select("amount, category")
    .eq("outlet_id", outletId);

  if (startDate) {
    query = query.gte("incurred_on", startDate);
  }
  if (endDate) {
    query = query.lte("incurred_on", endDate);
  }

  const { data, error } = await query;
  if (error || !data) {
    return {
      totalExpenses: 0,
      expenseCount: 0,
      byCategory: [],
    };
  }

  let totalExpenses = 0;
  const count = data.length;
  const categoryMap = new Map<ExpenseCategory, { amount: number; count: number }>();

  for (const row of data) {
    const amt = Number(row.amount || 0);
    totalExpenses += amt;
    const cat = row.category as ExpenseCategory;
    const current = categoryMap.get(cat) || { amount: 0, count: 0 };
    categoryMap.set(cat, {
      amount: current.amount + amt,
      count: current.count + 1,
    });
  }

  const roundedTotal = Math.round(totalExpenses * 100) / 100;

  const byCategory: ExpenseCategoryStat[] = Array.from(categoryMap.entries())
    .map(([category, stats]) => {
      const amt = Math.round(stats.amount * 100) / 100;
      return {
        category,
        amount: amt,
        count: stats.count,
        percentage: roundedTotal > 0 ? Math.round((amt / roundedTotal) * 1000) / 10 : 0,
      };
    })
    .sort((a, b) => b.amount - a.amount);

  return {
    totalExpenses: roundedTotal,
    expenseCount: count,
    byCategory,
  };
}
