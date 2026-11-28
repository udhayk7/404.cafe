// ============================================================================
// 404.cafe — Customisation Option Detail API Route (Stage 9)
// Path: app/api/admin/menu/customisations/options/[id]/route.ts
// ============================================================================

import { NextRequest, NextResponse } from "next/server";
import { verifyMenuStaff } from "@/lib/menu/auth";
import { updateCustomisationOptionDb, deleteCustomisationOptionDb } from "@/lib/menu/db-service";
import type { UpdateCustomisationOptionInput } from "@/types/menu";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const staff = await verifyMenuStaff(request);
    if (!staff) {
      return NextResponse.json(
        { error: "Unauthorized: only cafe management can update customisation options.", code: "FORBIDDEN" },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    if (!id) {
      return NextResponse.json({ error: "Option ID is required.", code: "VALIDATION_ERROR" }, { status: 400 });
    }

    let body: any;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON request body.", code: "INVALID_BODY" }, { status: 400 });
    }

    const { name, priceDelta, isDefault, isAvailable, displayOrder } = body;
    const payload: UpdateCustomisationOptionInput = {};

    if (name !== undefined) {
      if (typeof name !== "string" || !name.trim()) {
        return NextResponse.json({ error: "Option name cannot be empty.", code: "VALIDATION_ERROR" }, { status: 400 });
      }
      payload.name = name.trim();
    }

    if (priceDelta !== undefined) {
      const delta = Number(priceDelta);
      if (isNaN(delta) || delta < 0) {
        return NextResponse.json(
          { error: "Price delta must be a non-negative number.", code: "VALIDATION_ERROR" },
          { status: 400 }
        );
      }
      if (staff.role !== "owner") {
        return NextResponse.json(
          { error: "Unauthorized: only the cafe owner can modify customisation option prices.", code: "FORBIDDEN" },
          { status: 403 }
        );
      }
      payload.priceDelta = delta;
    }

    if (isDefault !== undefined) {
      payload.isDefault = Boolean(isDefault);
    }

    if (isAvailable !== undefined) {
      payload.isAvailable = Boolean(isAvailable);
    }

    if (displayOrder !== undefined) {
      payload.displayOrder = Number(displayOrder);
    }

    const updated = await updateCustomisationOptionDb(id, payload, staff.userId, staff.role);

    return NextResponse.json({
      success: true,
      message: `Option "${updated.name}" updated successfully.`,
      option: updated,
    });
  } catch (err: any) {
    console.error("Error in PATCH /api/admin/menu/customisations/options/[id]:", err);
    const isForbidden = err.message.includes("Unauthorized");
    return NextResponse.json(
      { error: err.message, code: isForbidden ? "FORBIDDEN" : "SERVER_ERROR" },
      { status: isForbidden ? 403 : 500 }
    );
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
        { error: "Unauthorized: only cafe management can delete customisation options.", code: "FORBIDDEN" },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    if (!id) {
      return NextResponse.json({ error: "Option ID is required.", code: "VALIDATION_ERROR" }, { status: 400 });
    }

    const result = await deleteCustomisationOptionDb(id);
    return NextResponse.json(result);
  } catch (err: any) {
    console.error("Error in DELETE /api/admin/menu/customisations/options/[id]:", err);
    return NextResponse.json({ error: err.message, code: "SERVER_ERROR" }, { status: 500 });
  }
}
