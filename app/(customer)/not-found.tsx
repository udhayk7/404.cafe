import Link from "next/link";
import { CheckerboardStrip } from "@/components/shared/CheckerboardStrip";
import { Utensils, Home, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function CustomerNotFound() {
  return (
    <div className="flex flex-col min-h-screen">
      {/* Top Checkerboard */}
      <div className="w-full">
        <CheckerboardStrip variant="bold" height="md" />
      </div>

      <div className="max-w-md mx-auto px-4 w-full py-16 flex-1 flex flex-col items-center justify-center text-center">
        {/* Retro 404 Diner Badge */}
        <div className="relative mb-4">
          <div className="w-20 h-20 rounded-full bg-[#FAF4EA] border-2 border-[#8B1E1E]/40 flex items-center justify-center text-[#8B1E1E] shadow-sm">
            <Utensils className="w-9 h-9 stroke-[2]" />
          </div>
          <span className="absolute -bottom-1 -right-1 px-2 py-0.5 rounded-full bg-[#8B1E1E] text-white font-display font-black text-xs shadow-md">
            404
          </span>
        </div>

        {/* Vintage Script Title */}
        <h1 className="font-script font-bold text-3xl sm:text-4xl text-[#220707]">
          Off The Menu!
        </h1>

        <p className="text-sm text-[#523A36] mt-2 max-w-sm leading-relaxed">
          The dish or page you are looking for isn&apos;t simmering on our grill. Let&apos;s get you back to the delicious diner specials.
        </p>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center gap-3 mt-6">
          <Button
            asChild
            className="w-full sm:w-auto rounded-full bg-[#8B1E1E] text-[#FDF8F0] hover:bg-[#701515] font-bold text-xs px-6 py-2.5 shadow-md flex items-center gap-2"
          >
            <Link href="/menu">
              <span>View Full Menu</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </Button>

          <Button
            asChild
            variant="outline"
            className="w-full sm:w-auto rounded-full border-[#8B1E1E]/40 text-[#8B1E1E] hover:bg-[#8B1E1E]/10 font-bold text-xs px-5 py-2.5 shadow-xs"
          >
            <Link href="/" className="flex items-center gap-2">
              <Home className="w-3.5 h-3.5" />
              <span>Back to Counter</span>
            </Link>
          </Button>
        </div>
      </div>

      {/* Bottom Checkerboard */}
      <div className="w-full mt-auto pt-4">
        <CheckerboardStrip variant="bold" height="md" />
      </div>
    </div>
  );
}
