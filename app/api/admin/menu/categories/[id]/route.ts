// ============================================================================
// 404.cafe — Category Detail API Route (Stage 9)
// Path: app/api/admin/menu/categories/[id]/route.ts
// ============================================================================

import { NextRequest, NextResponse } from "next/server";
import { verifyMenuStaff } from "@/lib/menu/auth";
import { updateCategoryDb, deleteCategoryDb } from "@/lib/menu/db-service";
import type { UpdateCategoryInput } from "@/types/menu";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const staff = await verifyMenuStaff(request);
    if (!staff) {
      return NextResponse.json(
        { error: "Unauthorized: only cafe management can update categories.", code: "FORBIDDEN" },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    if (!id) {
      return NextResponse.json({ error: "Category ID is required.", code: "VALIDATION_ERROR" }, { status: 400 });
    }

    let body: any;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON request body.", code: "INVALID_BODY" }, { status: 400 });
    }

    const { name, slug, description, imageUrl, displayOrder, isActive } = body;
    const payload: UpdateCategoryInput = {};

    if (name !== undefined) {
      if (typeof name !== "string" || !name.trim()) {
        return NextResponse.json({ error: "Category name cannot be empty.", code: "VALIDATION_ERROR" }, { status: 400 });
      }
      payload.name = name.trim();
    }

    if (slug !== undefined) {
      if (typeof slug !== "string" || !slug.trim()) {
        return NextResponse.json({ error: "Category slug cannot be empty.", code: "VALIDATION_ERROR" }, { status: 400 });
      }
      payload.slug = slug.trim();
    }

    if (description !== undefined) {
      payload.description = description ? String(description).trim() : null;
    }

    if (imageUrl !== undefined) {
      payload.imageUrl = imageUrl ? String(imageUrl).trim() : null;
    }

    if (displayOrder !== undefined) {
      payload.displayOrder = Number(displayOrder);
    }

    if (isActive !== undefined) {
      payload.isActive = Boolean(isActive);
    }

    const updated = await updateCategoryDb(staff.outletId, id, payload, staff.userId);
    return NextResponse.json({
      success: true,
      message: `Category "${updated.name}" updated successfully.`,
      category: updated,
    });
  } catch (err: any) {
    console.error("Error in PATCH /api/admin/menu/categories/[id]:", err);
    const isConflict = err.message.includes("already exists");
    const isNotFound = err.message.includes("not found");
    return NextResponse.json(
      { error: err.message, code: isConflict ? "DUPLICATE_CATEGORY" : isNotFound ? "NOT_FOUND" : "SERVER_ERROR" },
      { status: isConflict ? 409 : isNotFound ? 404 : 500 }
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
        { error: "Unauthorized: only cafe management can delete categories.", code: "FORBIDDEN" },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    if (!id) {
      return NextResponse.json({ error: "Category ID is required.", code: "VALIDATION_ERROR" }, { status: 400 });
    }

    const result = await deleteCategoryDb(staff.outletId, id);
    return NextResponse.json(result);
  } catch (err: any) {
    console.error("Error in DELETE /api/admin/menu/categories/[id]:", err);
    const isConflict = err.message.includes("Cannot delete category");
    return NextResponse.json(
      { error: err.message, code: isConflict ? "DEPENDENT_PRODUCTS_EXIST" : "SERVER_ERROR" },
      { status: isConflict ? 409 : 500 }
    );
  }
}
