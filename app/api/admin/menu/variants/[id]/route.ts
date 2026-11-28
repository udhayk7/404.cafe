// ============================================================================
// 404.cafe — Variant Detail API Route (Stage 9)
// Path: app/api/admin/menu/variants/[id]/route.ts
// ============================================================================

import { NextRequest, NextResponse } from "next/server";
import { verifyMenuStaff } from "@/lib/menu/auth";
import { updateVariantDb, deleteVariantDb } from "@/lib/menu/db-service";
import type { UpdateVariantInput } from "@/types/menu";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const staff = await verifyMenuStaff(request);
    if (!staff) {
      return NextResponse.json(
        { error: "Unauthorized: only cafe management can update variants.", code: "FORBIDDEN" },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    if (!id) {
      return NextResponse.json({ error: "Variant ID is required.", code: "VALIDATION_ERROR" }, { status: 400 });
    }

    let body: any;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON request body.", code: "INVALID_BODY" }, { status: 400 });
    }

    const { name, sku, price, isDefault, isActive, displayOrder } = body;
    const payload: UpdateVariantInput = {};

    if (name !== undefined) {
      if (typeof name !== "string" || !name.trim()) {
        return NextResponse.json({ error: "Variant name cannot be empty.", code: "VALIDATION_ERROR" }, { status: 400 });
      }
      payload.name = name.trim();
    }

    if (sku !== undefined) {
      payload.sku = sku ? String(sku).trim() : null;
    }

    if (price !== undefined) {
      const numPrice = Number(price);
      if (isNaN(numPrice) || numPrice < 0) {
        return NextResponse.json({ error: "Variant price must be a non-negative number.", code: "VALIDATION_ERROR" }, { status: 400 });
      }
      if (staff.role !== "owner") {
        return NextResponse.json(
          { error: "Unauthorized: only the cafe owner can modify product prices.", code: "FORBIDDEN" },
          { status: 403 }
        );
      }
      payload.price = numPrice;
    }

    if (isDefault !== undefined) {
      payload.isDefault = Boolean(isDefault);
    }

    if (isActive !== undefined) {
      payload.isActive = Boolean(isActive);
    }

    if (displayOrder !== undefined) {
      payload.displayOrder = Number(displayOrder);
    }

    const updated = await updateVariantDb(staff.outletId, id, payload, staff.userId, staff.role);

    return NextResponse.json({
      success: true,
      message: `Variant "${updated.name}" updated successfully.`,
      variant: updated,
    });
  } catch (err: any) {
    console.error("Error in PATCH /api/admin/menu/variants/[id]:", err);
    const isConflict = err.message.includes("already exists");
    const isForbidden = err.message.includes("Unauthorized");
    return NextResponse.json(
      { error: err.message, code: isConflict ? "DUPLICATE_VARIANT" : isForbidden ? "FORBIDDEN" : "SERVER_ERROR" },
      { status: isConflict ? 409 : isForbidden ? 403 : 500 }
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
        { error: "Unauthorized: only cafe management can delete variants.", code: "FORBIDDEN" },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    if (!id) {
      return NextResponse.json({ error: "Variant ID is required.", code: "VALIDATION_ERROR" }, { status: 400 });
    }

    const result = await deleteVariantDb(staff.outletId, id);
    return NextResponse.json(result);
  } catch (err: any) {
    console.error("Error in DELETE /api/admin/menu/variants/[id]:", err);
    return NextResponse.json({ error: err.message, code: "SERVER_ERROR" }, { status: 500 });
  }
}
