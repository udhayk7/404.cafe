import { cn } from "@/lib/utils";

export type OrderStatusType =
  | "new"
  | "placed"
  | "accepted"
  | "preparing"
  | "ready"
  | "completed"
  | "cancelled"
  | "pending_payment"
  | "payment_received_review_required";

interface StatusBadgeProps {
  status: OrderStatusType | string;
  className?: string;
  size?: "sm" | "md";
}

export function StatusBadge({
  status,
  className,
  size = "md",
}: StatusBadgeProps) {
  const normalized = status.toLowerCase();

  const configs: Record<
    string,
    { label: string; bg: string; text: string; dot: string; border: string }
  > = {
    new: {
      label: "Order Placed",
      bg: "bg-amber-50",
      text: "text-amber-800",
      dot: "bg-amber-500",
      border: "border-amber-200",
    },
    placed: {
      label: "Order Placed",
      bg: "bg-amber-50",
      text: "text-amber-800",
      dot: "bg-amber-500",
      border: "border-amber-200",
    },
    accepted: {
      label: "Order Accepted",
      bg: "bg-orange-50",
      text: "text-orange-800",
      dot: "bg-orange-500",
      border: "border-orange-200",
    },
    preparing: {
      label: "On the Flat-Top",
      bg: "bg-blue-50",
      text: "text-blue-800",
      dot: "bg-blue-500 animate-pulse",
      border: "border-blue-200",
    },
    ready: {
      label: "Ready for Pickup",
      bg: "bg-green-50",
      text: "text-green-800",
      dot: "bg-green-600",
      border: "border-green-200",
    },
    completed: {
      label: "Completed",
      bg: "bg-diner-cream-200",
      text: "text-diner-espresso-700",
      dot: "bg-diner-espresso-500",
      border: "border-diner-cream-300",
    },
    cancelled: {
      label: "Cancelled",
      bg: "bg-red-50",
      text: "text-red-700",
      dot: "bg-red-500",
      border: "border-red-200",
    },
    pending_payment: {
      label: "Pending Pay",
      bg: "bg-gray-50",
      text: "text-gray-700",
      dot: "bg-gray-400",
      border: "border-gray-200",
    },
    payment_received_review_required: {
      label: "Manager Review",
      bg: "bg-amber-50",
      text: "text-amber-900",
      dot: "bg-amber-600 animate-pulse",
      border: "border-amber-300",
    },
  };

  const config = configs[normalized] || {
    label: status,
    bg: "bg-diner-cream-200",
    text: "text-diner-espresso-800",
    dot: "bg-diner-espresso-500",
    border: "border-diner-cream-300",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 font-semibold rounded-full border",
        config.bg,
        config.text,
        config.border,
        size === "sm" ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs",
        className
      )}
    >
      <span className={cn("w-1.5 h-1.5 rounded-full shrink-0", config.dot)} />
      {config.label}
    </span>
  );
}

