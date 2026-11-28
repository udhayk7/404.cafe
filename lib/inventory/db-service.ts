// ============================================================================
// 404.cafe — Inventory Database & Business Logic Service (Stage 8)
// Path: lib/inventory/db-service.ts
// Handles database operations with cloud-compatible Supabase Admin Client & RPCs
// ============================================================================

import { createAdminClient } from "@/lib/supabase/admin";
import type {
  IngredientWithStock,
  InventorySummaryMetrics,
  InventoryMovementRecord,
  CreateIngredientInput,
  UpdateIngredientInput,
  StockReceiptInput,
  StockAdjustmentInput,
  StockWastageInput,
  StockStatus,
} from "@/types/inventory";

function getTodayOperatingDate(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
}

/**
 * Ensures today's daily_inventory records exist for all active ingredients in the outlet.
 */
export async function ensureDailyInventoryRowsDb(outletId: string): Promise<void> {
  const adminClient = createAdminClient();
  const today = getTodayOperatingDate();

  const { data: activeIngredients, error } = await adminClient
    .from("ingredients")
    .select("id")
    .eq("outlet_id", outletId)
    .eq("is_active", true);

  if (error || !activeIngredients) {
    return;
  }

  // Ensure daily inventory rows in parallel batches
  await Promise.all(
    activeIngredients.map((ing: any) =>
      adminClient.rpc("fn_ensure_daily_inventory", {
        p_outlet_id: outletId,
        p_ingredient_id: ing.id,
        p_date: today,
      })
    )
  );
}

/**
 * Retrieves ingredients with accurate on-hand, reserved, and available stock balances.
 */
export async function getInventoryStatusDb(
  outletId: string,
  options?: {
    search?: string;
    statusFilter?: string;
    sortField?: string;
    sortOrder?: "asc" | "desc";
  }
): Promise<IngredientWithStock[]> {
  await ensureDailyInventoryRowsDb(outletId);

  const adminClient = createAdminClient();
  const today = getTodayOperatingDate();

  const { data: ingredients, error } = await adminClient
    .from("ingredients")
    .select(`
      id,
      outlet_id,
      name,
      sku,
      unit,
      cost_per_unit,
      low_stock_threshold,
      is_active,
      created_at,
      updated_at,
      daily_inventory (
        opening_stock,
        received_stock,
        adjusted_stock,
        consumed_stock,
        wasted_stock,
        reserved_stock,
        operating_date,
        updated_at
      )
    `)
    .eq("outlet_id", outletId)
    .order("name", { ascending: true });

  if (error || !ingredients) {
    throw new Error(`Failed to load inventory: ${error?.message || "Unknown error"}`);
  }

  let items: IngredientWithStock[] = ingredients.map((ing: any) => {
    // Find today's daily_inventory record
    const dailyRecords = Array.isArray(ing.daily_inventory) ? ing.daily_inventory : [];
    const di = dailyRecords.find((d: any) => d.operating_date === today) || null;

    const openingStock = di ? Number(di.opening_stock || 0) : 0;
    const receivedStock = di ? Number(di.received_stock || 0) : 0;
    const adjustedStock = di ? Number(di.adjusted_stock || 0) : 0;
    const consumedStock = di ? Number(di.consumed_stock || 0) : 0;
    const wastedStock = di ? Number(di.wasted_stock || 0) : 0;
    const reservedStock = di ? Number(di.reserved_stock || 0) : 0;

    const calculatedOnHand = openingStock + receivedStock + adjustedStock - consumedStock - wastedStock;
    const onHandStock = Math.max(0, Math.round(calculatedOnHand * 100) / 100);
    const calculatedAvailable = onHandStock - reservedStock;
    const availableStock = Math.max(0, Math.round(calculatedAvailable * 100) / 100);

    let status: StockStatus;
    if (!ing.is_active) {
      status = "inactive";
    } else if (availableStock <= 0) {
      status = "out_of_stock";
    } else if (availableStock <= Number(ing.low_stock_threshold || 10)) {
      status = "low_stock";
    } else {
      status = "in_stock";
    }

    return {
      id: ing.id,
      outletId: ing.outlet_id,
      name: ing.name,
      sku: ing.sku,
      unit: ing.unit,
      costPerUnit: Number(ing.cost_per_unit || 0),
      lowStockThreshold: Number(ing.low_stock_threshold ?? 10),
      isActive: Boolean(ing.is_active),
      createdAt: ing.created_at,
      updatedAt: ing.updated_at,
      openingStock,
      receivedStock,
      adjustedStock,
      consumedStock,
      wastedStock,
      onHandStock,
      reservedStock,
      availableStock,
      status,
      lastUpdatedAt: di?.updated_at || ing.updated_at,
    };
  });

  // Filter by search
  if (options?.search) {
    const q = options.search.toLowerCase().trim();
    items = items.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        (item.sku && item.sku.toLowerCase().includes(q))
    );
  }

  // Filter by status
  if (options?.statusFilter && options.statusFilter !== "all") {
    items = items.filter((item) => item.status === options.statusFilter);
  }

  // Sorting
  const sortField = options?.sortField || "name";
  const sortOrder = options?.sortOrder === "desc" ? -1 : 1;

  items.sort((a, b) => {
    let valA = (a as any)[sortField];
    let valB = (b as any)[sortField];
    if (typeof valA === "string") valA = valA.toLowerCase();
    if (typeof valB === "string") valB = valB.toLowerCase();
    if (valA < valB) return -1 * sortOrder;
    if (valA > valB) return 1 * sortOrder;
    return 0;
  });

  return items;
}

/**
 * Computes executive KPI summary metrics for the inventory dashboard.
 */
export async function getInventorySummaryDb(outletId: string): Promise<InventorySummaryMetrics> {
  const allItems = await getInventoryStatusDb(outletId);

  let inStockCount = 0;
  let lowStockCount = 0;
  let outOfStockCount = 0;
  let totalActive = 0;
  let totalEstimatedValue = 0;

  for (const item of allItems) {
    if (!item.isActive) continue;
    totalActive++;
    totalEstimatedValue += (item.availableStock || 0) * (item.costPerUnit || 0);
    if (item.status === "in_stock") inStockCount++;
    else if (item.status === "low_stock") lowStockCount++;
    else if (item.status === "out_of_stock") outOfStockCount++;
  }

  // Count movements logged today
  const adminClient = createAdminClient();
  const today = getTodayOperatingDate();
  const startOfDayIso = `${today}T00:00:00.000+05:30`;

  let recentMovementsCount = 0;
  try {
    const { count } = await adminClient
      .from("inventory_movements")
      .select("id", { count: "exact", head: true })
      .eq("outlet_id", outletId)
      .gte("created_at", startOfDayIso);

    recentMovementsCount = count || 0;
  } catch {}

  return {
    totalActiveIngredients: totalActive,
    inStockCount,
    lowStockCount,
    outOfStockCount,
    recentMovementsCount,
    totalEstimatedValue: Math.round(totalEstimatedValue * 100) / 100,
  };
}

/**
 * Creates a new ingredient in the database.
 */
export async function createIngredientDb(
  outletId: string,
  payload: CreateIngredientInput,
  loggedBy?: string
): Promise<IngredientWithStock> {
  const name = payload.name.trim();
  const sku = payload.sku ? payload.sku.trim() : null;
  const unit = payload.unit;
  const costPerUnit = Number(payload.costPerUnit || 0);
  const lowStockThreshold = Number(payload.lowStockThreshold !== undefined ? payload.lowStockThreshold : 10);
  const isActive = payload.isActive !== false;
  const initialStock = Number(payload.initialStock || 0);

  const adminClient = createAdminClient();

  // Check duplicate
  const { data: existing } = await adminClient
    .from("ingredients")
    .select("id")
    .eq("outlet_id", outletId)
    .ilike("name", name)
    .maybeSingle();

  if (existing) {
    throw new Error(`An ingredient with name "${name}" already exists for this outlet.`);
  }

  const { data: inserted, error: insertError } = await adminClient
    .from("ingredients")
    .insert({
      outlet_id: outletId,
      name,
      sku,
      unit,
      cost_per_unit: costPerUnit,
      low_stock_threshold: lowStockThreshold,
      is_active: isActive,
    })
    .select()
    .single();

  if (insertError || !inserted) {
    throw new Error(`Failed to insert ingredient: ${insertError?.message || "Unknown error"}`);
  }

  const today = getTodayOperatingDate();

  // Ensure daily inventory row
  await adminClient.rpc("fn_ensure_daily_inventory", {
    p_outlet_id: outletId,
    p_ingredient_id: inserted.id,
    p_date: today,
  });

  // Record initial stock if provided
  if (initialStock > 0) {
    await adminClient
      .from("daily_inventory")
      .update({
        opening_stock: initialStock,
        updated_at: new Date().toISOString(),
      })
      .eq("outlet_id", outletId)
      .eq("ingredient_id", inserted.id)
      .eq("operating_date", today);

    await adminClient.from("inventory_movements").insert({
      outlet_id: outletId,
      ingredient_id: inserted.id,
      movement_type: "opening",
      quantity: initialStock,
      reason: "Initial opening stock upon ingredient creation",
      logged_by: loggedBy || null,
    });
  }

  const all = await getInventoryStatusDb(outletId);
  const created = all.find((i) => i.id === inserted.id);
  if (!created) {
    throw new Error("Created ingredient could not be re-queried.");
  }
  return created;
}

/**
 * Updates an ingredient's configuration.
 */
export async function updateIngredientDb(
  outletId: string,
  ingredientId: string,
  payload: UpdateIngredientInput
): Promise<IngredientWithStock> {
  const adminClient = createAdminClient();

  const updates: Record<string, any> = {
    updated_at: new Date().toISOString(),
  };

  if (payload.name !== undefined) {
    const name = payload.name.trim();
    if (!name) throw new Error("Ingredient name cannot be empty.");

    const { data: dupCheck } = await adminClient
      .from("ingredients")
      .select("id")
      .eq("outlet_id", outletId)
      .ilike("name", name)
      .neq("id", ingredientId)
      .maybeSingle();

    if (dupCheck) {
      throw new Error(`Another ingredient with name "${name}" already exists.`);
    }
    updates.name = name;
  }

  if (payload.sku !== undefined) {
    updates.sku = payload.sku ? payload.sku.trim() : null;
  }

  if (payload.unit !== undefined) {
    // Check if ingredient already has movements, recipes, or non-zero stock
    const [{ count: moveCount }, { count: recipeCount }, { data: diRows }] = await Promise.all([
      adminClient.from("inventory_movements").select("id", { count: "exact", head: true }).eq("ingredient_id", ingredientId),
      adminClient.from("recipes").select("id", { count: "exact", head: true }).eq("ingredient_id", ingredientId),
      adminClient
        .from("daily_inventory")
        .select("opening_stock, received_stock, reserved_stock, consumed_stock, wasted_stock, adjusted_stock")
        .eq("ingredient_id", ingredientId),
    ]);

    const hasStock = (diRows || []).some(
      (di: any) =>
        Number(di.opening_stock || 0) > 0 ||
        Number(di.received_stock || 0) > 0 ||
        Number(di.reserved_stock || 0) > 0 ||
        Number(di.consumed_stock || 0) > 0 ||
        Number(di.wasted_stock || 0) > 0 ||
        Number(di.adjusted_stock || 0) !== 0
    );

    if ((moveCount && moveCount > 0) || (recipeCount && recipeCount > 0) || hasStock) {
      throw new Error(
        "Cannot change measurement unit for an ingredient with existing stock history, movements, or recipe links. Units are immutable once in use."
      );
    }
    updates.unit = payload.unit;
  }

  if (payload.costPerUnit !== undefined) {
    const c = Number(payload.costPerUnit);
    if (c < 0) throw new Error("Cost per unit cannot be negative.");
    updates.cost_per_unit = c;
  }

  if (payload.lowStockThreshold !== undefined) {
    const t = Number(payload.lowStockThreshold);
    if (t < 0) throw new Error("Low stock threshold cannot be negative.");
    updates.low_stock_threshold = t;
  }

  if (payload.isActive !== undefined) {
    updates.is_active = Boolean(payload.isActive);
  }

  const { error: updateError } = await adminClient
    .from("ingredients")
    .update(updates)
    .eq("id", ingredientId)
    .eq("outlet_id", outletId);

  if (updateError) {
    throw new Error(`Ingredient update failed: ${updateError.message}`);
  }

  const all = await getInventoryStatusDb(outletId);
  const updated = all.find((i) => i.id === ingredientId);
  if (!updated) {
    throw new Error("Updated ingredient could not be retrieved.");
  }
  return updated;
}

/**
 * Records newly received stock shipment (restock).
 */
export async function recordStockReceiptDb(
  outletId: string,
  payload: StockReceiptInput,
  loggedBy?: string
): Promise<{ success: boolean; onHandStock: number; availableStock: number }> {
  const qty = Number(payload.quantity);
  if (isNaN(qty) || qty <= 0) {
    throw new Error("Receipt quantity must be a positive number.");
  }

  // Validate unit compatibility if specified
  if (payload.unit) {
    const currentItems = await getInventoryStatusDb(outletId);
    const item = currentItems.find((i) => i.id === payload.ingredientId);
    if (item && payload.unit !== item.unit) {
      throw new Error(
        `Unit mismatch: supplied unit '${payload.unit}' does not match ingredient unit '${item.unit}'. Unit conversions must not be silently assumed.`
      );
    }
  }

  const reference = payload.idempotencyKey || (payload.supplierReference ? payload.supplierReference.trim() : null);
  const reason = payload.notes ? payload.notes.trim() : "Stock shipment received";
  const unitCost = payload.unitCost !== undefined && !isNaN(Number(payload.unitCost)) ? Number(payload.unitCost) : null;

  const adminClient = createAdminClient();
  const { data, error } = await adminClient.rpc("fn_record_stock_receipt", {
    p_outlet_id: outletId,
    p_ingredient_id: payload.ingredientId,
    p_quantity: qty,
    p_unit_cost: unitCost,
    p_reference: reference,
    p_reason: reason,
    p_logged_by: loggedBy || null,
  });

  if (error || !data) {
    throw new Error(`Failed to record stock receipt: ${error?.message || "Unknown error"}`);
  }

  const result = typeof data === "string" ? JSON.parse(data) : data;
  return {
    success: Boolean(result.success),
    onHandStock: Number(result.on_hand_stock),
    availableStock: Number(result.available_stock),
  };
}

/**
 * Records a manual physical stock adjustment.
 */
export async function recordStockAdjustmentDb(
  outletId: string,
  payload: StockAdjustmentInput,
  loggedBy?: string
): Promise<{ success: boolean; onHandStock: number; availableStock: number }> {
  // Validate unit compatibility if specified
  if (payload.unit) {
    const currentItems = await getInventoryStatusDb(outletId);
    const item = currentItems.find((i) => i.id === payload.ingredientId);
    if (item && payload.unit !== item.unit) {
      throw new Error(
        `Unit mismatch: supplied unit '${payload.unit}' does not match ingredient unit '${item.unit}'. Unit conversions must not be silently assumed.`
      );
    }
  }

  let delta: number;

  if (payload.adjustmentMode === "physical_count") {
    // Mode A: Target physical count
    const targetCount = Number(payload.value);
    if (isNaN(targetCount) || targetCount < 0) {
      throw new Error("Physical stock count must be a non-negative number.");
    }

    // Get current on-hand balance
    const currentItems = await getInventoryStatusDb(outletId);
    const item = currentItems.find((i) => i.id === payload.ingredientId);
    if (!item) {
      throw new Error("Ingredient not found.");
    }
    delta = targetCount - item.onHandStock;
  } else {
    // Mode B: Direct delta (+/-)
    delta = Number(payload.value);
  }

  if (isNaN(delta) || delta === 0) {
    throw new Error("Adjustment delta cannot be zero.");
  }

  const reason = payload.reason.trim();
  if (!reason) {
    throw new Error("A reason for stock adjustment is required.");
  }

  const fullReason = payload.notes ? `${reason}: ${payload.notes}` : reason;

  const adminClient = createAdminClient();
  const { data, error } = await adminClient.rpc("fn_record_stock_adjustment", {
    p_outlet_id: outletId,
    p_ingredient_id: payload.ingredientId,
    p_delta: delta,
    p_reason: fullReason,
    p_logged_by: loggedBy || null,
  });

  if (error || !data) {
    throw new Error(`Failed to record stock adjustment: ${error?.message || "Unknown error"}`);
  }

  const result = typeof data === "string" ? JSON.parse(data) : data;
  return {
    success: Boolean(result.success),
    onHandStock: Number(result.on_hand_stock),
    availableStock: Number(result.available_stock),
  };
}

/**
 * Records kitchen wastage (burnt, dropped, expired).
 */
export async function recordStockWastageDb(
  outletId: string,
  payload: StockWastageInput,
  loggedBy?: string
): Promise<{ success: boolean; onHandStock: number; availableStock: number }> {
  const qty = Number(payload.quantity);
  if (isNaN(qty) || qty <= 0) {
    throw new Error("Wastage quantity must be a positive number.");
  }

  // Validate unit compatibility if specified
  if (payload.unit) {
    const currentItems = await getInventoryStatusDb(outletId);
    const item = currentItems.find((i) => i.id === payload.ingredientId);
    if (item && payload.unit !== item.unit) {
      throw new Error(
        `Unit mismatch: supplied unit '${payload.unit}' does not match ingredient unit '${item.unit}'. Unit conversions must not be silently assumed.`
      );
    }
  }

  const reason = payload.reason.trim();
  if (!reason) {
    throw new Error("A reason code for wastage is required.");
  }

  const fullReason = payload.notes ? `${reason}: ${payload.notes}` : reason;

  const adminClient = createAdminClient();
  const { data, error } = await adminClient.rpc("fn_record_stock_wastage", {
    p_outlet_id: outletId,
    p_ingredient_id: payload.ingredientId,
    p_quantity: qty,
    p_reason: fullReason,
    p_logged_by: loggedBy || null,
    p_reference_id: payload.idempotencyKey || null,
  });

  if (error || !data) {
    throw new Error(`Failed to record stock wastage: ${error?.message || "Unknown error"}`);
  }

  const result = typeof data === "string" ? JSON.parse(data) : data;
  return {
    success: Boolean(result.success),
    onHandStock: Number(result.on_hand_stock),
    availableStock: Number(result.available_stock),
  };
}

/**
 * Retrieves audit history of inventory movements for the outlet or specific ingredient.
 */
export async function getStockMovementsDb(
  outletId: string,
  options?: {
    ingredientId?: string;
    limit?: number;
    offset?: number;
  }
): Promise<InventoryMovementRecord[]> {
  const limit = Math.min(options?.limit || 50, 100);
  const offset = options?.offset || 0;

  const adminClient = createAdminClient();
  let query = adminClient
    .from("inventory_movements")
    .select(`
      id,
      outlet_id,
      ingredient_id,
      movement_type,
      quantity,
      reference_id,
      reason,
      logged_by,
      created_at,
      ingredients (
        name,
        unit
      ),
      user_profiles:logged_by (
        full_name
      )
    `)
    .eq("outlet_id", outletId)
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (options?.ingredientId) {
    query = query.eq("ingredient_id", options.ingredientId);
  }

  const { data, error } = await query;
  if (error || !data) {
    return [];
  }

  return data.map((row: any) => ({
    id: row.id,
    outletId: row.outlet_id,
    ingredientId: row.ingredient_id,
    ingredientName: row.ingredients?.name || "Unknown Ingredient",
    ingredientUnit: row.ingredients?.unit || "",
    movementType: row.movement_type,
    quantity: Number(row.quantity),
    referenceId: row.reference_id,
    reason: row.reason,
    loggedBy: row.logged_by,
    staffName: row.user_profiles?.full_name || null,
    createdAt: row.created_at,
  }));
}
