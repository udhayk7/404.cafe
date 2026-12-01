import type { Metadata } from "next";
import Link from "next/link";
import { MapPin, Clock, Phone, UtensilsCrossed, ShieldCheck, ArrowRight } from "lucide-react";
import { CheckerboardStrip } from "@/components/shared/CheckerboardStrip";
import { getPublicBusinessInfo } from "@/lib/data/business";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "About Us",
  description:
    "Learn about 404.cafe, owned and operated by Udhay Krishna in Thiruvalla, Kerala — fresh-to-order smash burgers and mojitos.",
};

export default async function AboutPage() {
  const business = await getPublicBusinessInfo();

  return (
    <div className="flex flex-col min-h-screen">
      <div className="w-full">
        <CheckerboardStrip variant="bold" height="md" />
      </div>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 w-full py-8 space-y-6">
        <div className="text-center">
          <span className="text-[11px] font-bold uppercase tracking-widest text-[#8B1E1E]">
            Our Kitchen &amp; Story
          </span>
          <h1 className="font-script font-bold text-3xl sm:text-5xl text-[#220707] mt-1">
            About {business.brandName}
          </h1>
          <p className="text-sm text-[#523A36] mt-2 max-w-xl mx-auto">
            {business.ownershipStatement}
          </p>
        </div>

        <div className="rounded-3xl bg-[#FAF4EA] border border-[#8B1E1E]/25 p-6 sm:p-8 shadow-xs space-y-5 text-sm text-[#3B1212] leading-relaxed">
          <p>
            <strong>{business.brandName}</strong> is a smash burger and beverage kitchen located in{" "}
            <strong>{business.city}, {business.state}</strong>. Built around a classic retro diner aesthetic, we prepare classic chicken burgers, flat-top seared chicken smash burgers, beef smash burgers, loaded burgers, and chilled mojitos fresh to order.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div className="rounded-2xl bg-[#FDF8F0] border border-[#E4D2BF] p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-[#8B1E1E] font-bold text-xs uppercase tracking-wider">
                <UtensilsCrossed className="w-4 h-4" />
                <span>What We Serve</span>
              </div>
              <p className="text-xs text-[#523A36]">
                Classic Chicken, Chicken Smash, Beef Smash, Loaded Burgers, and refreshing Mojito drinks priced in Indian Rupees (INR).
              </p>
            </div>

            <div className="rounded-2xl bg-[#FDF8F0] border border-[#E4D2BF] p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-[#8B1E1E] font-bold text-xs uppercase tracking-wider">
                <Clock className="w-4 h-4" />
                <span>Operating Hours</span>
              </div>
              <p className="text-xs text-[#523A36] font-semibold">
                {business.openingHoursSummary}
              </p>
              <p className="text-xs text-[#7A6A65]">{business.weekdayStatusSummary}</p>
            </div>

            <div className="rounded-2xl bg-[#FDF8F0] border border-[#E4D2BF] p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-[#8B1E1E] font-bold text-xs uppercase tracking-wider">
                <MapPin className="w-4 h-4" />
                <span>Location</span>
              </div>
              <p className="text-xs text-[#523A36]">{business.address}</p>
            </div>

            <div className="rounded-2xl bg-[#FDF8F0] border border-[#E4D2BF] p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-[#8B1E1E] font-bold text-xs uppercase tracking-wider">
                <ShieldCheck className="w-4 h-4" />
                <span>Service &amp; Support</span>
              </div>
              <p className="text-xs text-[#523A36]">{business.servicesSummary}</p>
              <p className="text-xs text-[#523A36]">
                Telephone:{" "}
                <a href={business.phoneHref} className="font-bold text-[#8B1E1E] hover:underline">
                  {business.phone}
                </a>
              </p>
            </div>
          </div>

          <div className="pt-3 border-t border-[#8B1E1E]/15 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs font-semibold text-[#523A36]">
              {business.ownershipStatement}
            </p>
            <Link
              href="/menu"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#8B1E1E] text-[#FDF8F0] font-bold text-xs hover:bg-[#701515] transition-colors"
            >
              <span>Explore Our Menu</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
