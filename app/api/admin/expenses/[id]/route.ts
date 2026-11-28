// ============================================================================
// 404.cafe — Admin Expense Item API Route Handler (Stage 10)
// Path: app/api/admin/expenses/[id]/route.ts
// Handles GET (single), PATCH (update), and DELETE (owner-only void)
// ============================================================================

import { NextRequest, NextResponse } from "next/server";
import { verifyExpenseStaff } from "@/lib/expenses/auth";
import {
  getExpenseByIdDb,
  updateExpenseDb,
  deleteExpenseDb,
} from "@/lib/expenses/db-service";
import { validateUpdateExpense } from "@/lib/validations/expenses";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const staff = await verifyExpenseStaff(request);
    if (!staff) {
      return NextResponse.json(
        { error: "Authentication required.", code: "UNAUTHORIZED" },
        { status: 401 }
      );
    }

    const { id } = await params;
    const expense = await getExpenseByIdDb(id);
    if (!expense) {
      return NextResponse.json(
        { error: "Expense not found.", code: "NOT_FOUND" },
        { status: 404 }
      );
    }

    return NextResponse.json(expense);
  } catch (err: any) {
    const status = err.status || 500;
    return NextResponse.json(
      { error: err.message || "Failed to retrieve expense.", code: err.code || "INTERNAL_ERROR" },
      { status }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const staff = await verifyExpenseStaff(request);
    if (!staff) {
      return NextResponse.json(
        { error: "Authentication required.", code: "UNAUTHORIZED" },
        { status: 401 }
      );
    }

    const { id } = await params;
    const body = await request.json();
    const validation = validateUpdateExpense(body);
    if (!validation.success || !validation.data) {
      return NextResponse.json(
        {
          error: validation.error || "Invalid update payload.",
          code: "VALIDATION_ERROR",
        },
        { status: 400 }
      );
    }

    const updated = await updateExpenseDb(id, validation.data, staff.userId);
    return NextResponse.json(updated);
  } catch (err: any) {
    const status = err.status || 500;
    return NextResponse.json(
      { error: err.message || "Failed to update expense.", code: err.code || "INTERNAL_ERROR" },
      { status }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // Expense deletion is strictly restricted to Owner
    const staff = await verifyExpenseStaff(request, { requireOwner: true });
    if (!staff) {
      return NextResponse.json(
        { error: "Authentication required.", code: "UNAUTHORIZED" },
        { status: 401 }
      );
    }

    const { id } = await params;
    await deleteExpenseDb(id, staff.userId);

    return NextResponse.json({
      success: true,
      message: "Expense record deleted successfully.",
    });
  } catch (err: any) {
    const status = err.status || 500;
    return NextResponse.json(
      { error: err.message || "Failed to delete expense.", code: err.code || "INTERNAL_ERROR" },
      { status }
    );
  }
}
