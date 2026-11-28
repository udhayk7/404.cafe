// ============================================================================
// 404.cafe — Kitchen Operational Orders Endpoint
// GET /api/kitchen/orders
// Returns active eligible orders and database-backed summary counts for staff
// ============================================================================

import { NextRequest, NextResponse } from "next/server";
import { verifyKitchenStaff } from "@/lib/kitchen/auth";
import {
  getKitchenOrders,
  getKitchenSummaryCounts,
  getKitchenSettings,
} from "@/lib/kitchen/db-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const staff = await verifyKitchenStaff(request);
    if (!staff) {
      return NextResponse.json(
        { error: "Authentication required. Please log in with a staff account.", code: "UNAUTHORIZED" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const view = searchParams.get("view") || "active"; // "active" | "completed" | "all"
    // Non-owner staff are strictly scoped to their assigned outlet
    const requestedOutletId = searchParams.get("outletId");
    const outletId = staff.role === "owner" && requestedOutletId ? requestedOutletId : staff.outletId;

    // 1. Fetch Database-Backed Summary Counts for the outlet
    const counts = await getKitchenSummaryCounts(outletId);

    // 2. Fetch Orders Based on Requested View
    const kitchenOrders = await getKitchenOrders(outletId, view);

    // 3. Fetch Outlet Name / Store Settings
    const settings = await getKitchenSettings(outletId);
    const outletName = settings?.storeName
      ? `${settings.storeName} — Central Diner`
      : "404.cafe — Central Diner";

    return NextResponse.json({
      success: true,
      orders: kitchenOrders,
      counts,
      outlet: {
        id: outletId,
        name: outletName,
      },
      staff: {
        userId: staff.userId,
        fullName: staff.fullName,
        role: staff.role,
      },
      serverTime: new Date().toISOString(),
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    console.error("Unhandled error in GET /api/kitchen/orders:", err);
    return NextResponse.json({ error: message, code: "SERVER_ERROR" }, { status: 500 });
  }
}
