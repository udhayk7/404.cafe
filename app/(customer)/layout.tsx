import { CustomerHeader } from "@/components/customer/CustomerHeader";
import { CustomerBottomNav } from "@/components/customer/CustomerBottomNav";
import { CustomerFooter } from "@/components/customer/CustomerFooter";
import { CartProvider } from "@/lib/cart/cart-context";

export default function CustomerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <CartProvider>
      <div className="flex flex-col min-h-screen bg-diner-cream-100">
        <CustomerHeader />
        <main className="flex-1 pb-16 md:pb-0">{children}</main>
        <CustomerFooter />
        <CustomerBottomNav />
      </div>
    </CartProvider>
  );
}
