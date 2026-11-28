// ============================================================================
// 404.cafe — Customisation Groups API Route (Stage 9)
// Path: app/api/admin/menu/customisations/groups/route.ts
// ============================================================================

import { NextRequest, NextResponse } from "next/server";
import { verifyMenuStaff } from "@/lib/menu/auth";
import { createCustomisationGroupDb } from "@/lib/menu/db-service";
import type { CreateCustomisationGroupInput } from "@/types/menu";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const staff = await verifyMenuStaff(request);
    if (!staff) {
      return NextResponse.json(
        { error: "Unauthorized: only cafe management can create customisation groups.", code: "FORBIDDEN" },
        { status: 403 }
      );
    }

    let body: any;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON request body.", code: "INVALID_BODY" }, { status: 400 });
    }

    const { productId, name, description, minSelection, maxSelection, isRequired, displayOrder } = body;

    if (!name || typeof name !== "string" || !name.trim()) {
      return NextResponse.json({ error: "Group name is required.", code: "VALIDATION_ERROR" }, { status: 400 });
    }

    const min = minSelection !== undefined ? Number(minSelection) : 0;
    const max = maxSelection !== undefined ? Number(maxSelection) : 10;

    if (isNaN(min) || min < 0) {
      return NextResponse.json({ error: "Minimum selection cannot be negative.", code: "VALIDATION_ERROR" }, { status: 400 });
    }
    if (isNaN(max) || max < 1) {
      return NextResponse.json({ error: "Maximum selection must be at least 1.", code: "VALIDATION_ERROR" }, { status: 400 });
    }
    if (min > max) {
      return NextResponse.json(
        { error: "Minimum selection cannot exceed maximum selection.", code: "VALIDATION_ERROR" },
        { status: 400 }
      );
    }

    const payload: CreateCustomisationGroupInput = {
      productId: productId ? String(productId).trim() : undefined,
      name: name.trim(),
      description: description ? String(description).trim() : undefined,
      minSelection: min,
      maxSelection: max,
      isRequired: Boolean(isRequired),
      displayOrder: displayOrder !== undefined ? Number(displayOrder) : 0,
    };

    const group = await createCustomisationGroupDb(staff.outletId, payload, staff.userId);

    return NextResponse.json(
      {
        success: true,
        message: `Customisation group "${group.name}" created successfully.`,
        group,
      },
      { status: 201 }
    );
  } catch (err: any) {
    console.error("Error in POST /api/admin/menu/customisations/groups:", err);
    return NextResponse.json({ error: err.message, code: "SERVER_ERROR" }, { status: 500 });
  }
}
