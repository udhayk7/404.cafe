import { AdminHeader } from "@/components/admin/AdminHeader";
import { AdminSidebar } from "@/components/admin/AdminSidebar";
import { AdminBottomNav } from "@/components/admin/AdminBottomNav";
import { getAuthenticatedStaff } from "@/lib/supabase/auth-guard";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  let staffRole: "owner" | "manager" | "kitchen_staff" = "owner";
  let staffName = "Owner / Admin";

  try {
    const staff = await getAuthenticatedStaff();
    if (staff && staff.role !== "customer") {
      staffRole = staff.role;
      staffName = staff.profile?.full_name || (staff.role === "manager" ? "Shift Manager" : "Owner / Admin");
    }
  } catch {
    // Non-blocking fallback for dev preview
  }

  return (
    <div className="min-h-screen bg-diner-cream-100 flex flex-col">
      <AdminHeader staffRole={staffRole} staffName={staffName} />
      <div className="flex-1 flex">
        <AdminSidebar staffRole={staffRole} staffName={staffName} />
        <main className="flex-1 p-4 md:p-8 max-w-7xl pb-24 md:pb-12 overflow-x-hidden">
          {children}
        </main>
      </div>
      <AdminBottomNav staffRole={staffRole} />
    </div>
  );
}
