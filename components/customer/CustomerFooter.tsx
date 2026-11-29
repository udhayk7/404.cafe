import Link from "next/link";
import { BrandLogo } from "@/components/shared/BrandLogo";
import { CheckerboardStrip } from "@/components/shared/CheckerboardStrip";
import { MapPin, Phone, Clock, ShieldCheck, Heart } from "lucide-react";

export function CustomerFooter() {
  return (
    <footer className="mt-16 bg-diner-espresso-900 text-diner-cream-50 border-t border-diner-espresso-800 pb-28 md:pb-8">
      {/* Top Retro Checkerboard Accent Strip */}
      <CheckerboardStrip variant="burgundy" height="sm" />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-10">
          {/* Brand Column */}
          <div className="md:col-span-2">
            <BrandLogo variant="footer" className="mb-4" />
            <p className="text-sm text-diner-espresso-300 max-w-sm mb-4 leading-relaxed">
              404.cafe is an artisan smash burger kitchen. We sear custom beef and chicken patties on a screaming 400°F flat-top for lace-crisp edges and deep diner nostalgia.
            </p>
            <div className="flex items-center gap-2 text-xs text-diner-mustard-400 font-semibold">
              <ShieldCheck className="w-4 h-4" />
              <span>100% Fresh Patties Smashed to Order Daily</span>
            </div>
          </div>

          {/* Location & Hours */}
          <div>
            <h4 className="font-display font-bold text-base text-diner-cream-50 mb-3 tracking-wide">
              Store & Kitchen
            </h4>
            <ul className="space-y-2.5 text-xs text-diner-espresso-300">
              <li className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-diner-burgundy-500 shrink-0 mt-0.5" />
                <span>404 Retro Lane, Central Diner Hub, India</span>
              </li>
              <li className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-diner-burgundy-500 shrink-0" />
                <span>+91 98765 43210</span>
              </li>
              <li className="flex items-start gap-2">
                <Clock className="w-4 h-4 text-diner-burgundy-500 shrink-0 mt-0.5" />
                <div>
                  <p>Mon – Sun: 11:30 AM – 11:30 PM</p>
                  <p className="text-diner-espresso-500">Pickup & Dine-in Orders</p>
                </div>
              </li>
            </ul>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="font-display font-bold text-base text-diner-cream-50 mb-3 tracking-wide">
              Quick Links
            </h4>
            <ul className="space-y-2 text-xs text-diner-espresso-300">
              <li>
                <Link href="/menu" className="hover:text-diner-cream-50 transition-colors">
                  Complete Menu
                </Link>
              </li>
              <li>
                <Link href="/cart" className="hover:text-diner-cream-50 transition-colors">
                  View Cart
                </Link>
              </li>
              <li>
                <Link href="/track" className="hover:text-diner-cream-50 transition-colors">
                  Track Live Order
                </Link>
              </li>
              <li>
                <Link href="/admin" className="hover:text-diner-cream-50 transition-colors">
                  Staff & Kitchen Portal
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
            Built for burger lovers with <Heart className="w-3.5 h-3.5 text-diner-burgundy-500 fill-diner-burgundy-500 inline" /> & hot flat-tops.
          </p>
        </div>
      </div>
    </footer>
  );
}

