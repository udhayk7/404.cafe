// ============================================================================
// 404.cafe — Customer Post-Payment Confirmation Page (Stage 5B)
// Path: app/(customer)/order-confirmed/page.tsx
// ============================================================================

import { Suspense } from "react";
import type { Metadata } from "next";
import { OrderConfirmedClient } from "@/components/customer/OrderConfirmedClient";
import { CheckerboardStrip } from "@/components/shared/CheckerboardStrip";
import { Loader2 } from "lucide-react";

export const metadata: Metadata = {
  title: "Order Confirmation | 404.cafe",
  description: "Official payment receipt and order confirmation status for 404.cafe.",
};

export default function OrderConfirmedPage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col min-h-screen">
          <div className="w-full">
            <CheckerboardStrip variant="bold" height="md" />
          </div>
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
            <Loader2 className="w-8 h-8 animate-spin text-[#8B1E1E] mb-3" />
            <p className="font-display font-bold text-lg text-[#220707]">
              Loading your receipt...
            </p>
          </div>
          <div className="w-full mt-auto">
            <CheckerboardStrip variant="bold" height="md" />
          </div>
        </div>
      }
    >
      <OrderConfirmedClient />
    </Suspense>
  );
}
