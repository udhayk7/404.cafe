// ============================================================================
// 404.cafe — Signed Cashfree Webhook Listener (Stage 5B)
// Endpoint: POST /api/webhooks/cashfree
// ============================================================================

import { NextRequest, NextResponse } from "next/server";
import { verifyCashfreeWebhookSignature } from "@/lib/cashfree/verify";
import { createAdminClient } from "@/lib/supabase/admin";
import type { CashfreeWebhookPayload } from "@/lib/cashfree/types";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    // 1. Capture exact raw request body text BEFORE parsing
    const rawBody = await req.text();

    // 2. Read Cashfree signature and timestamp headers
    const signature =
      req.headers.get("x-webhook-signature") ||
      req.headers.get("X-Webhook-Signature");
    const timestamp =
      req.headers.get("x-webhook-timestamp") ||
      req.headers.get("X-Webhook-Timestamp");

    // 3. Cryptographic Signature Verification
    const verification = verifyCashfreeWebhookSignature(
      signature,
      rawBody,
      timestamp
    );

    if (!verification.isValid) {
      console.warn("Cashfree Webhook rejected: Signature verification failed:", verification.error);
      return NextResponse.json(
        { success: false, error: "Invalid webhook signature." },
        { status: 401 }
      );
    }

    // 4. Parse verified payload
    let payload: CashfreeWebhookPayload;
    try {
      payload = JSON.parse(rawBody);
    } catch {
      return NextResponse.json(
        { success: false, error: "Malformed webhook JSON payload." },
        { status: 400 }
      );
    }

    const eventType = payload.type;
    const orderData = payload.data?.order;
    const paymentData = payload.data?.payment;

    if (!orderData?.order_id) {
      console.warn("Cashfree Webhook missing order_id. Discarding.");
      return NextResponse.json(
        { success: false, error: "Missing order reference in payload." },
        { status: 400 }
      );
    }

    // Cashfree payload.data.order.order_id is the merchantOrderId supplied during creation
    const merchantOrderId = orderData.order_id;
    const cfPaymentId = paymentData?.cf_payment_id != null ? String(paymentData.cf_payment_id) : "";

    // 5. Initialize Supabase Admin Client
    let adminClient: any;
    try {
      adminClient = createAdminClient();
    } catch (err: any) {
      console.error("Webhook database connection failed:", err?.message);
      return NextResponse.json(
        { success: false, error: "Database unavailable." },
        { status: 503 }
      );
    }

    // 6. Execute Atomic PostgreSQL RPC (fn_process_payment_webhook_atomic)
    // Encapsulates payment attempt deduplication, status transition, inventory release check,
    // inventory commitment, notification/audit logging, and completion tracking in ONE database transaction
    // protected by row-level locks (FOR UPDATE).
    const paymentStatus = (
      paymentData?.payment_status ||
      (eventType === "PAYMENT_SUCCESS_WEBHOOK"
        ? "SUCCESS"
        : eventType === "PAYMENT_USER_DROPPED_WEBHOOK"
        ? "USER_DROPPED"
        : "FAILED")
    );

    const { data: rpcResult, error: rpcError } = await adminClient.rpc(
      "fn_process_payment_webhook_atomic",
      {
        p_merchant_order_id: merchantOrderId,
        p_cf_payment_id: cfPaymentId,
        p_event_type: eventType,
        p_payment_status: paymentStatus,
        p_payment_amount: Number(paymentData?.payment_amount || orderData.order_amount),
        p_currency: paymentData?.payment_currency || "INR",
        p_payment_method: paymentData?.payment_group || null,
        p_payment_message: paymentData?.payment_message || null,
        p_paid_at: paymentData?.payment_time || new Date().toISOString(),
        p_raw_payload: payload,
      }
    );

    if (rpcError) {
      console.error("Atomic payment webhook RPC failed:", rpcError);
      return NextResponse.json(
        { success: false, error: "Database transaction failed." },
        { status: 500 }
      );
    }

    const result = rpcResult as {
      success: boolean;
      status?: string;
      code?: string;
      order_id?: string;
      order_token?: string;
      message?: string;
      attempt_status?: string;
      can_retry?: boolean;
      event_type?: string;
    };

    if (!result?.success) {
      if (result?.code === "AMOUNT_MISMATCH") {
        console.error(
          `Security Alert: Payment amount mismatch for ${merchantOrderId}! ${result.message}`
        );
        return NextResponse.json(
          { success: false, error: "Payment amount does not match internal order." },
          { status: 400 }
        );
      }

      if (result?.code === "ORDER_NOT_FOUND") {
        console.warn(`Webhook received for unknown merchant order: ${merchantOrderId}`);
        return NextResponse.json(
          {
            success: true,
            status: "ignored_unknown_order",
            message: "Order reference not found in database.",
          },
          { status: 200 }
        );
      }

      console.error("Webhook processing failed:", result?.message);
      return NextResponse.json(
        { success: false, error: result?.message || "Internal error processing payment webhook." },
        { status: 500 }
      );
    }

    // 7. Map Atomic RPC Results to HTTP Responses
    if (result.status === "already_confirmed") {
      console.info(
        `Duplicate webhook delivery for transaction attempt ${cfPaymentId || merchantOrderId}. Acknowledging without side effects.`
      );
      return NextResponse.json(
        {
          success: true,
          status: "already_confirmed",
          message: result.message || "This payment attempt has already been processed.",
          cfPaymentId,
        },
        { status: 200 }
      );
    }

    if (result.status === "payment_received_review_required") {
      console.warn(
        `Late payment received for Order ${result.order_token} (${result.order_id}) after inventory reservation was released!`
      );
      return NextResponse.json(
        {
          success: true,
          status: "payment_received_review_required",
          orderId: result.order_id,
          orderToken: result.order_token,
          message: "Payment received after inventory release; queued for manager review.",
        },
        { status: 200 }
      );
    }

    if (result.status === "confirmed") {
      console.info(`Payment confirmed for Order ${result.order_token} (${result.order_id})`);
      return NextResponse.json(
        {
          success: true,
          status: "confirmed",
          orderId: result.order_id,
          orderToken: result.order_token,
        },
        { status: 200 }
      );
    }

    if (result.status === "attempt_recorded") {
      console.info(
        `Payment attempt ${result.attempt_status} recorded for Order ${merchantOrderId}. Order remains pending_payment with held inventory.`
      );
      return NextResponse.json(
        {
          success: true,
          status: "attempt_recorded",
          attemptStatus: result.attempt_status,
          canRetry: true,
          orderId: result.order_id,
        },
        { status: 200 }
      );
    }

    if (result.status === "unhandled_event") {
      console.info(`Received unhandled webhook event type: ${result.event_type}`);
      return NextResponse.json(
        { success: true, status: "unhandled_event", eventType: result.event_type },
        { status: 200 }
      );
    }

    return NextResponse.json({ success: true, status: result.status }, { status: 200 });
  } catch (error: any) {
    console.error("Unhandled error processing Cashfree webhook:", error);
    return NextResponse.json(
      { success: false, error: "Internal server error processing webhook." },
      { status: 500 }
    );
  }
}
