// ============================================================================
// 404.cafe — Customisations API Route (Stage 9)
// Path: app/api/admin/menu/customisations/route.ts
// ============================================================================

import { NextRequest, NextResponse } from "next/server";
import { verifyMenuStaff } from "@/lib/menu/auth";
import { getCustomisationGroupsDb } from "@/lib/menu/db-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const staff = await verifyMenuStaff(request);
    if (!staff) {
      return NextResponse.json(
        { error: "Unauthorized: staff authentication required.", code: "UNAUTHORIZED" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const productId = searchParams.get("productId") || undefined;

    const groups = await getCustomisationGroupsDb(staff.outletId, productId);
    return NextResponse.json({ success: true, groups });
  } catch (err: any) {
    console.error("Error in GET /api/admin/menu/customisations:", err);
    return NextResponse.json({ error: err.message, code: "SERVER_ERROR" }, { status: 500 });
  }
}
