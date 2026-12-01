import type { Metadata } from "next";
import Link from "next/link";
import { MapPin, Phone, Clock, User, UtensilsCrossed } from "lucide-react";
import { CheckerboardStrip } from "@/components/shared/CheckerboardStrip";
import { getPublicBusinessInfo } from "@/lib/data/business";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Contact Us",
  description:
    "Contact 404.cafe in Thiruvalla, Kerala. Reach us by telephone at +91 9778568601 or visit during weekend operating hours.",
};

export default async function ContactPage() {
  const business = await getPublicBusinessInfo();

  return (
    <div className="flex flex-col min-h-screen">
      <div className="w-full">
        <CheckerboardStrip variant="bold" height="md" />
      </div>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 w-full py-8 space-y-6">
        <div className="text-center">
          <span className="text-[11px] font-bold uppercase tracking-widest text-[#8B1E1E]">
            Get In Touch
          </span>
          <h1 className="font-script font-bold text-3xl sm:text-5xl text-[#220707] mt-1">
            Contact Us
          </h1>
          <p className="text-sm text-[#523A36] mt-2 max-w-lg mx-auto">
            For order enquiries, pickup coordination, allergy questions, or customer support, reach us directly by telephone.
          </p>
        </div>

        <div className="rounded-3xl bg-[#FAF4EA] border border-[#8B1E1E]/25 p-6 sm:p-8 shadow-xs space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-2xl bg-[#FDF8F0] border border-[#E4D2BF] p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-[#8B1E1E] font-bold text-xs uppercase tracking-wider">
                <User className="w-4 h-4" />
                <span>Business &amp; Proprietor</span>
              </div>
              <p className="text-sm font-bold text-[#220707]">{business.brandName}</p>
              <p className="text-xs text-[#523A36]">{business.ownershipStatement}</p>
            </div>

            <div className="rounded-2xl bg-[#FDF8F0] border border-[#E4D2BF] p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-[#8B1E1E] font-bold text-xs uppercase tracking-wider">
                <Phone className="w-4 h-4" />
                <span>Customer Support Telephone</span>
              </div>
              <a
                href={business.phoneHref}
                className="inline-block text-base font-bold text-[#8B1E1E] hover:underline"
              >
                {business.phone}
              </a>
              <p className="text-xs text-[#7A6A65]">
                Tap or call during operating hours for immediate assistance.
              </p>
            </div>

            <div className="rounded-2xl bg-[#FDF8F0] border border-[#E4D2BF] p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-[#8B1E1E] font-bold text-xs uppercase tracking-wider">
                <MapPin className="w-4 h-4" />
                <span>Restaurant Address</span>
              </div>
              <p className="text-xs text-[#3B1212] leading-relaxed">{business.address}</p>
            </div>

            <div className="rounded-2xl bg-[#FDF8F0] border border-[#E4D2BF] p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-[#8B1E1E] font-bold text-xs uppercase tracking-wider">
                <Clock className="w-4 h-4" />
                <span>Opening Hours</span>
              </div>
              <p className="text-xs font-semibold text-[#3B1212]">
                {business.openingHoursSummary}
              </p>
              <p className="text-xs text-[#7A6A65]">{business.weekdayStatusSummary}</p>
            </div>
          </div>

          <div className="rounded-2xl bg-[#FDF8F0] border border-[#E4D2BF] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <UtensilsCrossed className="w-4 h-4 text-[#8B1E1E] shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-bold text-[#220707]">Available Services</p>
                <p className="text-xs text-[#523A36]">{business.servicesSummary}</p>
              </div>
            </div>
            <Link
              href="/menu"
              className="px-4 py-2 rounded-full bg-[#8B1E1E] text-[#FDF8F0] font-bold text-xs text-center hover:bg-[#701515] transition-colors shrink-0"
            >
              View Menu
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
