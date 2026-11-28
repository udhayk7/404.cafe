import { Metadata } from "next";
import { AnalyticsDashboardClient } from "@/components/admin/analytics/AnalyticsDashboardClient";
import { getAuthenticatedStaff } from "@/lib/supabase/auth-guard";

export const metadata: Metadata = {
  title: "Analytics & Reporting | 404.cafe Admin",
  description: "Sales trends, best sellers, order volume, and operating margin analytics.",
};

export default async function AdminAnalyticsPage() {
  let isOwner = true;
  try {
    const staff = await getAuthenticatedStaff();
    if (staff) {
      isOwner = staff.role === "owner";
    }
  } catch {
    // Non-blocking fallback for dev preview
  }

  return <AnalyticsDashboardClient initialIsOwner={isOwner} />;
}
