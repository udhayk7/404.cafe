// ============================================================================
// 404.cafe — Server-Side Payment Initiation & Order Creation API (Stage 5B)
// Endpoint: POST /api/checkout/create-order
// ============================================================================

import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import { validateCheckoutPayloadStructure } from "@/lib/validations/checkout";
import { validateCheckoutOrder } from "@/lib/checkout/validation";
import {
  toPaise,
  fromPaise,
  toBasisPoints,
  fromBasisPoints,
} from "@/lib/checkout/money";
import { createCashfreeOrder, getCashfreeConfig } from "@/lib/cashfree";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const PRIMARY_OUTLET_ID = "00000000-0000-0000-0000-000000000001";

export async function POST(req: NextRequest) {
  try {
    // 1. Parse and validate JSON envelope
    let body: any;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { success: false, error: "Invalid JSON request payload." },
        { status: 400 }
      );
    }

    const structureCheck = validateCheckoutPayloadStructure(body);
    if (!structureCheck.isValid || !structureCheck.data) {
      return NextResponse.json(
        {
          success: false,
          error: structureCheck.error || "Invalid checkout payload structure.",
          fieldErrors: structureCheck.fieldErrors,
        },
        { status: 400 }
      );
    }

    const payload = structureCheck.data;
    const idempotencyKey =
      typeof body.idempotencyKey === "string" && body.idempotencyKey.trim()
        ? body.idempotencyKey.trim()
        : null;

    // 2. Initialize Supabase Admin Client (Service Role)
    let adminClient: any;
    try {
      adminClient = createAdminClient();
    } catch (err: any) {
      console.error("Failed to initialize Supabase Admin client:", err?.message);
      return NextResponse.json(
        {
          success: false,
          error: "Database configuration error. Please verify server environment variables.",
        },
        { status: 503 }
      );
    }

    // 3. Idempotency Check: Prevent duplicate orders on double-clicks or concurrent retries
    if (idempotencyKey) {
      try {
        const { data: existingPayment } = await adminClient
          .from("payments")
          .select("*, orders(*)")
          .eq("idempotency_key", idempotencyKey)
          .maybeSingle();

        if (existingPayment) {
          const associatedOrder = existingPayment.orders;
          // If already paid, return confirmed state
          if (
            existingPayment.payment_status === "SUCCESS" ||
            associatedOrder?.status === "placed"
          ) {
            return NextResponse.json({
              success: true,
              orderId: associatedOrder?.id,
              orderToken: associatedOrder?.order_token,
              trackingToken: associatedOrder?.tracking_token,
              merchantOrderId: existingPayment.merchant_order_id,
              cfOrderId: existingPayment.cf_order_id,
              alreadyPaid: true,
              paymentSessionId: existingPayment.payment_session_id,
              amount: existingPayment.amount,
              currency: existingPayment.currency,
            });
          }

          // If still pending, reuse existing payment session without re-billing or re-reserving stock
          if (existingPayment.payment_status === "PENDING") {
            return NextResponse.json({
              success: true,
              orderId: associatedOrder?.id,
              orderToken: associatedOrder?.order_token,
              trackingToken: associatedOrder?.tracking_token,
              merchantOrderId: existingPayment.merchant_order_id,
              cfOrderId: existingPayment.cf_order_id,
              paymentSessionId: existingPayment.payment_session_id,
              amount: existingPayment.amount,
              currency: existingPayment.currency,
              reusedSession: true,
            });
          }
        }
      } catch (err) {
        console.warn("Idempotency lookup warning:", err);
      }
    }

    // 4. Authoritative Cart & Price Validation against DB
    // Re-calculates all prices from canonical database values in integer paise; ignores client values
    const validationResult = await validateCheckoutOrder(payload, {
      supabaseClient: adminClient,
    });

    if (!validationResult.success || !validationResult.quote || !validationResult.customer) {
      return NextResponse.json(
        {
          success: false,
          error: validationResult.error || "Order validation failed.",
          fieldErrors: validationResult.fieldErrors,
        },
        { status: 400 }
      );
    }

    // Enforce backend payment availability guard in production before creating any pending order or stock hold
    const isPaymentConfigured =
      Boolean(process.env.CASHFREE_APP_ID && process.env.CASHFREE_SECRET_KEY);
    const isPaymentEnabled =
      process.env.NODE_ENV !== "production" || process.env.PAYMENTS_ENABLED === "true";

    if (!isPaymentEnabled || !isPaymentConfigured) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Online payments are temporarily unavailable. For ordering assistance, please contact us at +91 97785 68601.",
        },
        { status: 503 }
      );
    }

    const quote = validationResult.quote;
    const customer = validationResult.customer;
    const totalAmountPaise = quote.totalAmountPaise ?? toPaise(quote.totalAmount);
    const itemsSubtotalPaise = quote.itemsSubtotalPaise ?? toPaise(quote.itemsSubtotal);
    const taxRateBasisPoints = quote.taxRateBasisPoints ?? toBasisPoints(quote.taxPercentage);
    const taxAmountPaise = quote.taxAmountPaise ?? toPaise(quote.taxAmount);
    const packagingFeePaise = quote.packagingFeeAmountPaise ?? toPaise(quote.packagingFeeAmount);
    const finalPayableRupees = fromPaise(totalAmountPaise);

    // 5. Generate daily sequential order token (#A-01, #A-02, etc.)
    let orderToken = "#A-01";
    try {
      const { data: tokenResult, error: tokenError } = await adminClient.rpc(
        "fn_generate_daily_order_token",
        { p_outlet_id: PRIMARY_OUTLET_ID }
      );
      if (!tokenError && tokenResult) {
        orderToken = tokenResult;
      }
    } catch {
      // Fallback in case stored procedure is unavailable
      const randomSuffix = Math.floor(Math.random() * 90 + 10);
      orderToken = `#A-${randomSuffix}`;
    }

    // Generate unique Cashfree merchant order ID (e.g. order_404_1740000000000_a1b2c3d4)
    // Conforms strictly to Cashfree regex: ^[a-zA-Z0-9_-]{3,45}$
    const merchantOrderId = `order_404_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;

    // 6. Insert pending order record into `orders`
    const orderInsertPayload = {
      outlet_id: PRIMARY_OUTLET_ID,
      order_token: orderToken,
      order_type: payload.orderType,
      status: "pending_payment" as const,
      customer_name: customer.name,
      customer_phone: customer.phone,
      customer_email: customer.email || null,
      subtotal: fromPaise(itemsSubtotalPaise),
      is_tax_applied: quote.isTaxEnabled,
      tax_rate_applied_snapshot: fromBasisPoints(taxRateBasisPoints),
      tax_amount: fromPaise(taxAmountPaise),
      is_packaging_fee_applied: quote.isPackagingFeeEnabled,
      packaging_fee: fromPaise(packagingFeePaise),
      delivery_fee: 0,
      discount_amount: 0,
      total_amount: finalPayableRupees,
      estimated_prep_time_minutes: quote.estimatedPrepTimeMinutes || 15,
      estimated_ready_at: new Date(
        Date.now() + (quote.estimatedPrepTimeMinutes || 15) * 60 * 1000
      ).toISOString(),
      notes: customer.notes || null,
    };

    const { data: createdOrder, error: orderInsertError } = await adminClient
      .from("orders")
      .insert(orderInsertPayload)
      .select("id, tracking_token, order_token")
      .single();

    if (orderInsertError || !createdOrder) {
      console.error("Order insertion failed:", orderInsertError);
      return NextResponse.json(
        {
          success: false,
          error: "Unable to create order in database. Please try again.",
        },
        { status: 500 }
      );
    }

    // 7. Calculate recipe BOM cost snapshot for each variant and insert into `order_items`
    const variantIds = Array.from(
      new Set(quote.items.map((it) => it.variantId).filter(Boolean))
    );

    const variantCostMap = new Map<string, number | null>();

    if (variantIds.length > 0) {
      try {
        const { data: recipesData } = await adminClient
          .from("recipes")
          .select("product_variant_id, quantity, ingredients(cost_per_unit)")
          .in("product_variant_id", variantIds);

        if (recipesData && recipesData.length > 0) {
          const costAccumulator = new Map<string, number>();
          const matchedVariants = new Set<string>();

          for (const r of recipesData as any[]) {
            const vId = r.product_variant_id;
            matchedVariants.add(vId);
            const qty = Number(r.quantity || 0);
            const unitCost = Number(r.ingredients?.cost_per_unit || 0);
            const current = costAccumulator.get(vId) || 0;
            costAccumulator.set(vId, Math.round((current + qty * unitCost) * 10000) / 10000);
          }

          for (const vId of variantIds) {
            if (matchedVariants.has(vId)) {
              variantCostMap.set(vId, costAccumulator.get(vId) || 0);
            } else {
              variantCostMap.set(vId, null);
            }
          }
        } else {
          for (const vId of variantIds) {
            variantCostMap.set(vId, null);
          }
        }
      } catch (costErr) {
        console.warn("Unable to calculate recipe cost snapshots:", costErr);
        for (const vId of variantIds) {
          variantCostMap.set(vId, null);
        }
      }
    }

    const orderItemsPayload = quote.items.map((it) => ({
      order_id: createdOrder.id,
      product_id: it.productId,
      product_variant_id: it.variantId,
      product_name_snapshot: it.productName,
      variant_name_snapshot: it.variantName,
      unit_price_snapshot: it.unitPrice,
      quantity: it.quantity,
      customisations_snapshot: it.customisations || [],
      item_total_snapshot: it.lineSubtotal,
      estimated_ingredient_cost_snapshot:
        it.variantId && variantCostMap.has(it.variantId)
          ? variantCostMap.get(it.variantId)
          : null,
    }));

    const { error: itemsInsertError } = await adminClient
      .from("order_items")
      .insert(orderItemsPayload);

    if (itemsInsertError) {
      console.error("Order items insertion failed:", itemsInsertError);
      // Rollback order
      await adminClient.from("orders").delete().eq("id", createdOrder.id);
      return NextResponse.json(
        {
          success: false,
          error: "Failed to record order items. Please try again.",
        },
        { status: 500 }
      );
    }

    // 8. Atomic Inventory Reservation via Stored Procedure
    const reservationItems = quote.items.map((it) => ({
      variant_id: it.variantId,
      quantity: it.quantity,
    }));

    try {
      const { error: rpcError } = await adminClient.rpc(
        "fn_reserve_inventory_for_order",
        {
          p_outlet_id: PRIMARY_OUTLET_ID,
          p_order_id: createdOrder.id,
          p_items: reservationItems,
        }
      );

      if (rpcError) {
        console.warn("Stock reservation error:", rpcError.message);
        // Rollback pending order if insufficient stock
        await adminClient.from("orders").delete().eq("id", createdOrder.id);
        return NextResponse.json(
          {
            success: false,
            error:
              rpcError.message.includes("Insufficient stock")
                ? "One or more ingredients are currently out of stock. Please adjust your order."
                : "Unable to reserve inventory for this order.",
          },
          { status: 400 }
        );
      }
    } catch (err: any) {
      console.warn("Inventory RPC exception:", err?.message);
      try {
        await adminClient.from("orders").delete().eq("id", createdOrder.id);
      } catch {}
      return NextResponse.json(
        {
          success: false,
          error: "Unable to reserve inventory for this order. Please try again.",
        },
        { status: 400 }
      );
    }

    // 9. Create Cashfree Order via Server-to-Server API
    let cashfreeOrder: any;
    try {
      cashfreeOrder = await createCashfreeOrder({
        merchantOrderId,
        orderAmount: finalPayableRupees,
        orderCurrency: "INR",
        customerDetails: {
          customerId: `cust_${customer.phone}`,
          customerPhone: customer.phone,
          customerName: customer.name,
          customerEmail: customer.email || undefined,
        },
        orderNote: `Order ${orderToken} - 404.cafe`,
      });
    } catch (cfError: any) {
      console.error("Cashfree Order creation failed:", cfError?.message);

      // Safe recovery: Release held inventory and mark order as cancelled
      try {
        await adminClient.rpc("fn_release_stock_reservation", {
          p_outlet_id: PRIMARY_OUTLET_ID,
          p_order_id: createdOrder.id,
        });
        await adminClient
          .from("orders")
          .update({ status: "cancelled", cancelled_at: new Date().toISOString() })
          .eq("id", createdOrder.id);
      } catch (cleanupErr) {
        console.warn("Cleanup error after Cashfree failure:", cleanupErr);
      }

      const isConfigIssue =
        cfError?.message?.includes("CASHFREE_APP_ID") ||
        cfError?.message?.includes("credentials are not configured");

      return NextResponse.json(
        {
          success: false,
          error: isConfigIssue
            ? "Online payments are temporarily unavailable. For ordering assistance, please contact us at +91 97785 68601."
            : "Your payment was unsuccessful. Please try again when payment services are available.",
        },
        { status: isConfigIssue ? 503 : 502 }
      );
    }

    // 10. Record initial payment record in `payments`
    // Explicitly distinguishes merchant_order_id from Cashfree's generated cf_order_id
    const paymentInsertPayload = {
      order_id: createdOrder.id,
      merchant_order_id: merchantOrderId,
      cf_order_id: cashfreeOrder?.cf_order_id != null ? String(cashfreeOrder.cf_order_id) : null,
      payment_session_id: cashfreeOrder.payment_session_id,
      payment_status: "PENDING" as const,
      amount: finalPayableRupees,
      currency: "INR",
      payment_attempts: [],
      idempotency_key: idempotencyKey || merchantOrderId,
    };

    const { error: paymentInsertError } = await adminClient
      .from("payments")
      .insert(paymentInsertPayload);

    if (paymentInsertError) {
      console.error("Payment record insertion failed:", paymentInsertError);
    }

    // 11. Return checkout session info to frontend
    const config = getCashfreeConfig();
    return NextResponse.json({
      success: true,
      orderId: createdOrder.id,
      orderToken: createdOrder.order_token,
      trackingToken: createdOrder.tracking_token,
      merchantOrderId,
      cfOrderId: cashfreeOrder?.cf_order_id != null ? String(cashfreeOrder.cf_order_id) : undefined,
      paymentSessionId: cashfreeOrder.payment_session_id,
      amount: finalPayableRupees,
      currency: "INR",
      environment: config.environment,
    });
  } catch (error: any) {
    console.error("Unhandled error in /api/checkout/create-order:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Something went wrong. Please try again later.",
      },
      { status: 500 }
    );
  }
}
