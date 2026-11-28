// ============================================================================
// 404.cafe — Manual Stock Adjustment Endpoint
// POST /api/inventory/adjust
// Management only (owner, manager)
// ============================================================================

import { NextRequest, NextResponse } from "next/server";
import { verifyInventoryStaff } from "@/lib/inventory/auth";
import { recordStockAdjustmentDb } from "@/lib/inventory/db-service";
import type { StockAdjustmentInput } from "@/types/inventory";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const staff = await verifyInventoryStaff(request, { requireManagement: true });
    if (!staff) {
      return NextResponse.json(
        {
          error: "Unauthorized: only cafe management (owner or manager) can record stock adjustments.",
          code: "FORBIDDEN",
        },
        { status: 403 }
      );
    }

    let body: any;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON request body.", code: "INVALID_BODY" }, { status: 400 });
    }

    const { ingredientId, adjustmentMode, value, unit, reason, notes } = body;

    if (!ingredientId || typeof ingredientId !== "string") {
      return NextResponse.json({ error: "Ingredient ID is required.", code: "VALIDATION_ERROR" }, { status: 400 });
    }

    if (!adjustmentMode || !["physical_count", "delta"].includes(adjustmentMode)) {
      return NextResponse.json(
        { error: "Adjustment mode must be 'physical_count' or 'delta'.", code: "VALIDATION_ERROR" },
        { status: 400 }
      );
    }

    if (value === undefined || typeof value !== "number" || isNaN(value)) {
      return NextResponse.json(
        { error: "A valid numerical value is required.", code: "VALIDATION_ERROR" },
        { status: 400 }
      );
    }

    if (adjustmentMode === "physical_count" && value < 0) {
      return NextResponse.json(
        { error: "Physical count cannot be negative.", code: "VALIDATION_ERROR" },
        { status: 400 }
      );
    }

    if (!reason || typeof reason !== "string" || !reason.trim()) {
      return NextResponse.json({ error: "A valid adjustment reason is required.", code: "VALIDATION_ERROR" }, { status: 400 });
    }

    const payload: StockAdjustmentInput = {
      ingredientId,
      adjustmentMode,
      value: Number(value),
      unit: unit ? String(unit).trim() : undefined,
      reason: reason.trim(),
      notes: notes ? String(notes).trim() : undefined,
    };

    const result = await recordStockAdjustmentDb(staff.outletId, payload, staff.userId);

    return NextResponse.json({
      success: true,
      message: "Stock adjustment recorded successfully.",
      onHandStock: result.onHandStock,
      availableStock: result.availableStock,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    console.error("Error in POST /api/inventory/adjust:", err);
    const isMismatch = message.includes("mismatch");
    const isNegative = message.includes("negative");
    const status = (isNegative || isMismatch) ? 400 : 500;
    const code = isMismatch ? "UNIT_MISMATCH" : (isNegative ? "NEGATIVE_STOCK_PREVENTED" : "SERVER_ERROR");
    return NextResponse.json({ error: message, code }, { status });
  }
}
