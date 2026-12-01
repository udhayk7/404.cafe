import { CustomerHeader } from "@/components/customer/CustomerHeader";
import { CustomerBottomNav } from "@/components/customer/CustomerBottomNav";
import { CustomerFooter } from "@/components/customer/CustomerFooter";
import { CartProvider } from "@/lib/cart/cart-context";
import { getPublicBusinessInfo } from "@/lib/data/business";

export default async function CustomerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const businessInfo = await getPublicBusinessInfo();

  return (
    <CartProvider>
      <div className="flex flex-col min-h-screen bg-diner-cream-100">
        <CustomerHeader />
        <main className="flex-1 pb-16 md:pb-0">{children}</main>
        <CustomerFooter businessInfo={businessInfo} />
        <CustomerBottomNav />
      </div>
    </CartProvider>
  );
}
