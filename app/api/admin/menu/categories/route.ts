// ============================================================================
// 404.cafe — Categories API Route (Stage 9)
// Path: app/api/admin/menu/categories/route.ts
// ============================================================================

import { NextRequest, NextResponse } from "next/server";
import { verifyMenuStaff } from "@/lib/menu/auth";
import { getCategoriesDb, createCategoryDb } from "@/lib/menu/db-service";
import type { CreateCategoryInput } from "@/types/menu";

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
    const includeInactive = searchParams.get("includeInactive") !== "false";

    const categories = await getCategoriesDb(staff.outletId, { includeInactive });
    return NextResponse.json({ success: true, categories });
  } catch (err: any) {
    console.error("Error in GET /api/admin/menu/categories:", err);
    return NextResponse.json({ error: err.message, code: "SERVER_ERROR" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const staff = await verifyMenuStaff(request);
    if (!staff) {
      return NextResponse.json(
        { error: "Unauthorized: only cafe management can create categories.", code: "FORBIDDEN" },
        { status: 403 }
      );
    }

    let body: any;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON request body.", code: "INVALID_BODY" }, { status: 400 });
    }

    const { name, slug, description, imageUrl, displayOrder, isActive } = body;
    if (!name || typeof name !== "string" || !name.trim()) {
      return NextResponse.json({ error: "Category name is required.", code: "VALIDATION_ERROR" }, { status: 400 });
    }

    const payload: CreateCategoryInput = {
      name: name.trim(),
      slug: slug ? String(slug).trim() : undefined,
      description: description ? String(description).trim() : undefined,
      imageUrl: imageUrl ? String(imageUrl).trim() : undefined,
      displayOrder: displayOrder !== undefined ? Number(displayOrder) : 0,
      isActive: isActive !== false,
    };

    const category = await createCategoryDb(staff.outletId, payload, staff.userId);
    return NextResponse.json(
      {
        success: true,
        message: `Category "${category.name}" created successfully.`,
        category,
      },
      { status: 201 }
    );
  } catch (err: any) {
    console.error("Error in POST /api/admin/menu/categories:", err);
    const isConflict = err.message.includes("already exists");
    return NextResponse.json(
      { error: err.message, code: isConflict ? "DUPLICATE_CATEGORY" : "SERVER_ERROR" },
      { status: isConflict ? 409 : 500 }
    );
  }
}
