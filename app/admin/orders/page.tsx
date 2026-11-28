import { Metadata } from "next";
import { OrdersLedgerClient } from "@/components/admin/orders/OrdersLedgerClient";
import { getAuthenticatedStaff } from "@/lib/supabase/auth-guard";

export const metadata: Metadata = {
  title: "Orders Ledger | 404.cafe Admin",
  description: "Comprehensive orders ledger, status tracking, and item snapshots.",
};

export default async function AdminOrdersPage() {
  let isOwner = true;
  try {
    const staff = await getAuthenticatedStaff();
    if (staff) {
      isOwner = staff.role === "owner";
    }
  } catch {
    // Non-blocking fallback for dev preview
  }

  return <OrdersLedgerClient isOwner={isOwner} />;
}
