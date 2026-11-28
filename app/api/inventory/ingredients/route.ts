// ============================================================================
// 404.cafe — Create Ingredient Endpoint
// POST /api/inventory/ingredients
// Management only (owner, manager)
// ============================================================================

import { NextRequest, NextResponse } from "next/server";
import { verifyInventoryStaff } from "@/lib/inventory/auth";
import { createIngredientDb } from "@/lib/inventory/db-service";
import type { CreateIngredientInput, IngredientUnit } from "@/types/inventory";
import { SUPPORTED_INGREDIENT_UNITS } from "@/types/inventory";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const staff = await verifyInventoryStaff(request, { requireManagement: true });
    if (!staff) {
      return NextResponse.json(
        {
          error: "Unauthorized: only cafe management (owner or manager) can create ingredients.",
          code: "FORBIDDEN",
        },
        { status: 403 }
      );
    }

    let body: any;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON request body.", code: "INVALID_BODY" }, { status: 400 });
    }

    const { name, sku, unit, costPerUnit, lowStockThreshold, initialStock, isActive } = body;

    // Validation
    if (!name || typeof name !== "string" || !name.trim()) {
      return NextResponse.json({ error: "Ingredient name is required.", code: "VALIDATION_ERROR" }, { status: 400 });
    }

    const validUnits = SUPPORTED_INGREDIENT_UNITS.map((u) => u.value);
    if (!unit || !validUnits.includes(unit as IngredientUnit)) {
      return NextResponse.json(
        {
          error: `Invalid measurement unit. Supported units: ${validUnits.join(", ")}.`,
          code: "INVALID_UNIT",
        },
        { status: 400 }
      );
    }

    if (costPerUnit !== undefined && (typeof costPerUnit !== "number" || costPerUnit < 0)) {
      return NextResponse.json(
        { error: "Cost per unit must be a non-negative number.", code: "VALIDATION_ERROR" },
        { status: 400 }
      );
    }

    if (lowStockThreshold !== undefined && (typeof lowStockThreshold !== "number" || lowStockThreshold < 0)) {
      return NextResponse.json(
        { error: "Low stock threshold must be a non-negative number.", code: "VALIDATION_ERROR" },
        { status: 400 }
      );
    }

    if (initialStock !== undefined && (typeof initialStock !== "number" || initialStock < 0)) {
      return NextResponse.json(
        { error: "Initial stock must be a non-negative number.", code: "VALIDATION_ERROR" },
        { status: 400 }
      );
    }

    const payload: CreateIngredientInput = {
      name: name.trim(),
      sku: sku ? String(sku).trim() : null,
      unit: unit as IngredientUnit,
      costPerUnit: costPerUnit !== undefined ? Number(costPerUnit) : 0,
      lowStockThreshold: lowStockThreshold !== undefined ? Number(lowStockThreshold) : 10,
      initialStock: initialStock !== undefined ? Number(initialStock) : 0,
      isActive: isActive !== false,
    };

    const created = await createIngredientDb(staff.outletId, payload, staff.userId);

    return NextResponse.json({
      success: true,
      message: `Ingredient "${created.name}" created successfully.`,
      ingredient: created,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    console.error("Error in POST /api/inventory/ingredients:", err);
    const status = message.includes("already exists") ? 409 : 500;
    return NextResponse.json({ error: message, code: status === 409 ? "DUPLICATE_INGREDIENT" : "SERVER_ERROR" }, { status });
  }
}
