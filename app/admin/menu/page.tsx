import { Metadata } from "next";
import { MenuManagementDashboard } from "@/components/admin/menu/MenuManagementDashboard";
import { getAuthenticatedStaff } from "@/lib/supabase/auth-guard";

export const metadata: Metadata = {
  title: "Menu Management | 404.cafe Admin",
  description: "Manage menu categories, products, variants, and customisation groups.",
};

export default async function AdminMenuPage() {
  let initialRole: "owner" | "manager" = "owner";
  try {
    const staff = await getAuthenticatedStaff();
    if (staff?.role === "manager") {
      initialRole = "manager";
    }
  } catch {
    // Non-blocking fallback for local preview environments
  }

  const isProduction = process.env.NODE_ENV === "production";

  return <MenuManagementDashboard initialRole={initialRole} isProduction={isProduction} />;
}
