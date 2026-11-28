import { Metadata } from "next";
import { ExpenseLedgerClient } from "@/components/admin/expenses/ExpenseLedgerClient";
import { getAuthenticatedStaff } from "@/lib/supabase/auth-guard";

export const metadata: Metadata = {
  title: "Operating Expenses | 404.cafe Admin",
  description: "Log and audit store operating expenses, generator fuel, and supplies.",
};

export default async function AdminExpensesPage() {
  let isOwner = true;
  try {
    const staff = await getAuthenticatedStaff();
    if (staff) {
      isOwner = staff.role === "owner";
    }
  } catch {
    // Non-blocking fallback for dev preview
  }

  return <ExpenseLedgerClient isOwner={isOwner} />;
}
