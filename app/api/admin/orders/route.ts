// ============================================================================
// 404.cafe — Admin Orders Ledger API Route Handler (Stage 10)
// Path: app/api/admin/orders/route.ts
// Handles real database queries for the Orders Ledger
// ============================================================================

import { NextRequest, NextResponse } from "next/server";
import { verifySalesStaff } from "@/lib/sales/auth";
import { getOrdersDb } from "@/lib/orders/db-service";
import { formatISTDateString } from "@/lib/sales/date-utils";

export async function GET(request: NextRequest) {
  try {
    const staff = await verifySalesStaff(request);
    if (!staff) {
      return NextResponse.json(
        { error: "Authentication required.", code: "UNAUTHORIZED" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status") || undefined;
    const search = searchParams.get("search") || undefined;
    const startDate = searchParams.get("startDate") || undefined;
    const endDate = searchParams.get("endDate") || undefined;
    const limit = searchParams.get("limit") ? parseInt(searchParams.get("limit")!, 10) : 100;

    const today = formatISTDateString();
    let effectiveStart = startDate;
    let effectiveEnd = endDate;

    if (!staff.isOwner) {
      // Managers are strictly restricted to daily orders
      if ((startDate && startDate !== today) || (endDate && endDate !== today)) {
        return NextResponse.json(
          {
            error: "Forbidden: Managers are restricted to daily operational orders.",
            code: "FORBIDDEN",
          },
          { status: 403 }
        );
      }
      effectiveStart = today;
      effectiveEnd = today;
    }

    const orders = await getOrdersDb(staff.outletId, {
      status,
      search,
      startDate: effectiveStart,
      endDate: effectiveEnd,
      limit,
    });

    return NextResponse.json({ orders });
  } catch (err: any) {
    const status = err.status || 500;
    return NextResponse.json(
      { error: err.message || "Failed to retrieve orders.", code: err.code || "INTERNAL_ERROR" },
      { status }
    );
  }
}
