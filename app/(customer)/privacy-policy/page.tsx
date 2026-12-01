import type { Metadata } from "next";
import { CheckerboardStrip } from "@/components/shared/CheckerboardStrip";
import { getPublicBusinessInfo } from "@/lib/data/business";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "Privacy Policy for 404.cafe describing how customer order and contact information is handled.",
};

export default async function PrivacyPolicyPage() {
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
            Privacy Policy
          </h1>
          <p className="text-xs text-[#7A6A65] mt-2">
            {business.ownershipStatement}
          </p>
        </header>

        <div className="rounded-3xl bg-[#FAF4EA] border border-[#8B1E1E]/25 p-6 sm:p-8 shadow-xs space-y-5 text-sm text-[#3B1212] leading-relaxed">
          <section className="space-y-1.5">
            <h2 className="font-display font-bold text-lg text-[#220707]">1. Overview</h2>
            <p>
              This Privacy Policy explains how <strong>{business.brandName}</strong> ({business.ownershipStatement}), located at {business.address}, collects, uses, and protects information when you browse our website ({business.websiteUrl}) or place an order.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="font-display font-bold text-lg text-[#220707]">2. Information We Collect</h2>
            <ul className="list-disc pl-5 space-y-1 text-xs sm:text-sm text-[#523A36]">
              <li>
                <strong>Customer &amp; Order Details:</strong> Your name, telephone number, optional email address, order items, customisation choices, and optional kitchen notes provided during guest checkout.
              </li>
              <li>
                <strong>Payment Reference Data:</strong> Transaction references and payment status confirmations returned by authorized payment gateway providers. 404.cafe does not collect or store raw debit/credit card numbers, CVVs, or UPI PINs on its servers.
              </li>
              <li>
                <strong>Browser Storage:</strong> Our website uses browser local storage (`localStorage`) strictly to preserve your shopping cart items and recent order tracking tokens on your device.
              </li>
            </ul>
          </section>

          <section className="space-y-1.5">
            <h2 className="font-display font-bold text-lg text-[#220707]">3. Purpose of Data Collection</h2>
            <p className="text-xs sm:text-sm text-[#523A36]">
              We use your information solely to prepare and fulfil your food and beverage orders, identify you at pickup or dine-in, provide live order status tracking, verify payments, prevent duplicate or fraudulent transactions, and respond to customer support requests.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="font-display font-bold text-lg text-[#220707]">4. Service Providers &amp; Data Sharing</h2>
            <p className="text-xs sm:text-sm text-[#523A36]">
              We do not sell your personal information. To operate the website and process orders, necessary data is processed by trusted infrastructure and service providers, including Vercel (website hosting), Supabase (secure database and staff authentication), and authorized payment gateway providers when online payments are enabled.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="font-display font-bold text-lg text-[#220707]">5. Data Security</h2>
            <p className="text-xs sm:text-sm text-[#523A36]">
              All communication with our website uses HTTPS encryption. Access to customer order records is restricted through server-side authorization controls and database row-level security.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="font-display font-bold text-lg text-[#220707]">6. Contact &amp; Privacy Requests</h2>
            <p className="text-xs sm:text-sm text-[#523A36]">
              To request access to, correction of, or deletion of your order contact information, please contact us by telephone at{" "}
              <a href={business.phoneHref} className="font-bold text-[#8B1E1E] hover:underline">
                {business.phone}
              </a>{" "}
              during operating hours ({business.openingHoursSummary}).
            </p>
          </section>
        </div>
      </article>
    </div>
  );
}
