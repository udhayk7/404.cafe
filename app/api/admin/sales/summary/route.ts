// ============================================================================
// 404.cafe — Admin Sales Summary API Route Handler (Stage 10)
// Path: app/api/admin/sales/summary/route.ts
// Handles GET request for authoritative sales & payment metrics
// ============================================================================

import { NextRequest, NextResponse } from "next/server";
import { verifySalesStaff } from "@/lib/sales/auth";
import { getSalesMetricsDb } from "@/lib/sales/db-service";
import type { SalesPeriod } from "@/types/sales";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const period = (searchParams.get("period") || "today") as SalesPeriod;
    const startDate = searchParams.get("startDate") || undefined;
    const endDate = searchParams.get("endDate") || undefined;

    // Verify staff & enforce daily-only limit for managers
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

    const metrics = await getSalesMetricsDb(staff.outletId, filter, staff.isOwner);

    return NextResponse.json({
      period,
      metrics,
      isOwner: staff.isOwner,
    });
  } catch (err: any) {
    const status = err.status || 500;
    return NextResponse.json(
      { error: err.message || "Failed to retrieve sales summary.", code: err.code || "INTERNAL_ERROR" },
      { status }
    );
  }
}
