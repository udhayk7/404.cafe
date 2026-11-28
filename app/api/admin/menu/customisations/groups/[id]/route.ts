// ============================================================================
// 404.cafe — Customisation Group Detail API Route (Stage 9)
// Path: app/api/admin/menu/customisations/groups/[id]/route.ts
// ============================================================================

import { NextRequest, NextResponse } from "next/server";
import { verifyMenuStaff } from "@/lib/menu/auth";
import { updateCustomisationGroupDb, deleteCustomisationGroupDb } from "@/lib/menu/db-service";
import type { UpdateCustomisationGroupInput } from "@/types/menu";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const staff = await verifyMenuStaff(request);
    if (!staff) {
      return NextResponse.json(
        { error: "Unauthorized: only cafe management can update customisation groups.", code: "FORBIDDEN" },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    if (!id) {
      return NextResponse.json({ error: "Group ID is required.", code: "VALIDATION_ERROR" }, { status: 400 });
    }

    let body: any;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON request body.", code: "INVALID_BODY" }, { status: 400 });
    }

    const { name, description, minSelection, maxSelection, isRequired } = body;
    const payload: UpdateCustomisationGroupInput = {};

    if (name !== undefined) {
      if (typeof name !== "string" || !name.trim()) {
        return NextResponse.json({ error: "Group name cannot be empty.", code: "VALIDATION_ERROR" }, { status: 400 });
      }
      payload.name = name.trim();
    }

    if (description !== undefined) {
      payload.description = description ? String(description).trim() : null;
    }

    if (minSelection !== undefined) {
      const min = Number(minSelection);
      if (isNaN(min) || min < 0) {
        return NextResponse.json({ error: "Minimum selection cannot be negative.", code: "VALIDATION_ERROR" }, { status: 400 });
      }
      payload.minSelection = min;
    }

    if (maxSelection !== undefined) {
      const max = Number(maxSelection);
      if (isNaN(max) || max < 1) {
        return NextResponse.json({ error: "Maximum selection must be at least 1.", code: "VALIDATION_ERROR" }, { status: 400 });
      }
      payload.maxSelection = max;
    }

    if (isRequired !== undefined) {
      payload.isRequired = Boolean(isRequired);
    }

    const updated = await updateCustomisationGroupDb(staff.outletId, id, payload, staff.userId);

    return NextResponse.json({
      success: true,
      message: `Customisation group "${updated.name}" updated successfully.`,
      group: updated,
    });
  } catch (err: any) {
    console.error("Error in PATCH /api/admin/menu/customisations/groups/[id]:", err);
    return NextResponse.json({ error: err.message, code: "SERVER_ERROR" }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const staff = await verifyMenuStaff(request);
    if (!staff) {
      return NextResponse.json(
        { error: "Unauthorized: only cafe management can delete customisation groups.", code: "FORBIDDEN" },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    if (!id) {
      return NextResponse.json({ error: "Group ID is required.", code: "VALIDATION_ERROR" }, { status: 400 });
    }

    const result = await deleteCustomisationGroupDb(staff.outletId, id);
    return NextResponse.json(result);
  } catch (err: any) {
    console.error("Error in DELETE /api/admin/menu/customisations/groups/[id]:", err);
    return NextResponse.json({ error: err.message, code: "SERVER_ERROR" }, { status: 500 });
  }
}
