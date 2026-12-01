import type { Metadata } from "next";
import { CheckerboardStrip } from "@/components/shared/CheckerboardStrip";
import { getPublicBusinessInfo } from "@/lib/data/business";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Terms and Conditions",
  description: "Terms and Conditions governing menu pricing, ordering, customisations, and service at 404.cafe.",
};

export default async function TermsAndConditionsPage() {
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
            Terms &amp; Conditions
          </h1>
          <p className="text-xs text-[#7A6A65] mt-2">
            {business.ownershipStatement}
          </p>
        </header>

        <div className="rounded-3xl bg-[#FAF4EA] border border-[#8B1E1E]/25 p-6 sm:p-8 shadow-xs space-y-5 text-sm text-[#3B1212] leading-relaxed">
          <section className="space-y-1.5">
            <h2 className="font-display font-bold text-lg text-[#220707]">1. Business Identity</h2>
            <p className="text-xs sm:text-sm text-[#523A36]">
              This website ({business.websiteUrl}) is operated by <strong>{business.brandName}</strong> ({business.ownershipStatement}), located at {business.address}. By accessing this website or placing an order, you agree to these Terms &amp; Conditions.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="font-display font-bold text-lg text-[#220707]">2. Menu Pricing &amp; Availability</h2>
            <p className="text-xs sm:text-sm text-[#523A36]">
              All menu prices are listed in Indian Rupees (INR / ₹) and are subject to applicable taxes or packaging charges only when explicitly enabled and displayed at checkout. Menu items and variants are subject to daily ingredient availability.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="font-display font-bold text-lg text-[#220707]">3. Operating Hours &amp; Order Acceptance</h2>
            <p className="text-xs sm:text-sm text-[#523A36]">
              Our standard operating hours are <strong>{business.openingHoursSummary}</strong> ({business.weekdayStatusSummary}). Orders are accepted subject to kitchen capacity, store open status, and ingredient availability. We reserve the right to decline or cancel an order if an item becomes unavailable.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="font-display font-bold text-lg text-[#220707]">4. Food Customisations &amp; Allergy Enquiries</h2>
            <p className="text-xs sm:text-sm text-[#523A36]">
              Customisation options and kitchen notes are accommodated on a best-effort basis. Our kitchen handles common food allergens including dairy, gluten, eggs, soy, and meat products. If you have a food allergy or severe dietary restriction, please call us at{" "}
              <a href={business.phoneHref} className="font-bold text-[#8B1E1E] hover:underline">
                {business.phone}
              </a>{" "}
              before placing your order.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="font-display font-bold text-lg text-[#220707]">5. Customer Information &amp; Payment Verification</h2>
            <p className="text-xs sm:text-sm text-[#523A36]">
              Customers are responsible for providing accurate name and telephone details for order identification and fulfilment. Where online payment is enabled, orders are confirmed only upon authoritative payment verification from the authorized payment gateway.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="font-display font-bold text-lg text-[#220707]">6. Consumer Rights &amp; Governing Law</h2>
            <p className="text-xs sm:text-sm text-[#523A36]">
              Nothing in these Terms &amp; Conditions limits or excludes any statutory rights available to consumers under the Consumer Protection Act, 2019 or other applicable laws of India. These terms are governed by the laws of India, with courts in Kerala having jurisdiction.
            </p>
          </section>
        </div>
      </article>
    </div>
  );
}
