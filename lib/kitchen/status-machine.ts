// ============================================================================
// 404.cafe — Kitchen Operational Status State Machine
// ============================================================================

import type { OrderStatus } from "@/types/database";

export interface StatusActionConfig {
  label: string;
  nextStatus: OrderStatus;
  buttonColor: string;
  badgeColor: string;
  columnTitle: string;
  columnStep: string;
}

export const KITCHEN_ACTION_CONFIG: Partial<Record<OrderStatus, StatusActionConfig>> = {
  placed: {
    label: "Accept Order",
    nextStatus: "accepted",
    buttonColor: "bg-[#8B1E1E] hover:bg-[#6E1616] text-white",
    badgeColor: "bg-amber-100 text-amber-900 border-amber-300",
    columnTitle: "Incoming / New",
    columnStep: "1. Incoming",
  },
  accepted: {
    label: "Start Cooking",
    nextStatus: "preparing",
    buttonColor: "bg-[#D97706] hover:bg-[#B45309] text-white",
    badgeColor: "bg-blue-100 text-blue-900 border-blue-300",
    columnTitle: "Accepted / Queued",
    columnStep: "2. Queued",
  },
  preparing: {
    label: "Mark as Ready",
    nextStatus: "ready",
    buttonColor: "bg-[#15803D] hover:bg-[#166534] text-white",
    badgeColor: "bg-orange-100 text-orange-900 border-orange-300",
    columnTitle: "On Flat-Top / Cooking",
    columnStep: "3. Flat-Top",
  },
  ready: {
    label: "Complete / Handover",
    nextStatus: "completed",
    buttonColor: "bg-[#2A1A17] hover:bg-[#3D2521] text-white",
    badgeColor: "bg-green-100 text-green-900 border-green-300",
    columnTitle: "Ready for Pickup",
    columnStep: "4. Ready Call",
  },
};

/**
 * Validates whether transitioning an order from currentStatus to requestedStatus is valid.
 * Strictly prevents illegal, skipped, or backward transitions.
 */
export function validateKitchenTransition(
  currentStatus: OrderStatus,
  requestedStatus: OrderStatus
): { valid: boolean; error?: string } {
  // 1. Prohibited statuses on the active kitchen board
  if (currentStatus === "pending_payment") {
    return {
      valid: false,
      error: "Unpaid order in 'pending_payment' cannot be transitioned by the kitchen.",
    };
  }

  if (currentStatus === "payment_received_review_required") {
    return {
      valid: false,
      error: "Orders in 'payment_received_review_required' require manager resolution before kitchen processing.",
    };
  }

  if (currentStatus === "cancelled" || currentStatus === "refunded") {
    return {
      valid: false,
      error: `Order is already in terminal state '${currentStatus}'.`,
    };
  }

  if (currentStatus === "completed") {
    return {
      valid: false,
      error: "Order is already completed and cannot be transitioned further.",
    };
  }

  // 2. Allow cancellation from operational states (placed, accepted, preparing)
  if (requestedStatus === "cancelled") {
    if (["placed", "accepted", "preparing"].includes(currentStatus)) {
      return { valid: true };
    }
    return {
      valid: false,
      error: `Cannot cancel order from status '${currentStatus}'.`,
    };
  }

  // 3. Expected forward progression
  const expectedNext = KITCHEN_ACTION_CONFIG[currentStatus]?.nextStatus;
  if (requestedStatus === expectedNext) {
    return { valid: true };
  }

  return {
    valid: false,
    error: `Invalid transition: cannot move order directly from '${currentStatus}' to '${requestedStatus}'. Expected next status is '${expectedNext}'.`,
  };
}
