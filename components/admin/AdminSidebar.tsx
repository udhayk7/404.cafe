"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  ChefHat,
  ShoppingBag,
  Package,
  MoreHorizontal,
  UtensilsCrossed,
  BarChart3,
  Receipt,
  Settings,
  ChevronDown,
  ChevronRight,
  ShieldCheck,
  ShieldAlert,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface AdminSidebarProps {
  staffRole?: "owner" | "manager" | "kitchen_staff";
  staffName?: string;
}

export function AdminSidebar({
  staffRole = "owner",
  staffName = "Owner / Admin",
}: AdminSidebarProps) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(true);
  const isManager = staffRole === "manager";

  const mainNav = [
    { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
    { href: "/kitchen", label: "Kitchen Display", icon: ChefHat },
    { href: "/admin/orders", label: "Orders Ledger", icon: ShoppingBag },
    { href: "/admin/inventory", label: "Inventory & BOM", icon: Package },
  ];

  const moreNav = [
    { href: "/admin/menu", label: "Menu Management", icon: UtensilsCrossed },
    { href: "/admin/analytics", label: "Analytics & Sales", icon: BarChart3 },
    { href: "/admin/expenses", label: "Operating Expenses", icon: Receipt },
    { href: "/admin/settings", label: "Store Settings", icon: Settings },
  ];

  const isMoreActive = moreNav.some((item) => pathname.startsWith(item.href));

  return (
    <aside className="hidden md:flex flex-col w-64 bg-white border-r border-diner-cream-300 min-h-[calc(100vh-4rem)] p-4 shrink-0">
      <div className="space-y-1">
        <p className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-diner-espresso-400">
          Core Operations
        </p>
        {mainNav.map((item) => {
          const isActive =
            item.href === "/admin"
              ? pathname === "/admin"
              : pathname.startsWith(item.href);
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all",
                isActive
                  ? "bg-diner-burgundy-600 text-white shadow-sm"
                  : "text-diner-espresso-700 hover:bg-diner-cream-100 hover:text-diner-burgundy-600"
              )}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>

      {/* More Section (Collapsible Sub-Menu) */}
      <div className="mt-6 space-y-1">
        <button
          type="button"
          onClick={() => setMoreOpen(!moreOpen)}
          className={cn(
            "w-full flex items-center justify-between px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider transition-colors",
            isMoreActive ? "text-diner-burgundy-600 font-extrabold" : "text-diner-espresso-400 hover:text-diner-espresso-700"
          )}
        >
          <span>More Management</span>
          {moreOpen ? (
            <ChevronDown className="w-3.5 h-3.5" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5" />
          )}
        </button>

        {moreOpen && (
          <div className="pl-1 pt-1 space-y-1">
            {moreNav.map((item) => {
              const isActive = pathname.startsWith(item.href);
              const Icon = item.icon;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all",
                    isActive
                      ? "bg-diner-cream-200 text-diner-burgundy-700 font-bold border border-diner-cream-300"
                      : "text-diner-espresso-600 hover:bg-diner-cream-100 hover:text-diner-espresso-900"
                  )}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      {/* Role Indicator in Sidebar Footer */}
      <div className="mt-auto pt-6">
        <div
          className={cn(
            "p-3 rounded-xl border text-[11px]",
            isManager
              ? "bg-amber-50 border-amber-200 text-amber-900"
              : "bg-diner-cream-50 border-diner-cream-300 text-diner-espresso-600"
          )}
        >
          <div className="flex items-center gap-1.5 font-bold mb-1">
            {isManager ? (
              <>
                <ShieldAlert className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                <span className="text-amber-900">Manager Access</span>
              </>
            ) : (
              <>
                <ShieldCheck className="w-3.5 h-3.5 text-diner-burgundy-600 shrink-0" />
                <span className="text-diner-espresso-900">Owner Access</span>
              </>
            )}
          </div>
          <p className="leading-tight text-[10.5px]">
            {isManager
              ? "Daily orders, stock movements & menu availability. Financial ledgers restricted."
              : "Full administrative controls across financials, COGS, expenses, and pricing."}
          </p>
        </div>
      </div>
    </aside>
  );
}
