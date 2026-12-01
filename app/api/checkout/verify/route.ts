// ============================================================================
// 404.cafe — Server-Side Payment Verification Endpoint (Stage 5B)
// Endpoint: POST /api/checkout/verify & GET /api/checkout/verify
// ============================================================================

import { NextRequest, NextResponse } from "next/server";
import { getCashfreeOrder, getCashfreeOrderPayments } from "@/lib/cashfree";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  let body: any = {};
  try {
    body = await req.json();
  } catch {
    // Empty body fallback
  }

  const orderRef = body.merchantOrderId || body.cfOrderId || body.orderId;
  return handleVerification(orderRef);
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const orderRef =
    searchParams.get("merchant_order_id") ||
    searchParams.get("order_id") ||
    searchParams.get("cf_order_id");
  return handleVerification(orderRef);
}

async function handleVerification(orderRef: string | null | undefined) {
  if (!orderRef || typeof orderRef !== "string" || !orderRef.trim()) {
    return NextResponse.json(
      { success: false, error: "Missing order reference parameter." },
      { status: 400 }
    );
  }

  const trimmedOrderRef = orderRef.trim();

  // 1. Initialize Supabase Admin Client
  let adminClient: any;
  try {
    adminClient = createAdminClient();
  } catch (err: any) {
    console.error("Database connection failed during verification:", err?.message);
    return NextResponse.json(
      { success: false, error: "Database service unavailable." },
      { status: 503 }
    );
  }

  // 2. Query internal payment and order records
  // Support lookup by merchant_order_id (primary), cf_order_id, or internal order_id UUID
  let { data: payment, error: paymentError } = await adminClient
    .from("payments")
    .select("*, orders(*)")
    .eq("merchant_order_id", trimmedOrderRef)
    .maybeSingle();

  if (!payment) {
    const { data: paymentByCfOrderId } = await adminClient
      .from("payments")
      .select("*, orders(*)")
      .eq("cf_order_id", trimmedOrderRef)
      .maybeSingle();
    payment = paymentByCfOrderId;
  }

  if (!payment) {
    const { data: paymentByOrderId } = await adminClient
      .from("payments")
      .select("*, orders(*)")
      .eq("order_id", trimmedOrderRef)
      .maybeSingle();
    payment = paymentByOrderId;
  }

  if (paymentError || !payment) {
    return NextResponse.json(
      { success: false, error: "No matching payment record found for this order." },
      { status: 404 }
    );
  }

  const order = payment.orders;
  if (!order) {
    return NextResponse.json(
      { success: false, error: "Order details could not be retrieved." },
      { status: 404 }
    );
  }

  // 3. If already authoritatively marked as SUCCESS:
  if (payment.payment_status === "SUCCESS") {
    const isReviewRequired = order.status === "payment_received_review_required";
    let orderDetails: any = null;
    try {
      const { data: details } = await adminClient.rpc("fn_get_order_by_tracking_token", {
        p_tracking_token: order.tracking_token,
      });
      orderDetails = details;
    } catch (e) {
      console.warn("Failed to fetch order details for verified order:", e);
    }

    return NextResponse.json({
      success: true,
      status: isReviewRequired ? "REVIEW_REQUIRED" : "PAID",
      orderId: order.id,
      orderToken: order.order_token,
      trackingToken: order.tracking_token,
      merchantOrderId: payment.merchant_order_id,
      cfOrderId: payment.cf_order_id,
      amount: payment.amount,
      currency: payment.currency,
      customerName: order.customer_name,
      alreadyConfirmed: true,
      orderDetails,
      message: isReviewRequired
        ? "Payment confirmed. Order is queued for diner manager review."
        : "Payment confirmed.",
    });
  }

  // 4. Query Cashfree server-to-server for authoritative status
  try {
    const [cfOrder, cfPayments] = await Promise.all([
      getCashfreeOrder(payment.merchant_order_id).catch(() => null),
      getCashfreeOrderPayments(payment.merchant_order_id).catch(() => []),
    ]);

    if (!cfOrder) {
      // If Cashfree API is temporarily unreachable, return current internal pending state
      return NextResponse.json({
        success: true,
        status: "PENDING",
        orderId: order.id,
        orderToken: order.order_token,
        trackingToken: order.tracking_token,
        merchantOrderId: payment.merchant_order_id,
        cfOrderId: payment.cf_order_id,
        canRetry: true,
        message: "Payment confirmation is pending from your payment provider.",
      });
    }

    // Verify payment amount matches internal order (tampering prevention)
    const expectedAmount = Number(payment.amount);
    const cfAmount = Number(cfOrder.order_amount);
    if (Math.abs(cfAmount - expectedAmount) > 0.01) {
      console.error(
        `Security Alert: Verification amount mismatch! Internal: ${expectedAmount}, Cashfree: ${cfAmount}`
      );
      return NextResponse.json(
        { success: false, error: "Payment amount mismatch detected." },
        { status: 400 }
      );
    }

    // Check if Cashfree reports PAID or if any payment attempt succeeded
    const successfulPayment = Array.isArray(cfPayments)
      ? cfPayments.find((p: any) => p.payment_status === "SUCCESS")
      : null;

    const isPaid = cfOrder.order_status === "PAID" || Boolean(successfulPayment);

    if (isPaid) {
      const paymentMethod = successfulPayment?.payment_group || "ONLINE";
      const paymentTime = successfulPayment?.payment_time || new Date().toISOString();
      const cfPaymentId = successfulPayment?.cf_payment_id != null ? String(successfulPayment.cf_payment_id) : "";

      // Delegate all database transitions atomically to fn_process_payment_webhook_atomic.
      // This ensures identical transactional row locks (FOR UPDATE), attempt deduplication,
      // and idempotent stock commitment whether payment confirmation happens via webhook or verify endpoint.
      const { data: rpcResult, error: rpcError } = await adminClient.rpc(
        "fn_process_payment_webhook_atomic",
        {
          p_merchant_order_id: payment.merchant_order_id,
          p_cf_payment_id: cfPaymentId,
          p_event_type: "PAYMENT_SUCCESS_WEBHOOK",
          p_payment_status: "SUCCESS",
          p_payment_amount: expectedAmount,
          p_currency: payment.currency,
          p_payment_method: paymentMethod,
          p_payment_message: successfulPayment?.payment_message || "Transaction verified",
          p_paid_at: paymentTime,
          p_raw_payload: successfulPayment || { order_id: payment.merchant_order_id, source: "verification_api" },
        }
      );

      if (rpcError) {
        console.error("Atomic payment update failed in verification:", rpcError);
        return NextResponse.json(
          { success: false, error: "Database transaction failed." },
          { status: 500 }
        );
      }

      const isReviewRequired =
        rpcResult?.status === "payment_received_review_required" ||
        order.status === "payment_received_review_required";

      let orderDetails: any = null;
      try {
        const { data: details } = await adminClient.rpc("fn_get_order_by_tracking_token", {
          p_tracking_token: order.tracking_token,
        });
        orderDetails = details;
      } catch (e) {
        console.warn("Failed to fetch order details for freshly confirmed order:", e);
      }

      return NextResponse.json({
        success: true,
        status: isReviewRequired ? "REVIEW_REQUIRED" : "PAID",
        orderId: order.id,
        orderToken: order.order_token,
        trackingToken: order.tracking_token,
        merchantOrderId: payment.merchant_order_id,
        cfOrderId: payment.cf_order_id,
        amount: payment.amount,
        currency: payment.currency,
        customerName: order.customer_name,
        alreadyConfirmed: rpcResult?.status === "already_confirmed",
        orderDetails,
        message: isReviewRequired
          ? "Payment received after inventory release; queued for manager review."
          : "Payment confirmed.",
      });
    }

    // 5. Payment not yet successful. Check whether Cashfree order session is terminal or active.
    const latestAttempt = Array.isArray(cfPayments) && cfPayments.length > 0 ? cfPayments[0] : null;

    // Check if Cashfree reports the order as EXPIRED or TERMINATED
    const isOrderTerminal =
      cfOrder.order_status === "EXPIRED" || cfOrder.order_status === "TERMINATED";

    if (isOrderTerminal) {
      // The Cashfree order has reached terminal expiry.
      // Now, and ONLY now, cancel the order and release inventory.
      await adminClient
        .from("payments")
        .update({
          payment_status: "CANCELLED",
          cf_payment_id: latestAttempt?.cf_payment_id != null ? String(latestAttempt.cf_payment_id) : null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", payment.id);

      await adminClient
        .from("orders")
        .update({
          status: "cancelled",
          cancelled_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", order.id);

      // Release inventory reservation back to stock (idempotent, exactly once)
      try {
        await adminClient.rpc("fn_release_stock_reservation", {
          p_outlet_id: order.outlet_id,
          p_order_id: order.id,
        });
      } catch (rpcErr) {
        console.warn("Stock release RPC error during verification:", rpcErr);
      }

      return NextResponse.json({
        success: false,
        status: "EXPIRED",
        canRetry: false,
        orderId: order.id,
        message: "Your payment was unsuccessful. Please try again when payment services are available.",
      });
    }

    // 6. If Cashfree order is still ACTIVE:
    // A failed or user-dropped transaction attempt does NOT terminate the order session!
    // Customer can retry payment. Keep order 'pending_payment' and held inventory intact.
    if (latestAttempt?.payment_status === "FAILED" || latestAttempt?.payment_status === "USER_DROPPED") {
      const isUserDropped = latestAttempt.payment_status === "USER_DROPPED";
      return NextResponse.json({
        success: true,
        status: isUserDropped ? "USER_DROPPED" : "ATTEMPT_FAILED",
        canRetry: true,
        orderId: order.id,
        orderToken: order.order_token,
        trackingToken: order.tracking_token,
        merchantOrderId: payment.merchant_order_id,
        message: isUserDropped
          ? "Your payment was cancelled."
          : "Your payment was unsuccessful. Please try again when payment services are available.",
      });
    }

    // 7. Order is active and payment is pending
    return NextResponse.json({
      success: true,
      status: "PENDING",
      canRetry: true,
      orderId: order.id,
      orderToken: order.order_token,
      trackingToken: order.tracking_token,
      merchantOrderId: payment.merchant_order_id,
      message: "We are checking your payment status. Please do not make another payment until your status is confirmed.",
    });
  } catch (err: any) {
    console.warn("Payment verification check failed:", err?.message);
    return NextResponse.json({
      success: true,
      status: payment.payment_status === "SUCCESS" ? "PAID" : "PENDING",
      canRetry: true,
      orderId: order.id,
      orderToken: order.order_token,
      trackingToken: order.tracking_token,
      merchantOrderId: payment.merchant_order_id,
      message: "We are checking your payment status. Please do not make another payment until your status is confirmed.",
    });
  }
}
