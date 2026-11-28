"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Menu, ChevronLeft, ShoppingCart, User } from "lucide-react";
import { BrandLogo } from "@/components/shared/BrandLogo";
import { DinerAwning } from "@/components/shared/DinerAwning";
import { useCart } from "@/lib/cart/cart-context";

interface CustomerHeaderProps {
  cartItemCount?: number;
}

export function CustomerHeader({ cartItemCount }: CustomerHeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  const isHome = pathname === "/";
  const { totalItems, isLoaded } = useCart();

  const effectiveCount =
    cartItemCount !== undefined ? cartItemCount : isLoaded ? totalItems : 0;

  return (
    <header className="sticky top-0 z-40 w-full bg-[#FBF6EE] border-b border-[#E8DEC8] shadow-sm overflow-hidden">
      {/* Top Scalloped Red-and-Cream Diner Awning */}
      <DinerAwning />

      <div className="w-full max-w-4xl mx-auto px-3 sm:px-4 py-2 flex items-center justify-between">
        {/* Left Action: Hamburger on Home, Back arrow on subpages */}
        <div className="w-14 sm:w-16 flex items-center justify-start shrink-0">
          {isHome ? (
            <Link
              href="/menu"
              className="p-1 text-diner-espresso-800 hover:text-diner-burgundy-600 transition-colors"
              aria-label="Open Menu Navigation"
            >
              <Menu className="w-6 h-6 stroke-[2.2]" />
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => router.back()}
              className="p-1 text-diner-espresso-800 hover:text-diner-burgundy-600 transition-colors"
              aria-label="Go Back"
            >
              <ChevronLeft className="w-6 h-6 stroke-[2.5]" />
            </button>
          )}
        </div>

        {/* Center: Brand Logo */}
        <div className="flex-1 flex justify-center min-w-0 px-1">
          <BrandLogo variant="header" showTagline={isHome} />
        </div>

        {/* Right Actions: User & Cart with Live Red Badge */}
        <div className="w-14 sm:w-16 flex items-center justify-end gap-1.5 sm:gap-2 shrink-0">
          {isHome && (
            <Link
              href="/admin"
              className="p-1 text-diner-espresso-800 hover:text-diner-burgundy-600 transition-colors"
              title="Staff Portal"
              aria-label="Staff Account"
            >
              <User className="w-5 h-5 stroke-[2.2]" />
            </Link>
          )}

          <Link
            href="/cart"
            className="relative p-1 text-diner-espresso-800 hover:text-diner-burgundy-600 transition-colors"
            aria-label="Shopping Cart"
          >
            <ShoppingCart className="w-5 h-5 stroke-[2.2]" />
            {effectiveCount > 0 && (
              <span className="absolute -top-1 -right-1.5 min-w-4 h-4 px-1 rounded-full bg-diner-burgundy-600 text-white font-bold text-[10px] flex items-center justify-center shadow-sm">
                {effectiveCount}
              </span>
            )}
          </Link>
        </div>
      </div>
    </header>
  );
}
