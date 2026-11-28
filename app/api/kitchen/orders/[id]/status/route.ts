// ============================================================================
// 404.cafe — Kitchen Order Status Transition Endpoint
// POST /api/kitchen/orders/[id]/status
// Validates staff role, state machine rules, and updates order status
// ============================================================================

import { NextRequest, NextResponse } from "next/server";
import { verifyKitchenStaff } from "@/lib/kitchen/auth";
import { validateKitchenTransition } from "@/lib/kitchen/status-machine";
import {
  advanceOrderStatusDb,
  getKitchenOrders,
  checkOrderCapturedPaymentDb,
  releaseStockReservationDb,
} from "@/lib/kitchen/db-service";
import type { OrderStatus } from "@/types/database";

export const dynamic = "force-dynamic";

const PERMITTED_TARGET_STATUSES = ["accepted", "preparing", "ready", "completed", "cancelled"] as const;
type PermittedTargetStatus = typeof PERMITTED_TARGET_STATUSES[number];

function validateTransitionPayload(body: any): {
  valid: boolean;
  nextStatus?: PermittedTargetStatus;
  error?: string;
} {
  if (!body || typeof body !== "object") {
    return { valid: false, error: "Invalid JSON request body." };
  }

  const { nextStatus } = body;
  if (
    !nextStatus ||
    typeof nextStatus !== "string" ||
    !PERMITTED_TARGET_STATUSES.includes(nextStatus as any)
  ) {
    return {
      valid: false,
      error: `Invalid target status. Permitted statuses: ${PERMITTED_TARGET_STATUSES.join(", ")}.`,
    };
  }

  return { valid: true, nextStatus: nextStatus as PermittedTargetStatus };
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const staff = await verifyKitchenStaff(request);
    if (!staff) {
      return NextResponse.json(
        { error: "Authentication required. Please log in with a staff account.", code: "UNAUTHORIZED" },
        { status: 401 }
      );
    }

    const { id } = await context.params;
    if (!id) {
      return NextResponse.json({ error: "Order ID is required.", code: "INVALID_REQUEST" }, { status: 400 });
    }

    let body: any;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body.", code: "INVALID_BODY" }, { status: 400 });
    }

    const parseResult = validateTransitionPayload(body);
    if (!parseResult.valid || !parseResult.nextStatus) {
      return NextResponse.json(
        {
          error: parseResult.error || "Invalid transition payload.",
          code: "VALIDATION_ERROR",
        },
        { status: 400 }
      );
    }

    const { nextStatus } = parseResult;

    // Restrict cancellation of paid customer orders to management roles (owner, manager)
    if (nextStatus === "cancelled" && staff.role === "kitchen_staff") {
      return NextResponse.json(
        {
          error: "Line cooks cannot cancel paid customer orders. Management authorization (manager or owner) is required to process cancellations.",
          code: "FORBIDDEN_CANCELLATION",
        },
        { status: 403 }
      );
    }

    // 1. Fetch current order state
    const allOrders = await getKitchenOrders(staff.outletId, "all");
    const order = allOrders.find((o) => o.id === id);

    if (!order) {
      return NextResponse.json({ error: "Order not found.", code: "NOT_FOUND" }, { status: 404 });
    }

    const currentStatus = order.status as OrderStatus;

    // 2. Validate state machine transition rules
    const validation = validateKitchenTransition(currentStatus, nextStatus);
    if (!validation.valid) {
      return NextResponse.json(
        {
          error: validation.error || `Cannot transition order from '${currentStatus}' to '${nextStatus}'.`,
          code: "INVALID_TRANSITION",
          currentStatus,
          requestedStatus: nextStatus,
        },
        { status: 400 }
      );
    }

    // 3. Perform atomic update in PostgreSQL
    const updatedOrder = await advanceOrderStatusDb(id, nextStatus);

    if (!updatedOrder) {
      return NextResponse.json(
        { error: "Failed to update order status.", code: "UPDATE_FAILED" },
        { status: 500 }
      );
    }

    // 4. Handle cancellation-specific invariants
    const isCancelled = nextStatus === "cancelled";
    let refundRequired = false;

    if (isCancelled) {
      // 4a. Guarantee inventory release is executed idempotently
      await releaseStockReservationDb(staff.outletId, id);

      // 4b. Check if payment was captured
      refundRequired = await checkOrderCapturedPaymentDb(id);

      // (Note: Database trigger trg_order_cancellation_handler is the single authoritative
      // creator of the management notification, with database-backed idempotency on reference_id = id.)
    }

    return NextResponse.json({
      success: true,
      message: isCancelled
        ? refundRequired
          ? `Order ${order.orderToken} cancelled. Payment remains captured and queued for manager refund review.`
          : `Order ${order.orderToken} cancelled. Stock reservations released.`
        : `Order ${order.orderToken} successfully transitioned to '${nextStatus}'.`,
      order: updatedOrder,
      refundRequired,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    console.error("Unhandled error in POST /api/kitchen/orders/[id]/status:", err);
    return NextResponse.json({ error: message, code: "SERVER_ERROR" }, { status: 500 });
  }
}
