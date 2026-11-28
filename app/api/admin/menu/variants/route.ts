// ============================================================================
// 404.cafe — Product Variants API Route (Stage 9)
// Path: app/api/admin/menu/variants/route.ts
// ============================================================================

import { NextRequest, NextResponse } from "next/server";
import { verifyMenuStaff } from "@/lib/menu/auth";
import { createVariantDb } from "@/lib/menu/db-service";
import type { CreateVariantInput } from "@/types/menu";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const staff = await verifyMenuStaff(request);
    if (!staff) {
      return NextResponse.json(
        { error: "Unauthorized: only cafe management can create variants.", code: "FORBIDDEN" },
        { status: 403 }
      );
    }

    let body: any;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON request body.", code: "INVALID_BODY" }, { status: 400 });
    }

    const { productId, name, sku, price, isDefault, isActive, displayOrder } = body;

    if (!productId || typeof productId !== "string") {
      return NextResponse.json({ error: "Product ID is required.", code: "VALIDATION_ERROR" }, { status: 400 });
    }

    if (!name || typeof name !== "string" || !name.trim()) {
      return NextResponse.json({ error: "Variant name is required.", code: "VALIDATION_ERROR" }, { status: 400 });
    }

    const numPrice = Number(price);
    if (isNaN(numPrice) || numPrice < 0) {
      return NextResponse.json({ error: "Variant price must be a non-negative number.", code: "VALIDATION_ERROR" }, { status: 400 });
    }

    if (numPrice > 0 && staff.role !== "owner") {
      return NextResponse.json(
        { error: "Unauthorized: only the cafe owner can set or modify product prices.", code: "FORBIDDEN" },
        { status: 403 }
      );
    }

    const payload: CreateVariantInput = {
      productId,
      name: name.trim(),
      sku: sku ? String(sku).trim() : null,
      price: numPrice,
      isDefault: Boolean(isDefault),
      isActive: isActive !== false,
      displayOrder: displayOrder !== undefined ? Number(displayOrder) : 0,
    };

    const variant = await createVariantDb(staff.outletId, payload, staff.userId, staff.role);

    return NextResponse.json(
      {
        success: true,
        message: `Variant "${variant.name}" created successfully.`,
        variant,
      },
      { status: 201 }
    );
  } catch (err: any) {
    console.error("Error in POST /api/admin/menu/variants:", err);
    const isConflict = err.message.includes("already exists");
    const isForbidden = err.message.includes("Unauthorized");
    return NextResponse.json(
      { error: err.message, code: isConflict ? "DUPLICATE_VARIANT" : isForbidden ? "FORBIDDEN" : "SERVER_ERROR" },
      { status: isConflict ? 409 : isForbidden ? 403 : 500 }
    );
  }
}
