"use client";

import { useEffect } from "react";
import Link from "next/link";
import { CheckerboardStrip } from "@/components/shared/CheckerboardStrip";
import { AlertTriangle, RotateCcw, Home } from "lucide-react";
import { Button } from "@/components/ui/button";

interface CustomerErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function CustomerError({ error, reset }: CustomerErrorProps) {
  useEffect(() => {
    console.error("Customer route error:", error);
  }, [error]);

  return (
    <div className="flex flex-col min-h-screen">
      {/* Top Checkerboard */}
      <div className="w-full">
        <CheckerboardStrip variant="bold" height="md" />
      </div>

      <div className="max-w-md mx-auto px-4 w-full py-12 flex-1 flex flex-col items-center justify-center text-center">
        {/* Warning Icon Badge */}
        <div className="w-16 h-16 rounded-full bg-[#FAF4EA] border-2 border-[#8B1E1E]/40 flex items-center justify-center text-[#8B1E1E] mb-4 shadow-sm">
          <AlertTriangle className="w-8 h-8 stroke-[2]" />
        </div>

        {/* Vintage Script Error Heading */}
        <h1 className="font-script font-bold text-3xl sm:text-4xl text-[#220707]">
          Grill Flare-Up!
        </h1>

        <p className="text-sm text-[#523A36] mt-2 max-w-sm leading-relaxed">
          Something went sideways on the flat-top while fetching your menu. Don&apos;t worry, our fry cooks are on it.
        </p>

        {/* Action Buttons */}
        <div className="flex items-center gap-3 mt-6">
          <Button
            type="button"
            onClick={() => reset()}
            className="rounded-full bg-[#8B1E1E] text-[#FDF8F0] hover:bg-[#701515] font-bold text-xs px-5 py-2.5 shadow-md flex items-center gap-2"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Try Again</span>
          </Button>

          <Button
            asChild
            variant="outline"
            className="rounded-full border-[#8B1E1E]/40 text-[#8B1E1E] hover:bg-[#8B1E1E]/10 font-bold text-xs px-5 py-2.5 shadow-xs"
          >
            <Link href="/" className="flex items-center gap-2">
              <Home className="w-3.5 h-3.5" />
              <span>Back to Home</span>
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
