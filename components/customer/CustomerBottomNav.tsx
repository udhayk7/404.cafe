"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, ShoppingBag, ReceiptText } from "lucide-react";
import { cn } from "@/lib/utils";
import { useCart } from "@/lib/cart/cart-context";

function BurgerNavIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4 10.5h16a1 1 0 0 0 .9-1.4C19.7 5.2 16.2 3.5 12 3.5S4.3 5.2 3.1 9.1a1 1 0 0 0 .9 1.4z" />
      <path d="M4.5 13.5h15" />
      <path d="M4.5 16h15" />
      <path d="M5.5 19.5h13a2 2 0 0 0 2-2v-.5H3.5v.5a2 2 0 0 0 2 2z" />
    </svg>
  );
}

interface CustomerBottomNavProps {
  cartItemCount?: number;
}

export function CustomerBottomNav({ cartItemCount }: CustomerBottomNavProps) {
  const pathname = usePathname();
  const { totalItems, isLoaded } = useCart();

  const effectiveCount =
    cartItemCount !== undefined ? cartItemCount : isLoaded ? totalItems : 0;

  const navItems = [
    { href: "/", label: "Home", icon: Home },
    { href: "/menu", label: "Menu", icon: BurgerNavIcon },
    {
      href: "/cart",
      label: "Cart",
      icon: ShoppingBag,
      badge: effectiveCount > 0 ? effectiveCount : undefined,
    },
    { href: "/track", label: "Track", icon: ReceiptText },
  ];

  return (
    <nav
      className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-[#FAF4EA]/95 backdrop-blur-md border-t border-[#E8DEC8] shadow-[0_-4px_20px_rgba(42,26,23,0.08)] px-4 py-2"
      aria-label="Mobile Navigation"
    >
      <div className="grid grid-cols-4 max-w-sm mx-auto items-center gap-1">
        {navItems.map((item) => {
          const isActive =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "relative flex flex-col items-center justify-center py-1.5 px-2 rounded-2xl transition-all",
                isActive
                  ? "bg-[#F9E8E8] text-diner-burgundy-600 font-bold"
                  : "text-diner-espresso-800 hover:text-diner-burgundy-600"
              )}
            >
              <div className="relative">
                <Icon
                  className={cn(
                    "w-5 h-5 transition-transform stroke-[2.2]",
                    isActive && "scale-105"
                  )}
                />
                {item.badge !== undefined && (
                  <span className="absolute -top-1.5 -right-2.5 flex items-center justify-center min-w-4 h-4 px-1 rounded-full bg-diner-burgundy-600 text-white font-bold text-[9px] shadow-sm">
                    {item.badge}
                  </span>
                )}
              </div>
              <span className="text-[11px] mt-1 font-semibold tracking-tight leading-none">
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
