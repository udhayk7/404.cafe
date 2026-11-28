// ============================================================================
// 404.cafe — Product Detail API Route (Stage 9)
// Path: app/api/admin/menu/products/[id]/route.ts
// ============================================================================

import { NextRequest, NextResponse } from "next/server";
import { verifyMenuStaff } from "@/lib/menu/auth";
import { updateProductDb, deleteProductDb } from "@/lib/menu/db-service";
import type { UpdateProductInput } from "@/types/menu";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const staff = await verifyMenuStaff(request);
    if (!staff) {
      return NextResponse.json(
        { error: "Unauthorized: only cafe management can update products.", code: "FORBIDDEN" },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    if (!id) {
      return NextResponse.json({ error: "Product ID is required.", code: "VALIDATION_ERROR" }, { status: 400 });
    }

    let body: any;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON request body.", code: "INVALID_BODY" }, { status: 400 });
    }

    const {
      categoryId,
      name,
      slug,
      description,
      imageUrl,
      isVeg,
      isActive,
      isSignature,
      preparationTimeMinutes,
      displayOrder,
    } = body;

    const payload: UpdateProductInput = {};

    if (name !== undefined) {
      if (typeof name !== "string" || !name.trim()) {
        return NextResponse.json({ error: "Product name cannot be empty.", code: "VALIDATION_ERROR" }, { status: 400 });
      }
      payload.name = name.trim();
    }

    if (slug !== undefined) {
      if (typeof slug !== "string" || !slug.trim()) {
        return NextResponse.json({ error: "Product slug cannot be empty.", code: "VALIDATION_ERROR" }, { status: 400 });
      }
      payload.slug = slug.trim();
    }

    if (categoryId !== undefined) {
      payload.categoryId = categoryId;
    }

    if (description !== undefined) {
      payload.description = description ? String(description).trim() : null;
    }

    if (imageUrl !== undefined) {
      payload.imageUrl = imageUrl ? String(imageUrl).trim() : null;
    }

    if (isVeg !== undefined) {
      payload.isVeg = Boolean(isVeg);
    }

    if (isActive !== undefined) {
      payload.isActive = Boolean(isActive);
    }

    if (isSignature !== undefined) {
      payload.isSignature = Boolean(isSignature);
    }

    if (preparationTimeMinutes !== undefined) {
      payload.preparationTimeMinutes = Number(preparationTimeMinutes);
    }

    if (displayOrder !== undefined) {
      payload.displayOrder = Number(displayOrder);
    }

    const updated = await updateProductDb(staff.outletId, id, payload, staff.userId, staff.role);

    return NextResponse.json({
      success: true,
      message: `Product "${updated.name}" updated successfully.`,
      product: updated,
    });
  } catch (err: any) {
    console.error("Error in PATCH /api/admin/menu/products/[id]:", err);
    const isConflict = err.message.includes("already exists");
    const isNotFound = err.message.includes("not found");
    return NextResponse.json(
      { error: err.message, code: isConflict ? "DUPLICATE_PRODUCT" : isNotFound ? "NOT_FOUND" : "SERVER_ERROR" },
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
        { error: "Unauthorized: only cafe management can delete products.", code: "FORBIDDEN" },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    if (!id) {
      return NextResponse.json({ error: "Product ID is required.", code: "VALIDATION_ERROR" }, { status: 400 });
    }

    const result = await deleteProductDb(staff.outletId, id);
    return NextResponse.json(result);
  } catch (err: any) {
    console.error("Error in DELETE /api/admin/menu/products/[id]:", err);
    return NextResponse.json({ error: err.message, code: "SERVER_ERROR" }, { status: 500 });
  }
}
