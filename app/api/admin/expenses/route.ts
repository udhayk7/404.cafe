// ============================================================================
// 404.cafe — Admin Expenses API Route Handler (Stage 10)
// Path: app/api/admin/expenses/route.ts
// Handles GET (list & summary) and POST (record new expense)
// ============================================================================

import { NextRequest, NextResponse } from "next/server";
import { verifyExpenseStaff } from "@/lib/expenses/auth";
import { getExpensesDb, getExpenseSummaryDb, createExpenseDb } from "@/lib/expenses/db-service";
import { validateCreateExpense } from "@/lib/validations/expenses";
import { formatISTDateString } from "@/lib/sales/date-utils";

export async function GET(request: NextRequest) {
  try {
    const staff = await verifyExpenseStaff(request);
    if (!staff) {
      return NextResponse.json(
        { error: "Authentication required.", code: "UNAUTHORIZED" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const startDate = searchParams.get("startDate") || undefined;
    const endDate = searchParams.get("endDate") || undefined;
    const category = searchParams.get("category") || undefined;
    const search = searchParams.get("search") || undefined;

    const today = formatISTDateString();
    let effectiveStart = startDate;
    let effectiveEnd = endDate;

    if (!staff.isOwner) {
      // Managers are strictly restricted to daily operational expenses
      if ((startDate && startDate !== today) || (endDate && endDate !== today)) {
        return NextResponse.json(
          {
            error: "Forbidden: Managers are restricted to daily operational expenses.",
            code: "FORBIDDEN",
          },
          { status: 403 }
        );
      }
      effectiveStart = today;
      effectiveEnd = today;
    }

    const filter = {
      startDate: effectiveStart,
      endDate: effectiveEnd,
      category: category as any,
      search,
    };

    const expenses = await getExpensesDb(staff.outletId, filter);
    const summary = await getExpenseSummaryDb(staff.outletId, effectiveStart, effectiveEnd);

    return NextResponse.json({
      expenses,
      summary,
    });
  } catch (err: any) {
    const status = err.status || 500;
    return NextResponse.json(
      { error: err.message || "Failed to retrieve expenses.", code: err.code || "INTERNAL_ERROR" },
      { status }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const staff = await verifyExpenseStaff(request);
    if (!staff) {
      return NextResponse.json(
        { error: "Authentication required.", code: "UNAUTHORIZED" },
        { status: 401 }
      );
    }

    const body = await request.json();
    const validation = validateCreateExpense(body);
    if (!validation.success || !validation.data) {
      return NextResponse.json(
        {
          error: validation.error || "Invalid expense payload.",
          code: "VALIDATION_ERROR",
        },
        { status: 400 }
      );
    }

    const created = await createExpenseDb(staff.outletId, validation.data, staff.userId);
    return NextResponse.json(created, { status: 201 });
  } catch (err: any) {
    const status = err.status || 500;
    return NextResponse.json(
      { error: err.message || "Failed to create expense.", code: err.code || "INTERNAL_ERROR" },
      { status }
    );
  }
}
