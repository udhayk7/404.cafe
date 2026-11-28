// ============================================================================
// 404.cafe — Kitchen Database Abstraction Service
// Handles Kitchen Display System queries, status advances, and store controls
// using cloud-compatible Supabase Admin Client (PostgREST & RPC)
// ============================================================================

import { createAdminClient } from "@/lib/supabase/admin";
import { parseCustomisations } from "@/lib/kitchen/modifiers";
import type {
  KitchenOrder,
  KitchenOrderItem,
  KitchenSummaryCounts,
  KitchenSettings,
} from "@/types/kitchen";
import type { OrderStatus } from "@/types/database";

export async function getKitchenSettings(outletId: string): Promise<KitchenSettings | null> {
  const adminClient = createAdminClient();
  const { data: row, error } = await adminClient
    .from("store_settings")
    .select(
      `id, outlet_id, store_name, is_ordering_paused, pause_reason, auto_resume_at, default_estimated_wait_time_minutes, current_wait_time_override_minutes`
    )
    .eq("outlet_id", outletId)
    .maybeSingle();

  if (error || !row) {
    return null;
  }

  return {
    outletId: row.outlet_id,
    storeName: row.store_name,
    isOrderingPaused: Boolean(row.is_ordering_paused),
    pauseReason: row.pause_reason,
    autoResumeAt: row.auto_resume_at,
    defaultEstimatedWaitTimeMinutes: Number(row.default_estimated_wait_time_minutes || 15),
    currentWaitTimeOverrideMinutes:
      row.current_wait_time_override_minutes !== null ? Number(row.current_wait_time_override_minutes) : null,
  };
}

export async function getKitchenSummaryCounts(outletId: string): Promise<KitchenSummaryCounts> {
  const counts: KitchenSummaryCounts = {
    totalActive: 0,
    placed: 0,
    accepted: 0,
    preparing: 0,
    ready: 0,
    completedToday: 0,
  };
  const todayStr = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

  const adminClient = createAdminClient();
  const { data: rows, error } = await adminClient
    .from("orders")
    .select("status, operating_date")
    .eq("outlet_id", outletId);

  if (error || !rows) {
    return counts;
  }

  for (const row of rows) {
    const s = row.status as OrderStatus;
    if (s === "placed") counts.placed++;
    else if (s === "accepted") counts.accepted++;
    else if (s === "preparing") counts.preparing++;
    else if (s === "ready") counts.ready++;
    else if (s === "completed" && row.operating_date === todayStr) counts.completedToday++;
  }
  counts.totalActive = counts.placed + counts.accepted + counts.preparing + counts.ready;

  return counts;
}

export async function getKitchenOrders(outletId: string, view: string = "active"): Promise<KitchenOrder[]> {
  const todayStr = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

  const adminClient = createAdminClient();
  let query = adminClient
    .from("orders")
    .select(
      `id, tracking_token, order_token, order_type, status, customer_name, customer_phone, notes,
       subtotal, total_amount, estimated_prep_time_minutes, estimated_ready_at, created_at,
       placed_at, accepted_at, prep_started_at, ready_at, completed_at, cancelled_at, updated_at`
    )
    .eq("outlet_id", outletId);

  if (view === "completed") {
    query = query
      .eq("status", "completed")
      .eq("operating_date", todayStr)
      .order("completed_at", { ascending: false })
      .limit(50);
  } else {
    query = query
      .in("status", ["placed", "accepted", "preparing", "ready"])
      .order("created_at", { ascending: true });
  }

  const { data: resData, error } = await query;
  if (error || !resData) {
    return [];
  }

  const orderRows = resData;
  const orderIds = orderRows.map((o: any) => o.id);
  let itemRows: any[] = [];

  if (orderIds.length > 0) {
    const { data: iData } = await adminClient
      .from("order_items")
      .select(
        `id, order_id, product_name_snapshot, variant_name_snapshot, unit_price_snapshot,
         quantity, customisations_snapshot, item_total_snapshot`
      )
      .in("order_id", orderIds)
      .order("created_at", { ascending: true });
    if (iData) itemRows = iData;
  }

  // Group items by order_id
  const itemsByOrder = new Map<string, KitchenOrderItem[]>();
  for (const it of itemRows) {
    const customisations = parseCustomisations(it.customisations_snapshot).map((c) => ({
      name: c.text,
      isExclusion: c.isExclusion,
      isAddon: c.isAddon,
    }));

    const itemObj: KitchenOrderItem = {
      id: it.id,
      productName: it.product_name_snapshot,
      variantName: it.variant_name_snapshot,
      quantity: Number(it.quantity),
      unitPrice: Number(it.unit_price_snapshot),
      itemTotal: Number(it.item_total_snapshot),
      customisations,
      rawCustomisations: it.customisations_snapshot,
    };

    const list = itemsByOrder.get(it.order_id) || [];
    list.push(itemObj);
    itemsByOrder.set(it.order_id, list);
  }

  return orderRows.map((o: any) => ({
    id: o.id,
    trackingToken: o.tracking_token,
    orderToken: o.order_token,
    orderType: o.order_type,
    status: o.status as OrderStatus,
    customerName: o.customer_name,
    customerPhone: o.customer_phone,
    notes: o.notes,
    subtotal: Number(o.subtotal),
    totalAmount: Number(o.total_amount),
    estimatedPrepTimeMinutes: Number(o.estimated_prep_time_minutes || 15),
    estimatedReadyAt: o.estimated_ready_at,
    createdAt: o.created_at,
    placedAt: o.placed_at,
    acceptedAt: o.accepted_at,
    prepStartedAt: o.prep_started_at,
    readyAt: o.ready_at,
    completedAt: o.completed_at,
    cancelledAt: o.cancelled_at,
    updatedAt: o.updated_at,
    items: itemsByOrder.get(o.id) || [],
  }));
}

export async function advanceOrderStatusDb(orderId: string, nextStatus: string): Promise<any> {
  const adminClient = createAdminClient();
  const { data: updated, error } = await adminClient
    .from("orders")
    .update({ status: nextStatus, updated_at: new Date().toISOString() })
    .eq("id", orderId)
    .select(`
      id, status, order_token, placed_at, accepted_at, prep_started_at, ready_at, completed_at, cancelled_at, updated_at
    `)
    .single();

  if (error || !updated) {
    throw new Error(`Failed to advance order status: ${error?.message || "Unknown error"}`);
  }

  return updated;
}

export async function updateKitchenSettingsDb(outletId: string, payload: Record<string, any>): Promise<any> {
  const adminClient = createAdminClient();
  const updatePayload = {
    ...payload,
    updated_at: new Date().toISOString(),
  };

  const { data: updated, error } = await adminClient
    .from("store_settings")
    .update(updatePayload)
    .eq("outlet_id", outletId)
    .select(`
      outlet_id, store_name, is_ordering_paused, pause_reason, auto_resume_at, default_estimated_wait_time_minutes, current_wait_time_override_minutes
    `)
    .single();

  if (error || !updated) {
    throw new Error(`Failed to update store settings: ${error?.message || "Unknown error"}`);
  }

  return updated;
}

export async function checkOrderCapturedPaymentDb(orderId: string): Promise<boolean> {
  const adminClient = createAdminClient();
  const { data, error } = await adminClient
    .from("payments")
    .select("id")
    .eq("order_id", orderId)
    .eq("payment_status", "SUCCESS")
    .limit(1);

  if (error || !data) return false;
  return data.length > 0;
}

export async function releaseStockReservationDb(outletId: string, orderId: string): Promise<void> {
  const adminClient = createAdminClient();
  try {
    await adminClient.rpc("fn_release_stock_reservation", {
      p_outlet_id: outletId,
      p_order_id: orderId,
    });
  } catch (err) {
    console.warn("Stock reservation release completed or handled by trigger:", err);
  }
}
