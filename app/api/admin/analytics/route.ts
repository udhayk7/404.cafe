// ============================================================================
// 404.cafe — Admin Business Analytics API Route Handler (Stage 10)
// Path: app/api/admin/analytics/route.ts
// Compiles full analytics dashboard data with owner-only profit calculation
// ============================================================================

import { NextRequest, NextResponse } from "next/server";
import { verifySalesStaff } from "@/lib/sales/auth";
import { getAnalyticsDashboardDb } from "@/lib/analytics/db-service";
import type { SalesPeriod } from "@/types/sales";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const period = (searchParams.get("period") || "today") as SalesPeriod;
    const startDate = searchParams.get("startDate") || undefined;
    const endDate = searchParams.get("endDate") || undefined;

    // Verify staff; managers are restricted to daily-only view
    const staff = await verifySalesStaff(request, { period });
    if (!staff) {
      return NextResponse.json(
        { error: "Authentication required.", code: "UNAUTHORIZED" },
        { status: 401 }
      );
    }

    const filter = {
      period,
      startDate,
      endDate,
    };

    const data = await getAnalyticsDashboardDb(staff.outletId, filter, staff.isOwner);
    return NextResponse.json(data);
  } catch (err: any) {
    const status = err.status || 500;
    return NextResponse.json(
      { error: err.message || "Failed to retrieve analytics data.", code: err.code || "INTERNAL_ERROR" },
      { status }
    );
  }
}
