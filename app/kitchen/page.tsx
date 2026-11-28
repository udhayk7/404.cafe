// ============================================================================
// 404.cafe — Kitchen Operational Display Page
// Server Component: Enforces staff role authorization, fetches authoritative
// database state, and renders the tactile Kitchen Board.
// ============================================================================

import { redirect } from "next/navigation";
import { verifyKitchenStaff } from "@/lib/kitchen/auth";
import {
  getKitchenSettings,
  getKitchenSummaryCounts,
  getKitchenOrders,
} from "@/lib/kitchen/db-service";
import { KitchenBoardClient } from "@/components/kitchen/KitchenBoardClient";

export const dynamic = "force-dynamic";

export default async function KitchenDashboardPage() {
  const staff = await verifyKitchenStaff();

  // If unauthenticated and running in real auth mode, redirect to staff login
  if (!staff) {
    redirect("/admin/login?next=/kitchen");
  }

  const outletId = staff.outletId;

  // 1. Fetch Store Settings for Kitchen Rush & Wait Times
  const kitchenSettings = await getKitchenSettings(outletId);

  // 2. Fetch Database-Backed Summary Counts
  const counts = await getKitchenSummaryCounts(outletId);

  // 3. Fetch Active Operational Orders
  const initialOrders = await getKitchenOrders(outletId, "active");

  const outletName = kitchenSettings?.storeName
    ? `${kitchenSettings.storeName} — Central Diner`
    : "404.cafe — Central Diner";

  return (
    <KitchenBoardClient
      initialOrders={initialOrders}
      initialCounts={counts}
      initialSettings={kitchenSettings}
      outletName={outletName}
      outletId={outletId}
      staffName={staff.fullName}
      staffRole={staff.role}
    />
  );
}
