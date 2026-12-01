import Link from "next/link";
import { BrandLogo } from "@/components/shared/BrandLogo";
import { CheckerboardStrip } from "@/components/shared/CheckerboardStrip";
import { MapPin, Phone, Clock, ShieldCheck, Heart } from "lucide-react";
import { VERIFIED_BUSINESS_DEFAULTS, type BusinessInfo } from "@/lib/data/business";

interface CustomerFooterProps {
  businessInfo?: BusinessInfo;
}

export function CustomerFooter({
  businessInfo = VERIFIED_BUSINESS_DEFAULTS,
}: CustomerFooterProps) {
  return (
    <footer className="mt-16 bg-diner-espresso-900 text-diner-cream-50 border-t border-diner-espresso-800 pb-28 md:pb-8">
      {/* Top Retro Checkerboard Accent Strip */}
      <CheckerboardStrip variant="burgundy" height="sm" />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 mb-10">
          {/* Brand Column */}
          <div className="md:col-span-4">
            <BrandLogo variant="footer" className="mb-4" />
            <p className="text-sm text-diner-espresso-300 max-w-sm mb-4 leading-relaxed">
              {businessInfo.brandName} is a fresh-to-order smash burger kitchen in{" "}
              {businessInfo.city}, {businessInfo.state}, serving flat-top seared chicken and beef burgers alongside chilled mojitos.
            </p>
            <div className="flex items-center gap-2 text-xs text-diner-mustard-400 font-semibold">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>{businessInfo.servicesSummary}</span>
            </div>
          </div>

          {/* Location & Hours */}
          <div className="md:col-span-4">
            <h4 className="font-display font-bold text-base text-diner-cream-50 mb-3 tracking-wide">
              Store &amp; Contact
            </h4>
            <ul className="space-y-2.5 text-xs text-diner-espresso-300">
              <li className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-diner-burgundy-500 shrink-0 mt-0.5" />
                <span>{businessInfo.address}</span>
              </li>
              <li className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-diner-burgundy-500 shrink-0" />
                <a
                  href={businessInfo.phoneHref}
                  className="hover:text-diner-cream-50 underline-offset-2 hover:underline transition-colors"
                >
                  {businessInfo.phone}
                </a>
              </li>
              <li className="flex items-start gap-2">
                <Clock className="w-4 h-4 text-diner-burgundy-500 shrink-0 mt-0.5" />
                <div>
                  <p>{businessInfo.openingHoursSummary}</p>
                  <p className="text-diner-espresso-500">{businessInfo.weekdayStatusSummary}</p>
                </div>
              </li>
            </ul>
          </div>

          {/* Quick Links */}
          <div className="md:col-span-2">
            <h4 className="font-display font-bold text-base text-diner-cream-50 mb-3 tracking-wide">
              Quick Links
            </h4>
            <ul className="space-y-2 text-xs text-diner-espresso-300">
              <li>
                <Link href="/" className="hover:text-diner-cream-50 transition-colors">
                  Home
                </Link>
              </li>
              <li>
                <Link href="/menu" className="hover:text-diner-cream-50 transition-colors">
                  Menu
                </Link>
              </li>
              <li>
                <Link href="/about" className="hover:text-diner-cream-50 transition-colors">
                  About Us
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-diner-cream-50 transition-colors">
                  Contact Us
                </Link>
              </li>
              <li>
                <Link href="/track" className="hover:text-diner-cream-50 transition-colors">
                  Track Order
                </Link>
              </li>
            </ul>
          </div>

          {/* Legal & Policies */}
          <div className="md:col-span-2">
            <h4 className="font-display font-bold text-base text-diner-cream-50 mb-3 tracking-wide">
              Policies
            </h4>
            <ul className="space-y-2 text-xs text-diner-espresso-300">
              <li>
                <Link href="/privacy-policy" className="hover:text-diner-cream-50 transition-colors">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms-and-conditions" className="hover:text-diner-cream-50 transition-colors">
                  Terms &amp; Conditions
                </Link>
              </li>
              <li>
                <Link href="/cancellation-refund-policy" className="hover:text-diner-cream-50 transition-colors">
                  Cancellation &amp; Refund Policy
                </Link>
              </li>
              <li>
                <Link href="/delivery-policy" className="hover:text-diner-cream-50 transition-colors">
                  Delivery &amp; Fulfilment Policy
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-6 border-t border-diner-espresso-800/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-diner-espresso-500">
          <div className="flex flex-col items-center sm:items-start gap-1 text-center sm:text-left">
            <p className="text-diner-espresso-300 font-medium">
              404.cafe is owned and operated by Udhay Krishna.
            </p>
            <p>© {new Date().getFullYear()} 404.cafe. All rights reserved.</p>
          </div>
          <p className="flex items-center gap-1">
            Built for burger lovers with <Heart className="w-3.5 h-3.5 text-diner-burgundy-500 fill-diner-burgundy-500 inline" /> &amp; hot flat-tops.
          </p>
        </div>
      </div>
    </footer>
  );
}
