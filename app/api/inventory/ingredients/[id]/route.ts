// ============================================================================
// 404.cafe — Update Ingredient Endpoint
// PATCH /api/inventory/ingredients/[id]
// Management only (owner, manager)
// ============================================================================

import { NextRequest, NextResponse } from "next/server";
import { verifyInventoryStaff } from "@/lib/inventory/auth";
import { updateIngredientDb } from "@/lib/inventory/db-service";
import type { UpdateIngredientInput, IngredientUnit } from "@/types/inventory";
import { SUPPORTED_INGREDIENT_UNITS } from "@/types/inventory";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const staff = await verifyInventoryStaff(request, { requireManagement: true });
    if (!staff) {
      return NextResponse.json(
        {
          error: "Unauthorized: only cafe management (owner or manager) can edit ingredients.",
          code: "FORBIDDEN",
        },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    if (!id) {
      return NextResponse.json({ error: "Ingredient ID is required.", code: "INVALID_REQUEST" }, { status: 400 });
    }

    let body: any;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON request body.", code: "INVALID_BODY" }, { status: 400 });
    }

    const { name, sku, unit, costPerUnit, lowStockThreshold, isActive } = body;
    const payload: UpdateIngredientInput = {};

    if (name !== undefined) {
      if (typeof name !== "string" || !name.trim()) {
        return NextResponse.json({ error: "Name cannot be empty.", code: "VALIDATION_ERROR" }, { status: 400 });
      }
      payload.name = name.trim();
    }

    if (sku !== undefined) {
      payload.sku = sku ? String(sku).trim() : null;
    }

    if (unit !== undefined) {
      const validUnits = SUPPORTED_INGREDIENT_UNITS.map((u) => u.value);
      if (!validUnits.includes(unit as IngredientUnit)) {
        return NextResponse.json(
          {
            error: `Invalid measurement unit. Supported units: ${validUnits.join(", ")}.`,
            code: "INVALID_UNIT",
          },
          { status: 400 }
        );
      }
      payload.unit = unit as IngredientUnit;
    }

    if (costPerUnit !== undefined) {
      if (typeof costPerUnit !== "number" || costPerUnit < 0) {
        return NextResponse.json(
          { error: "Cost per unit must be a non-negative number.", code: "VALIDATION_ERROR" },
          { status: 400 }
        );
      }
      payload.costPerUnit = Number(costPerUnit);
    }

    if (lowStockThreshold !== undefined) {
      if (typeof lowStockThreshold !== "number" || lowStockThreshold < 0) {
        return NextResponse.json(
          { error: "Low stock threshold must be a non-negative number.", code: "VALIDATION_ERROR" },
          { status: 400 }
        );
      }
      payload.lowStockThreshold = Number(lowStockThreshold);
    }

    if (isActive !== undefined) {
      if (typeof isActive !== "boolean") {
        return NextResponse.json(
          { error: "isActive must be a boolean.", code: "VALIDATION_ERROR" },
          { status: 400 }
        );
      }
      payload.isActive = isActive;
    }

    const updated = await updateIngredientDb(staff.outletId, id, payload);

    return NextResponse.json({
      success: true,
      message: `Ingredient "${updated.name}" updated successfully.`,
      ingredient: updated,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    console.error("Error in PATCH /api/inventory/ingredients/[id]:", err);
    const status = message.includes("already exists")
      ? 409
      : message.includes("immutable") || message.includes("measurement unit")
      ? 400
      : 500;
    const code =
      status === 409
        ? "DUPLICATE_INGREDIENT"
        : status === 400
        ? "INVALID_UNIT_MUTATION"
        : "SERVER_ERROR";
    return NextResponse.json({ error: message, code }, { status });
  }
}
