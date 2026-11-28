// ============================================================================
// 404.cafe — Admin Order Detail API Route Handler (Stage 10)
// Path: app/api/admin/orders/[id]/route.ts
// Retrieves full order details including line items and customisation snapshots
// ============================================================================

import { NextRequest, NextResponse } from "next/server";
import { verifySalesStaff } from "@/lib/sales/auth";
import { getOrderByIdDb } from "@/lib/orders/db-service";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const staff = await verifySalesStaff(request);
    if (!staff) {
      return NextResponse.json(
        { error: "Authentication required.", code: "UNAUTHORIZED" },
        { status: 401 }
      );
    }

    const { id } = await params;
    const order = await getOrderByIdDb(id);
    if (!order) {
      return NextResponse.json(
        { error: "Order not found.", code: "NOT_FOUND" },
        { status: 404 }
      );
    }

    return NextResponse.json(order);
  } catch (err: any) {
    const status = err.status || 500;
    return NextResponse.json(
      { error: err.message || "Failed to retrieve order details.", code: err.code || "INTERNAL_ERROR" },
      { status }
    );
  }
}
