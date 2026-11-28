// ============================================================================
// 404.cafe — Stock Wastage Logging Endpoint
// POST /api/inventory/wastage
// Allowed for staff members (kitchen_staff, manager, owner)
// ============================================================================

import { NextRequest, NextResponse } from "next/server";
import { verifyInventoryStaff } from "@/lib/inventory/auth";
import { recordStockWastageDb } from "@/lib/inventory/db-service";
import type { StockWastageInput } from "@/types/inventory";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const staff = await verifyInventoryStaff(request);
    if (!staff) {
      return NextResponse.json(
        { error: "Authentication required. Please log in with a staff account.", code: "UNAUTHORIZED" },
        { status: 401 }
      );
    }

    let body: any;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON request body.", code: "INVALID_BODY" }, { status: 400 });
    }

    const { ingredientId, quantity, unit, reason, notes, idempotencyKey: bodyIdempotency } = body;

    if (!ingredientId || typeof ingredientId !== "string") {
      return NextResponse.json({ error: "Ingredient ID is required.", code: "VALIDATION_ERROR" }, { status: 400 });
    }

    if (quantity === undefined || typeof quantity !== "number" || quantity <= 0) {
      return NextResponse.json(
        { error: "Wastage quantity must be a positive number.", code: "VALIDATION_ERROR" },
        { status: 400 }
      );
    }

    if (!reason || typeof reason !== "string" || !reason.trim()) {
      return NextResponse.json({ error: "A valid wastage reason is required.", code: "VALIDATION_ERROR" }, { status: 400 });
    }

    const idempotencyKey =
      bodyIdempotency ||
      request.headers.get("x-idempotency-key") ||
      request.headers.get("idempotency-key") ||
      undefined;

    const payload: StockWastageInput = {
      ingredientId,
      quantity: Number(quantity),
      unit: unit ? String(unit).trim() : undefined,
      reason: reason.trim(),
      notes: notes ? String(notes).trim() : undefined,
      idempotencyKey,
    };

    const result = await recordStockWastageDb(staff.outletId, payload, staff.userId);

    return NextResponse.json({
      success: true,
      message: "Stock wastage logged successfully.",
      onHandStock: result.onHandStock,
      availableStock: result.availableStock,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    console.error("Error in POST /api/inventory/wastage:", err);
    const isMismatch = message.includes("mismatch");
    const isReserved = message.includes("reserved") || message.includes("Cannot waste");
    const status = (isReserved || isMismatch) ? 400 : 500;
    const code = isMismatch ? "UNIT_MISMATCH" : (isReserved ? "RESERVED_STOCK_PROTECTION" : "SERVER_ERROR");
    return NextResponse.json({ error: message, code }, { status });
  }
}
