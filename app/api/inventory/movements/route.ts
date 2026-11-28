// ============================================================================
// 404.cafe — Stock Movement Audit Trail Endpoint
// GET /api/inventory/movements
// Read-only audit trail for staff (owner, manager, kitchen_staff)
// ============================================================================

import { NextRequest, NextResponse } from "next/server";
import { verifyInventoryStaff } from "@/lib/inventory/auth";
import { getStockMovementsDb } from "@/lib/inventory/db-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const staff = await verifyInventoryStaff(request);
    if (!staff) {
      return NextResponse.json(
        { error: "Authentication required. Please log in with a staff account.", code: "UNAUTHORIZED" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const ingredientId = searchParams.get("ingredientId") || undefined;
    const limit = Math.min(Number(searchParams.get("limit") || 50), 100);
    const offset = Number(searchParams.get("offset") || 0);

    const movements = await getStockMovementsDb(staff.outletId, {
      ingredientId,
      limit,
      offset,
    });

    return NextResponse.json({
      success: true,
      movements,
      limit,
      offset,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    console.error("Error in GET /api/inventory/movements:", err);
    return NextResponse.json({ error: message, code: "SERVER_ERROR" }, { status: 500 });
  }
}
