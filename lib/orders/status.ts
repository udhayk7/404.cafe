// ============================================================================
// 404.cafe — Order Status & Wait-Time Utilities (Stage 6)
// ============================================================================

import type { OrderStatus } from "@/types/database";

export interface WaitTimeDisplay {
  title: string;
  subtitle: string | null;
  isEstimateDerived: boolean;
}

export interface WaitTimeInput {
  status: OrderStatus;
  order_token?: string | null;
  estimated_ready_at?: string | null;
  estimated_prep_time_minutes?: number | null;
}

/**
 * Calculates user-facing wait time and status messaging.
 * Strict Operational Rule: Never fabricates kitchen wait times or preparation durations.
 *
 * 1. If estimated_ready_at exists in DB, calculates remaining minutes from target timestamp.
 * 2. If a reliable database-derived estimate exists (e.g. estimated_prep_time_minutes from BOM/recipes), displays it.
 * 3. If neither exists, displays meaningful textual status without invented numerical estimates.
 * 4. Preserves authoritative ready and completed messages.
 */
export function calculateWaitTimeDisplay(
  order: WaitTimeInput | null,
  nowMs: number = Date.now()
): WaitTimeDisplay {
  if (!order) {
    return { title: "Retrieving status...", subtitle: null, isEstimateDerived: false };
  }

  if (order.status === "ready") {
    return {
      title: "Ready for Pickup!",
      subtitle: order.order_token
        ? `Please present token ${order.order_token} at the counter`
        : "Please present your token at the counter",
      isEstimateDerived: false,
    };
  }

  if (order.status === "completed") {
    return {
      title: "Order Completed",
      subtitle: "Hope you enjoyed your smashburger & diner brew!",
      isEstimateDerived: false,
    };
  }

  if (order.status === "cancelled") {
    return {
      title: "Order Cancelled",
      subtitle: "This order was cancelled. Reservations released.",
      isEstimateDerived: false,
    };
  }

  if (order.status === "payment_received_review_required") {
    return {
      title: "Staff Review in Progress",
      subtitle: "Payment received. Counter staff is verifying fresh stock.",
      isEstimateDerived: false,
    };
  }

  // 1. If estimated_ready_at exists in DB, calculate and display remaining time
  if (order.estimated_ready_at) {
    const readyTime = new Date(order.estimated_ready_at).getTime();
    if (!isNaN(readyTime)) {
      const diffMinutes = Math.max(1, Math.round((readyTime - nowMs) / 60000));
      return {
        title: `Ready in ~${diffMinutes} mins`,
        subtitle: "Target ready time based on kitchen schedule",
        isEstimateDerived: true,
      };
    }
  }

  // 2. If reliable database-derived estimate exists (e.g. estimated_prep_time_minutes from BOM recipes)
  if (
    typeof order.estimated_prep_time_minutes === "number" &&
    order.estimated_prep_time_minutes > 0
  ) {
    return {
      title: `Est. prep ~${order.estimated_prep_time_minutes} mins`,
      subtitle: "Standard prep duration for this order configuration",
      isEstimateDerived: true,
    };
  }

  // 3. Meaningful textual status without numerical estimates (zero fabricated numbers)
  switch (order.status) {
    case "placed":
      return {
        title: "Order Received",
        subtitle: "Ticket queued for kitchen acceptance",
        isEstimateDerived: false,
      };
    case "accepted":
      return {
        title: "Order Accepted",
        subtitle: "Grill team confirmed ticket; prepping ingredients",
        isEstimateDerived: false,
      };
    case "preparing":
      return {
        title: "Cooking on Flat-Top",
        subtitle: "Smashed fresh to order on our chrome grill",
        isEstimateDerived: false,
      };
    case "pending_payment":
      return {
        title: "Awaiting Payment",
        subtitle: "Payment settlement in progress",
        isEstimateDerived: false,
      };
    default:
      return {
        title: "In Progress",
        subtitle: "Ticket is being processed by the diner kitchen",
        isEstimateDerived: false,
      };
  }
}

/**
 * Maps order status to 5-stage stepper step index.
 * Step 0: placed
 * Step 1: accepted
 * Step 2: preparing
 * Step 3: ready
 * Step 4: completed
 * -1: pending_payment
 */
export function getStepIndex(status: OrderStatus): number {
  switch (status) {
    case "pending_payment":
      return -1;
    case "placed":
      return 0;
    case "accepted":
      return 1;
    case "preparing":
      return 2;
    case "ready":
      return 3;
    case "completed":
      return 4;
    case "cancelled":
    case "payment_received_review_required":
    default:
      return 0;
  }
}
