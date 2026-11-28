// ============================================================================
// 404.cafe — Inventory Status & Summary API Endpoint
// GET /api/inventory
// ============================================================================

import { NextRequest, NextResponse } from "next/server";
import { verifyInventoryStaff } from "@/lib/inventory/auth";
import { getInventoryStatusDb, getInventorySummaryDb } from "@/lib/inventory/db-service";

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
    const search = searchParams.get("search") || undefined;
    const statusFilter = searchParams.get("status") || "all";
    const sortField = searchParams.get("sortField") || "name";
    const sortOrder = (searchParams.get("sortOrder") as "asc" | "desc") || "asc";

    const [items, summary] = await Promise.all([
      getInventoryStatusDb(staff.outletId, { search, statusFilter, sortField, sortOrder }),
      getInventorySummaryDb(staff.outletId),
    ]);

    return NextResponse.json({
      success: true,
      items,
      summary,
      staff: {
        role: staff.role,
        isManagement: staff.isManagement,
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    console.error("Error in GET /api/inventory:", err);
    return NextResponse.json({ error: message, code: "SERVER_ERROR" }, { status: 500 });
  }
}
