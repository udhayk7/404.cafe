import { InventoryDashboardClient } from "@/components/admin/inventory/InventoryDashboardClient";

export const metadata = {
  title: "Inventory & Stock Management | 404 Diner Admin",
  description:
    "Track raw material inventory, stock levels, restocking receipts, adjustments, wastage, and checkout reservations.",
};

export default function AdminInventoryPage() {
  return <InventoryDashboardClient />;
}
