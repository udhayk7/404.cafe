// ============================================================================
// 404.cafe — Customisation Options API Route (Stage 9)
// Path: app/api/admin/menu/customisations/options/route.ts
// ============================================================================

import { NextRequest, NextResponse } from "next/server";
import { verifyMenuStaff } from "@/lib/menu/auth";
import { createCustomisationOptionDb } from "@/lib/menu/db-service";
import type { CreateCustomisationOptionInput } from "@/types/menu";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const staff = await verifyMenuStaff(request);
    if (!staff) {
      return NextResponse.json(
        { error: "Unauthorized: only cafe management can create customisation options.", code: "FORBIDDEN" },
        { status: 403 }
      );
    }

    let body: any;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON request body.", code: "INVALID_BODY" }, { status: 400 });
    }

    const { groupId, name, priceDelta, isDefault, isAvailable, displayOrder } = body;

    if (!groupId || typeof groupId !== "string") {
      return NextResponse.json({ error: "Customisation group ID is required.", code: "VALIDATION_ERROR" }, { status: 400 });
    }

    if (!name || typeof name !== "string" || !name.trim()) {
      return NextResponse.json({ error: "Option name is required.", code: "VALIDATION_ERROR" }, { status: 400 });
    }

    const delta = priceDelta !== undefined ? Number(priceDelta) : 0;
    if (isNaN(delta) || delta < 0) {
      return NextResponse.json(
        { error: "Additional price (price delta) must be a non-negative number.", code: "VALIDATION_ERROR" },
        { status: 400 }
      );
    }

    if (delta > 0 && staff.role !== "owner") {
      return NextResponse.json(
        { error: "Unauthorized: only the cafe owner can set or modify customisation option prices.", code: "FORBIDDEN" },
        { status: 403 }
      );
    }

    const payload: CreateCustomisationOptionInput = {
      groupId,
      name: name.trim(),
      priceDelta: delta,
      isDefault: Boolean(isDefault),
      isAvailable: isAvailable !== false,
      displayOrder: displayOrder !== undefined ? Number(displayOrder) : 0,
    };

    const option = await createCustomisationOptionDb(groupId, payload, staff.userId, staff.role);

    return NextResponse.json(
      {
        success: true,
        message: `Option "${option.name}" created successfully.`,
        option,
      },
      { status: 201 }
    );
  } catch (err: any) {
    console.error("Error in POST /api/admin/menu/customisations/options:", err);
    const isForbidden = err.message.includes("Unauthorized");
    return NextResponse.json(
      { error: err.message, code: isForbidden ? "FORBIDDEN" : "SERVER_ERROR" },
      { status: isForbidden ? 403 : 500 }
    );
  }
}
