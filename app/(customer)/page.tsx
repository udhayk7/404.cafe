import Image from "next/image";
import Link from "next/link";
import { Zap, Ticket, UtensilsCrossed, Clock } from "lucide-react";
import { getActiveCategories } from "@/lib/data/menu";
import { CategoryCard } from "@/components/customer/CategoryCard";
import { CheckerboardStrip } from "@/components/shared/CheckerboardStrip";
import { HomepageTrackBanner } from "@/components/customer/HomepageTrackBanner";

export const dynamic = "force-dynamic";

export default async function CustomerHomePage() {
  const categories = await getActiveCategories();

  return (
    <div className="flex flex-col pb-6 overflow-hidden w-full">
      {/* ==================================================================== */}
      {/* 1. HERO SECTION (Matching Image 1 Reference) */}
      {/* ==================================================================== */}
      <section className="relative overflow-hidden bg-gradient-to-b from-[#FDF8F0] via-[#FBF4E8] to-[#F5ECE0] pt-3 pb-5 px-3 sm:px-6 w-full">
        <div className="max-w-md sm:max-w-2xl lg:max-w-4xl mx-auto relative w-full">
          {/* Main Hero Visual Area */}
          <div className="relative flex items-center justify-between min-h-[220px] sm:min-h-[320px] pt-1 pb-3 gap-2">
            {/* Left Slanted Vintage Script Headline */}
            <div className="z-10 -rotate-6 select-none pl-1 sm:pl-2 shrink-0">
              <h1 className="font-script text-3xl xs:text-4xl sm:text-6xl lg:text-7xl font-bold text-[#8B1E1E] leading-[0.95] drop-shadow-sm tracking-normal">
                Burgers
                <br />
                Done
                <br />
                Right.
              </h1>
            </div>

            {/* Right Hero Burger on Metal Tray with Checkerboard Liner */}
            <div className="relative w-36 h-36 xs:w-44 xs:h-44 sm:w-64 sm:h-64 lg:w-80 lg:h-80 shrink-0">
              {/* Retro Pennant Flag Toothpick */}
              <div className="absolute -top-2.5 right-6 sm:right-14 z-20 flex items-center shadow-xs rotate-6">
                <div className="w-0.5 h-8 sm:h-10 bg-[#8C6D53]" />
                <div className="bg-[#8B1E1E] text-white font-display font-black text-[9px] sm:text-xs px-1.5 sm:px-2 py-0.5 shadow-sm">
                  404
                </div>
              </div>

              {/* Burger Container with Tray Shadow & Soft Vignette */}
              <div className="relative w-full h-full rounded-2xl overflow-hidden border-2 border-[#D8C7B5] shadow-lg bg-[#EAE0D2]">
                <Image
                  src="https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=800&q=80"
                  alt="404 Signature Smashed Burger"
                  fill
                  priority
                  sizes="(max-width: 640px) 180px, 320px"
                  className="object-cover object-center"
                />
                {/* Red checkerboard paper lining illusion at base */}
                <div className="absolute inset-x-0 bottom-0 h-3.5 bg-[radial-gradient(#8B1E1E_1px,transparent_1px)] [background-size:6px_6px] bg-[#FDF8F0] opacity-80" />
              </div>
            </div>
          </div>

          {/* ================================================================ */}
          {/* 2. FOUR-STEP VINTAGE INFO STRIP (Matching Image 1 Reference) */}
          {/* ================================================================ */}
          <div className="mt-2 rounded-2xl bg-[#F7EFE1] border border-[#E4D2BF] shadow-xs px-1.5 py-2.5 grid grid-cols-4 divide-x divide-[#E4D2BF]/80 text-center w-full">
            {/* Step 1: Order & Pay Online */}
            <div className="flex flex-col items-center justify-center px-0.5">
              <Zap className="w-4 h-4 sm:w-5 sm:h-5 text-[#8B1E1E] mb-1 fill-[#8B1E1E]" />
              <p className="text-[9.5px] xs:text-[10px] sm:text-xs font-bold text-[#3B1212] leading-tight">
                Order &amp; <br />
                Pay Online
              </p>
            </div>

            {/* Step 2: Get a Token */}
            <div className="flex flex-col items-center justify-center px-0.5">
              <Ticket className="w-4 h-4 sm:w-5 sm:h-5 text-[#8B1E1E] mb-1" />
              <p className="text-[9.5px] xs:text-[10px] sm:text-xs font-bold text-[#3B1212] leading-tight">
                Get a <br />
                Token
              </p>
            </div>

            {/* Step 3: Freshly Prepared */}
            <div className="flex flex-col items-center justify-center px-0.5">
              <UtensilsCrossed className="w-4 h-4 sm:w-5 sm:h-5 text-[#8B1E1E] mb-1" />
              <p className="text-[9.5px] xs:text-[10px] sm:text-xs font-bold text-[#3B1212] leading-tight">
                Freshly <br />
                Prepared
              </p>
            </div>

            {/* Step 4: Pick Up in Minutes */}
            <div className="flex flex-col items-center justify-center px-0.5">
              <Clock className="w-4 h-4 sm:w-5 sm:h-5 text-[#8B1E1E] mb-1" />
              <p className="text-[9.5px] xs:text-[10px] sm:text-xs font-bold text-[#3B1212] leading-tight">
                Pick Up <br />
                in Minutes
              </p>
            </div>
          </div>

          {/* Past Order Live Tracker Trigger */}
          <HomepageTrackBanner />
        </div>
      </section>

      {/* ==================================================================== */}
      {/* 3. "OUR MENU" SECTION DIVIDER WITH CHECKERBOARD (Matching Image 1) */}
      {/* ==================================================================== */}
      <section className="w-full max-w-md sm:max-w-2xl lg:max-w-4xl mx-auto px-3 sm:px-6 pt-4 pb-2 overflow-hidden">
        <div className="flex items-center gap-2 sm:gap-3 w-full">
          {/* Left Checkerboard Strip */}
          <div className="flex-1 min-w-4 overflow-hidden">
            <CheckerboardStrip variant="bold" height="md" />
          </div>

          {/* Stitched Diner Burgundy Pill Badge */}
          <div className="shrink-0 relative px-4 sm:px-6 py-1 sm:py-1.5 rounded-full bg-[#8B1E1E] text-[#FDF8F0] shadow-md border-2 border-white/60 ring-2 ring-[#8B1E1E]">
            <h2 className="font-script text-xl sm:text-3xl font-bold tracking-wide leading-none">
              Our Menu
            </h2>
          </div>

          {/* Right Checkerboard Strip */}
          <div className="flex-1 min-w-4 overflow-hidden">
            <CheckerboardStrip variant="bold" height="md" />
          </div>
        </div>
      </section>

      {/* ==================================================================== */}
      {/* 4. PHOTOGRAPHIC CATEGORY CARDS (Matching Image 1 Reference) */}
      {/* ==================================================================== */}
      <section className="w-full max-w-md sm:max-w-2xl lg:max-w-4xl mx-auto px-3 sm:px-6 pt-2 pb-6">
        <div className="flex flex-col gap-2.5 sm:gap-3.5">
          {categories.map((category) => (
            <CategoryCard key={category.id} category={category} />
          ))}
        </div>
      </section>
    </div>
  );
}
