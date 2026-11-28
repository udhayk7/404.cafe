// ============================================================================
// 404.cafe — Stock Receipt / Purchase Endpoint
// POST /api/inventory/receipt
// Management only (owner, manager)
// ============================================================================

import { NextRequest, NextResponse } from "next/server";
import { verifyInventoryStaff } from "@/lib/inventory/auth";
import { recordStockReceiptDb } from "@/lib/inventory/db-service";
import type { StockReceiptInput } from "@/types/inventory";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const staff = await verifyInventoryStaff(request, { requireManagement: true });
    if (!staff) {
      return NextResponse.json(
        {
          error: "Unauthorized: only cafe management (owner or manager) can record stock receipts.",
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

    const { ingredientId, quantity, unit, unitCost, purchaseDate, supplierReference, notes, idempotencyKey: bodyIdempotency } = body;

    if (!ingredientId || typeof ingredientId !== "string") {
      return NextResponse.json({ error: "Ingredient ID is required.", code: "VALIDATION_ERROR" }, { status: 400 });
    }

    if (quantity === undefined || typeof quantity !== "number" || quantity <= 0) {
      return NextResponse.json(
        { error: "Quantity must be a positive number.", code: "VALIDATION_ERROR" },
        { status: 400 }
      );
    }

    const idempotencyKey =
      bodyIdempotency ||
      request.headers.get("x-idempotency-key") ||
      request.headers.get("idempotency-key") ||
      undefined;

    const payload: StockReceiptInput = {
      ingredientId,
      quantity: Number(quantity),
      unit: unit ? String(unit).trim() : undefined,
      unitCost: unitCost !== undefined ? Number(unitCost) : undefined,
      purchaseDate,
      supplierReference: supplierReference ? String(supplierReference).trim() : undefined,
      notes: notes ? String(notes).trim() : undefined,
      idempotencyKey,
    };

    const result = await recordStockReceiptDb(staff.outletId, payload, staff.userId);

    return NextResponse.json({
      success: true,
      message: `Successfully received ${payload.quantity} units of stock.`,
      onHandStock: result.onHandStock,
      availableStock: result.availableStock,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    console.error("Error in POST /api/inventory/receipt:", err);
    const isMismatch = message.includes("mismatch");
    return NextResponse.json(
      { error: message, code: isMismatch ? "UNIT_MISMATCH" : "SERVER_ERROR" },
      { status: isMismatch ? 400 : 500 }
    );
  }
}
