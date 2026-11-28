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
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface AdminBottomNavProps {
  staffRole?: "owner" | "manager" | "kitchen_staff";
}

export function AdminBottomNav({ staffRole = "owner" }: AdminBottomNavProps) {
  const pathname = usePathname();
  const [moreDrawerOpen, setMoreDrawerOpen] = useState(false);

  const mainNav = [
    { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
    { href: "/kitchen", label: "Kitchen", icon: ChefHat },
    { href: "/admin/orders", label: "Orders", icon: ShoppingBag },
    { href: "/admin/inventory", label: "Inventory", icon: Package },
  ];

  const moreItems = [
    { href: "/admin/menu", label: "Menu Management", icon: UtensilsCrossed, desc: "Products, categories & availability" },
    { href: "/admin/analytics", label: "Analytics & Sales", icon: BarChart3, desc: "Sales volume, trends & best sellers" },
    { href: "/admin/expenses", label: "Operating Expenses", icon: Receipt, desc: "Log daily supplies & operational costs" },
    { href: "/admin/settings", label: "Store Settings", icon: Settings, desc: "Hours, rush pauses & store config" },
  ];

  const isMoreActive = moreItems.some((item) => pathname.startsWith(item.href));

  return (
    <>
      {/* Mobile Bottom Navigation Bar */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-diner-cream-300 shadow-[0_-4px_16px_rgba(42,26,23,0.06)] px-2 py-1.5"
        aria-label="Admin Mobile Navigation"
      >
        <div className="grid grid-cols-5 max-w-md mx-auto items-center">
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
                  "flex flex-col items-center justify-center py-1.5 px-1 rounded-xl transition-all",
                  isActive
                    ? "text-diner-burgundy-600 font-bold"
                    : "text-diner-espresso-500 hover:text-diner-espresso-800"
                )}
              >
                <Icon className={cn("w-5 h-5", isActive && "scale-110")} />
                <span className="text-[10px] mt-1 tracking-tight leading-none">
                  {item.label}
                </span>
              </Link>
            );
          })}

          {/* More Action Button */}
          <button
            type="button"
            onClick={() => setMoreDrawerOpen(true)}
            className={cn(
              "flex flex-col items-center justify-center py-1.5 px-1 rounded-xl transition-all",
              isMoreActive || moreDrawerOpen
                ? "text-diner-burgundy-600 font-bold"
                : "text-diner-espresso-500 hover:text-diner-espresso-800"
            )}
          >
            <MoreHorizontal
              className={cn("w-5 h-5", (isMoreActive || moreDrawerOpen) && "scale-110")}
            />
            <span className="text-[10px] mt-1 tracking-tight leading-none">
              More
            </span>
          </button>
        </div>
      </nav>

      {/* Mobile "More" Drawer Modal */}
      {moreDrawerOpen && (
        <div className="md:hidden fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex flex-col justify-end">
          <div className="bg-white rounded-t-3xl border-t border-diner-cream-300 p-5 shadow-2xl max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-diner-cream-200 mb-4">
              <h3 className="font-display font-bold text-base text-diner-espresso-900">
                More Administration
              </h3>
              <button
                type="button"
                onClick={() => setMoreDrawerOpen(false)}
                className="p-1 rounded-full text-diner-espresso-400 hover:text-diner-espresso-800 hover:bg-diner-cream-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2">
              {moreItems.map((item) => {
                const isActive = pathname.startsWith(item.href);
                const Icon = item.icon;

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMoreDrawerOpen(false)}
                    className={cn(
                      "flex items-start gap-3 p-3 rounded-2xl border transition-all",
                      isActive
                        ? "bg-diner-cream-100 border-diner-burgundy-600 text-diner-burgundy-700 shadow-sm"
                        : "bg-white border-diner-cream-200 text-diner-espresso-700 hover:bg-diner-cream-50"
                    )}
                  >
                    <div
                      className={cn(
                        "p-2 rounded-xl mt-0.5",
                        isActive
                          ? "bg-diner-burgundy-600 text-white"
                          : "bg-diner-cream-100 text-diner-espresso-700"
                      )}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="font-display font-bold text-sm leading-tight">
                        {item.label}
                      </p>
                      <p className="text-[11px] text-diner-espresso-500 mt-0.5">
                        {item.desc}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
