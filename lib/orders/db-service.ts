// ============================================================================
// 404.cafe — Orders Ledger Database Service (Stage 10)
// Module: lib/orders/db-service.ts
// Provides database queries for the Orders Ledger interface
// using cloud-compatible Supabase Admin Client (PostgREST)
// ============================================================================

import { createAdminClient } from "@/lib/supabase/admin";
import type { OrderStatus, OrderFulfillmentType } from "@/types/database";

export interface OrderLedgerItem {
  id: string;
  orderToken: string;
  trackingToken: string;
  operatingDate: string;
  orderType: OrderFulfillmentType;
  status: OrderStatus;
  customerName: string;
  customerPhone: string;
  customerEmail?: string | null;
  deliveryAddress?: string | null;
  subtotal: number;
  taxAmount: number;
  packagingFee: number;
  discountAmount: number;
  totalAmount: number;
  paymentMethod?: string | null;
  paymentStatus?: string | null;
  itemsSummary: string;
  itemCount: number;
  createdAt: string;
  placedAt?: string | null;
}

export interface OrderItemDetail {
  id: string;
  productName: string;
  variantName: string;
  unitPrice: number;
  quantity: number;
  customisations: any[];
  itemTotal: number;
}

export interface OrderFullDetail extends OrderLedgerItem {
  items: OrderItemDetail[];
}

/**
 * Retrieves orders for the admin orders ledger with status filtering and search.
 */
export async function getOrdersDb(
  outletId: string,
  filter?: {
    status?: string;
    search?: string;
    startDate?: string;
    endDate?: string;
    limit?: number;
  }
): Promise<OrderLedgerItem[]> {
  const supabase = createAdminClient();
  const limit = filter?.limit ? Number(filter.limit) : 100;

  let query = supabase
    .from("orders")
    .select(`
      id,
      order_token,
      tracking_token,
      operating_date,
      order_type,
      status,
      customer_name,
      customer_phone,
      customer_email,
      delivery_address,
      subtotal,
      tax_amount,
      packaging_fee,
      discount_amount,
      total_amount,
      created_at,
      placed_at,
      payments (
        payment_method,
        payment_status
      ),
      order_items (
        id,
        quantity,
        product_name_snapshot,
        variant_name_snapshot
      )
    `)
    .eq("outlet_id", outletId)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (filter?.status && filter.status !== "all") {
    query = query.eq("status", filter.status);
  }

  if (filter?.search && filter.search.trim()) {
    const s = filter.search.trim();
    query = query.or(`order_token.ilike.%${s}%,customer_name.ilike.%${s}%,customer_phone.ilike.%${s}%`);
  }

  if (filter?.startDate) {
    query = query.gte("created_at", filter.startDate);
  }

  if (filter?.endDate) {
    query = query.lte("created_at", filter.endDate);
  }

  const { data, error } = await query;
  if (error || !data) {
    return [];
  }

  return data.map((o: any) => {
    const payments = Array.isArray(o.payments) ? o.payments : [];
    const successfulPayment = payments.find((p: any) => p.payment_status === "SUCCESS") || payments[0] || null;
    const items = Array.isArray(o.order_items) ? o.order_items : [];
    const itemCount = items.reduce((sum: number, it: any) => sum + Number(it.quantity || 0), 0);
    const itemsSummary = items.length > 0
      ? items.map((it: any) => `${it.quantity}x ${it.product_name_snapshot} (${it.variant_name_snapshot})`).join(", ")
      : "No items";

    return {
      id: o.id,
      orderToken: o.order_token,
      trackingToken: o.tracking_token,
      operatingDate: o.operating_date,
      orderType: o.order_type as OrderFulfillmentType,
      status: o.status as OrderStatus,
      customerName: o.customer_name,
      customerPhone: o.customer_phone,
      customerEmail: o.customer_email,
      deliveryAddress: o.delivery_address,
      subtotal: Math.round(Number(o.subtotal || 0) * 100) / 100,
      taxAmount: Math.round(Number(o.tax_amount || 0) * 100) / 100,
      packagingFee: Math.round(Number(o.packaging_fee || 0) * 100) / 100,
      discountAmount: Math.round(Number(o.discount_amount || 0) * 100) / 100,
      totalAmount: Math.round(Number(o.total_amount || 0) * 100) / 100,
      paymentMethod: successfulPayment?.payment_method || null,
      paymentStatus: successfulPayment?.payment_status || null,
      itemsSummary,
      itemCount,
      createdAt: o.created_at,
      placedAt: o.placed_at,
    };
  });
}

/**
 * Retrieves full order detail including line items and customisations snapshot.
 */
export async function getOrderByIdDb(id: string): Promise<OrderFullDetail | null> {
  const supabase = createAdminClient();

  const { data: o, error } = await supabase
    .from("orders")
    .select(`
      id,
      order_token,
      tracking_token,
      operating_date,
      order_type,
      status,
      customer_name,
      customer_phone,
      customer_email,
      delivery_address,
      subtotal,
      tax_amount,
      packaging_fee,
      discount_amount,
      total_amount,
      created_at,
      placed_at,
      payments (
        payment_method,
        payment_status
      ),
      order_items (
        id,
        product_name_snapshot,
        variant_name_snapshot,
        unit_price_snapshot,
        quantity,
        customisations_snapshot,
        item_total_snapshot,
        created_at
      )
    `)
    .eq("id", id)
    .maybeSingle();

  if (error || !o) return null;

  const payments = Array.isArray(o.payments) ? o.payments : [];
  const successfulPayment = payments.find((p: any) => p.payment_status === "SUCCESS") || payments[0] || null;
  const rawItems = Array.isArray(o.order_items) ? o.order_items : [];
  const sortedItems = rawItems.sort(
    (a: any, b: any) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
  );
  const itemCount = sortedItems.reduce((sum: number, it: any) => sum + Number(it.quantity || 0), 0);
  const itemsSummary = sortedItems.length > 0
    ? sortedItems.map((it: any) => `${it.quantity}x ${it.product_name_snapshot}`).join(", ")
    : "No items";

  const items: OrderItemDetail[] = sortedItems.map((it: any) => ({
    id: it.id,
    productName: it.product_name_snapshot,
    variantName: it.variant_name_snapshot,
    unitPrice: Math.round(Number(it.unit_price_snapshot || 0) * 100) / 100,
    quantity: Number(it.quantity || 0),
    customisations: it.customisations_snapshot || [],
    itemTotal: Math.round(Number(it.item_total_snapshot || 0) * 100) / 100,
  }));

  return {
    id: o.id,
    orderToken: o.order_token,
    trackingToken: o.tracking_token,
    operatingDate: o.operating_date,
    orderType: o.order_type as OrderFulfillmentType,
    status: o.status as OrderStatus,
    customerName: o.customer_name,
    customerPhone: o.customer_phone,
    customerEmail: o.customer_email,
    deliveryAddress: o.delivery_address,
    subtotal: Math.round(Number(o.subtotal || 0) * 100) / 100,
    taxAmount: Math.round(Number(o.tax_amount || 0) * 100) / 100,
    packagingFee: Math.round(Number(o.packaging_fee || 0) * 100) / 100,
    discountAmount: Math.round(Number(o.discount_amount || 0) * 100) / 100,
    totalAmount: Math.round(Number(o.total_amount || 0) * 100) / 100,
    paymentMethod: successfulPayment?.payment_method || null,
    paymentStatus: successfulPayment?.payment_status || null,
    itemsSummary,
    itemCount,
    createdAt: o.created_at,
    placedAt: o.placed_at,
    items,
  };
}
