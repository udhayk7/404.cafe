// ============================================================================
// 404.cafe — Products API Route (Stage 9)
// Path: app/api/admin/menu/products/route.ts
// ============================================================================

import { NextRequest, NextResponse } from "next/server";
import { verifyMenuStaff } from "@/lib/menu/auth";
import { getProductsDb, createProductDb } from "@/lib/menu/db-service";
import type { CreateProductInput } from "@/types/menu";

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
    const categoryId = searchParams.get("categoryId") || undefined;
    const search = searchParams.get("search") || undefined;
    const status = (searchParams.get("status") as "all" | "active" | "inactive") || "all";

    const products = await getProductsDb(staff.outletId, {
      categoryId,
      search,
      status,
    });

    return NextResponse.json({ success: true, products });
  } catch (err: any) {
    if (err?.status) {
      return NextResponse.json({ error: err.message, code: err.code || "FORBIDDEN" }, { status: err.status });
    }
    console.error("Error in GET /api/admin/menu/products:", err);
    return NextResponse.json({ error: err.message, code: "SERVER_ERROR" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const staff = await verifyMenuStaff(request);
    if (!staff) {
      return NextResponse.json(
        { error: "Unauthorized: only cafe management can create products.", code: "FORBIDDEN" },
        { status: 403 }
      );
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
      variantName,
      price,
      sku,
    } = body;

    if (!name || typeof name !== "string" || !name.trim()) {
      return NextResponse.json({ error: "Product name is required.", code: "VALIDATION_ERROR" }, { status: 400 });
    }

    if (!categoryId || typeof categoryId !== "string") {
      return NextResponse.json({ error: "Category selection is required.", code: "VALIDATION_ERROR" }, { status: 400 });
    }

    // Role check: Only owner can set non-zero price
    const initialPrice = price !== undefined ? Number(price) : 0;
    if (initialPrice < 0 || isNaN(initialPrice)) {
      return NextResponse.json({ error: "Product price must be a non-negative number.", code: "VALIDATION_ERROR" }, { status: 400 });
    }

    if (initialPrice > 0 && staff.role !== "owner") {
      return NextResponse.json(
        { error: "Unauthorized: only the cafe owner can set or modify product prices.", code: "FORBIDDEN" },
        { status: 403 }
      );
    }

    const payload: CreateProductInput = {
      categoryId,
      name: name.trim(),
      slug: slug ? String(slug).trim() : undefined,
      description: description ? String(description).trim() : undefined,
      imageUrl: imageUrl ? String(imageUrl).trim() : undefined,
      isVeg: Boolean(isVeg),
      isActive: isActive !== false,
      isSignature: Boolean(isSignature),
      preparationTimeMinutes: preparationTimeMinutes ? Number(preparationTimeMinutes) : 15,
      displayOrder: displayOrder !== undefined ? Number(displayOrder) : 0,
      variantName: variantName ? String(variantName).trim() : "Regular",
      price: initialPrice,
      sku: sku ? String(sku).trim() : undefined,
    };

    const product = await createProductDb(staff.outletId, payload, staff.userId, staff.role);

    return NextResponse.json(
      {
        success: true,
        message: `Product "${product.name}" created successfully.`,
        product,
      },
      { status: 201 }
    );
  } catch (err: any) {
    console.error("Error in POST /api/admin/menu/products:", err);
    const isConflict = err.message.includes("already exists");
    const isForbidden = err.message.includes("Unauthorized");
    return NextResponse.json(
      { error: err.message, code: isConflict ? "DUPLICATE_PRODUCT" : isForbidden ? "FORBIDDEN" : "SERVER_ERROR" },
      { status: isConflict ? 409 : isForbidden ? 403 : 500 }
    );
  }
}
