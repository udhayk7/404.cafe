"use client";

import Link from "next/link";
import { BrandLogo } from "@/components/shared/BrandLogo";
import { Store, LogOut, Shield } from "lucide-react";
import { signOutAction } from "@/actions/auth";

interface AdminHeaderProps {
  staffRole?: "owner" | "manager" | "kitchen_staff";
  staffName?: string;
}

export function AdminHeader({
  staffRole = "owner",
  staffName = "Owner / Admin",
}: AdminHeaderProps) {
  const isManager = staffRole === "manager";
  const initials = staffName
    .split(" ")
    .filter(Boolean)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase() || (isManager ? "SM" : "OA");

  const roleLabel = isManager ? "Shift Manager" : "Owner / Admin";

  return (
    <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-md border-b border-diner-cream-300 px-4 md:px-8 flex items-center justify-between">
      <div className="flex items-center gap-3">
        <BrandLogo variant="admin" href="/admin" />
      </div>

      <div className="flex items-center gap-3">
        {/* View Customer Website Link */}
        <Link
          href="/"
          target="_blank"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-diner-espresso-700 bg-diner-cream-100 border border-diner-cream-300 hover:bg-diner-cream-200 transition-colors"
        >
          <Store className="w-3.5 h-3.5 text-diner-burgundy-600" />
          <span className="hidden sm:inline">View Customer Store</span>
        </Link>

        {/* Staff Profile Indicator & Sign Out */}
        <div className="flex items-center gap-2 pl-2 border-l border-diner-cream-300">
          <div
            className={`w-8 h-8 rounded-full text-diner-cream-50 flex items-center justify-center font-bold text-xs shadow-sm ${
              isManager ? "bg-amber-700" : "bg-diner-burgundy-600"
            }`}
          >
            {initials}
          </div>
          <div className="hidden sm:block text-left text-xs leading-tight">
            <p className="font-bold text-diner-espresso-900 flex items-center gap-1">
              <span>{staffName}</span>
              {isManager && (
                <span className="px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 text-[9px] font-bold">
                  Manager
                </span>
              )}
            </p>
            <p className="text-[10px] text-diner-espresso-500">404 Central Outlet</p>
          </div>

          <form action={signOutAction} className="ml-1">
            <button
              type="submit"
              title="Sign Out of Portal"
              aria-label="Sign Out"
              className="p-1.5 text-diner-espresso-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
