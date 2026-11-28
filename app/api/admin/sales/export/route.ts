// ============================================================================
// 404.cafe — Admin Financial & Order CSV Export API Route Handler (Stage 10)
// Path: app/api/admin/sales/export/route.ts
// Strictly Owner-only CSV data export
// ============================================================================

import { NextRequest, NextResponse } from "next/server";
import { verifySalesStaff } from "@/lib/sales/auth";
import { generateSalesCsv } from "@/lib/sales/db-service";
import type { SalesPeriod } from "@/types/sales";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const type = (searchParams.get("type") || "orders") as
      | "orders"
      | "financial_summary"
      | "expenses"
      | "inventory_movements";
    const period = (searchParams.get("period") || "30days") as SalesPeriod;
    const startDate = searchParams.get("startDate") || undefined;
    const endDate = searchParams.get("endDate") || undefined;

    // Financial export is strictly Owner-Only
    const staff = await verifySalesStaff(request, { requireExport: true });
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

    const { filename, csv } = await generateSalesCsv(staff.outletId, filter, type);

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err: any) {
    const status = err.status || 500;
    return NextResponse.json(
      { error: err.message || "Failed to generate CSV export.", code: err.code || "INTERNAL_ERROR" },
      { status }
    );
  }
}
