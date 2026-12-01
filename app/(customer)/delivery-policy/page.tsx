import type { Metadata } from "next";
import { CheckerboardStrip } from "@/components/shared/CheckerboardStrip";
import { getPublicBusinessInfo } from "@/lib/data/business";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Delivery and Fulfilment Policy",
  description: "Pickup, dine-in, and home delivery fulfilment details for 404.cafe in Thiruvalla, Kerala.",
};

export default async function DeliveryPolicyPage() {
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
            Delivery &amp; Fulfilment Policy
          </h1>
          <p className="text-xs text-[#7A6A65] mt-2">
            {business.ownershipStatement}
          </p>
        </header>

        <div className="rounded-3xl bg-[#FAF4EA] border border-[#8B1E1E]/25 p-6 sm:p-8 shadow-xs space-y-5 text-sm text-[#3B1212] leading-relaxed">
          <section className="space-y-1.5">
            <h2 className="font-display font-bold text-lg text-[#220707]">1. Service Modes</h2>
            <p className="text-xs sm:text-sm text-[#523A36]">
              <strong>{business.brandName}</strong> ({business.address}) supports <strong>{business.servicesSummary}</strong> during our operating hours: <strong>{business.openingHoursSummary}</strong> ({business.weekdayStatusSummary}).
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="font-display font-bold text-lg text-[#220707]">2. Counter Pickup &amp; Dine-In</h2>
            <p className="text-xs sm:text-sm text-[#523A36]">
              All orders are freshly prepared once confirmed. Estimated preparation times are shown on your order confirmation and live order tracker. For counter pickup or dine-in, present your order token at our kitchen counter.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="font-display font-bold text-lg text-[#220707]">3. Home Delivery Availability</h2>
            <p className="text-xs sm:text-sm text-[#523A36]">
              Home delivery availability, coverage areas, and any applicable delivery charges depend on active local dispatch configuration. Online delivery checkout is enabled only when delivery coverage and pricing rules are configured in store settings. For direct delivery enquiries within Thiruvalla, please call{" "}
              <a href={business.phoneHref} className="font-bold text-[#8B1E1E] hover:underline">
                {business.phone}
              </a>
              .
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="font-display font-bold text-lg text-[#220707]">4. Customer Responsibility</h2>
            <p className="text-xs sm:text-sm text-[#523A36]">
              Customers are responsible for providing an accurate telephone number, name, and (where applicable) complete delivery address and landmarks so our team can coordinate timely fulfilment.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="font-display font-bold text-lg text-[#220707]">5. Fulfilment Support</h2>
            <p className="text-xs sm:text-sm text-[#523A36]">
              For questions regarding an active pickup, dine-in, or delivery order, please call{" "}
              <a href={business.phoneHref} className="font-bold text-[#8B1E1E] hover:underline">
                {business.phone}
              </a>{" "}
              during operating hours.
            </p>
          </section>
        </div>
      </article>
    </div>
  );
}
