// ============================================================================
// 404.cafe — Batch Daily Stock Receipt / Intake Endpoint
// POST /api/inventory/batch-receipt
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
      return NextResponse.json(
        { error: "Invalid JSON request body.", code: "INVALID_BODY" },
        { status: 400 }
      );
    }

    const { entries, defaultNotes } = body;

    if (!Array.isArray(entries)) {
      return NextResponse.json(
        { error: "Entries must be an array of ingredient stock receipts.", code: "VALIDATION_ERROR" },
        { status: 400 }
      );
    }

    // Filter valid positive entries (blank / empty fields are completely ignored)
    const validEntries = entries.filter((e) => {
      if (!e || typeof e !== "object") return false;
      if (!e.ingredientId || typeof e.ingredientId !== "string") return false;
      if (e.quantity === undefined || e.quantity === null || String(e.quantity).trim() === "") return false;
      const q = Number(e.quantity);
      return !isNaN(q) && q > 0;
    });

    if (validEntries.length === 0) {
      return NextResponse.json(
        {
          error: "No valid stock entries to record. Please enter a quantity for at least one ingredient.",
          code: "NO_ENTRIES",
        },
        { status: 400 }
      );
    }

    const results: Array<{ ingredientId: string; quantity: number; onHandStock: number; availableStock: number }> = [];

    for (const entry of validEntries) {
      const payload: StockReceiptInput = {
        ingredientId: entry.ingredientId,
        quantity: Number(entry.quantity),
        unit: entry.unit ? String(entry.unit).trim() : undefined,
        unitCost: entry.unitCost !== undefined && entry.unitCost !== null && !isNaN(Number(entry.unitCost))
          ? Number(entry.unitCost)
          : undefined,
        notes: entry.notes?.trim() || defaultNotes?.trim() || "Daily batch stock entry",
      };

      const res = await recordStockReceiptDb(staff.outletId, payload, staff.userId);
      results.push({
        ingredientId: entry.ingredientId,
        quantity: payload.quantity,
        onHandStock: res.onHandStock,
        availableStock: res.availableStock,
      });
    }

    return NextResponse.json({
      success: true,
      message: `Successfully recorded daily stock for ${results.length} ingredient${results.length === 1 ? "" : "s"}.`,
      updatedCount: results.length,
      results,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    console.error("Error in POST /api/inventory/batch-receipt:", err);
    return NextResponse.json(
      { error: message, code: "SERVER_ERROR" },
      { status: 500 }
    );
  }
}
