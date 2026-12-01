import type { Metadata } from "next";
import { CheckerboardStrip } from "@/components/shared/CheckerboardStrip";
import { getPublicBusinessInfo } from "@/lib/data/business";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Cancellation and Refund Policy",
  description: "Cancellation and Refund Policy for freshly prepared food and beverage orders at 404.cafe.",
};

export default async function CancellationRefundPolicyPage() {
  const business = await getPublicBusinessInfo();

  return (
    <div className="flex flex-col min-h-screen">
      <div className="w-full">
        <CheckerboardStrip variant="bold" height="md" />
      </div>

      <article className="max-w-3xl mx-auto px-4 sm:px-6 w-full py-8 space-y-6">
        <header className="text-center">
          <span className="text-[11px] font-bold uppercase tracking-widest text-[#8B1E1E]">
            Legal &amp; Compliance
          </span>
          <h1 className="font-script font-bold text-3xl sm:text-5xl text-[#220707] mt-1">
            Cancellation &amp; Refund Policy
          </h1>
          <p className="text-xs text-[#7A6A65] mt-2">
            {business.ownershipStatement}
          </p>
        </header>

        <div className="rounded-3xl bg-[#FAF4EA] border border-[#8B1E1E]/25 p-6 sm:p-8 shadow-xs space-y-5 text-sm text-[#3B1212] leading-relaxed">
          <section className="space-y-1.5">
            <h2 className="font-display font-bold text-lg text-[#220707]">1. Customer Cancellation Requests</h2>
            <p className="text-xs sm:text-sm text-[#523A36]">
              Because all burgers and beverages at <strong>{business.brandName}</strong> are freshly prepared to order, please contact us immediately at{" "}
              <a href={business.phoneHref} className="font-bold text-[#8B1E1E] hover:underline">
                {business.phone}
              </a>{" "}
              if you need to request a cancellation. Cancellation requests can only be considered if kitchen preparation has not yet started. Once preparation has begun, orders generally cannot be cancelled.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="font-display font-bold text-lg text-[#220707]">2. Orders Cancelled by the Restaurant</h2>
            <p className="text-xs sm:text-sm text-[#523A36]">
              If we are unable to fulfil an accepted order due to unexpected ingredient unavailability, equipment issues, or operational closure, we will notify you promptly using your contact number and initiate a full refund of any captured payment.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="font-display font-bold text-lg text-[#220707]">3. Incorrect, Missing, or Quality Issues</h2>
            <p className="text-xs sm:text-sm text-[#523A36]">
              If you receive an incorrect item, a missing item, or experience a preparation issue, please contact us at{" "}
              <a href={business.phoneHref} className="font-bold text-[#8B1E1E] hover:underline">
                {business.phone}
              </a>{" "}
              at the time of pickup or receipt so we can verify the issue and arrange a replacement or refund where appropriate.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="font-display font-bold text-lg text-[#220707]">4. Payment Deducted Without Confirmed Order</h2>
            <p className="text-xs sm:text-sm text-[#523A36]">
              If an amount is debited from your bank or UPI account without an order confirmation token being generated, please keep your transaction reference handy and contact us at{" "}
              <a href={business.phoneHref} className="font-bold text-[#8B1E1E] hover:underline">
                {business.phone}
              </a>
              . We will reconcile the transaction status with our payment gateway and ensure any unconfirmed captured amount is refunded.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="font-display font-bold text-lg text-[#220707]">5. Refund Method &amp; Processing</h2>
            <p className="text-xs sm:text-sm text-[#523A36]">
              Approved refunds are issued back to the original payment method used at checkout (UPI, card, or net banking). Settlement time to your bank account depends on the payment gateway and your issuing bank&apos;s standard processing cycle. Nothing in this policy affects your statutory rights under applicable Indian consumer law.
            </p>
          </section>
        </div>
      </article>
    </div>
  );
}
