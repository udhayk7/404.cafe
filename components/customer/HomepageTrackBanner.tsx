"use client";

import { useState } from "react";
import Link from "next/link";
import { ReceiptText, ArrowRight, Flame } from "lucide-react";
import { PastOrderLookupModal } from "./PastOrderLookupModal";
import { Button } from "@/components/ui/button";

export function HomepageTrackBanner() {
  const [isModalOpen, setIsModalOpen] = useState(false);

  return (
    <>
      <div className="mt-3 w-full">
        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          className="w-full rounded-2xl bg-[#FDF8F0] border border-[#8B1E1E]/25 hover:border-[#8B1E1E] p-3 text-left flex items-center justify-between transition-all group shadow-2xs hover:shadow-xs"
        >
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-[#8B1E1E]/10 flex items-center justify-center text-[#8B1E1E] group-hover:bg-[#8B1E1E] group-hover:text-[#FDF8F0] transition-colors">
              <ReceiptText className="w-4 h-4" />
            </div>
            <div>
              <span className="text-xs font-bold text-[#220707] flex items-center gap-1.5">
                Track Live Order
                <span className="text-[10px] font-semibold text-[#8B1E1E] bg-[#8B1E1E]/10 px-1.5 py-0.5 rounded-full flex items-center gap-0.5">
                  <Flame className="w-2.5 h-2.5 text-[#8B1E1E]" />
                  Live Flat-Top
                </span>
              </span>
              <p className="text-[11px] text-[#523A36]">
                Look up active pickup token or track recent order
              </p>
            </div>
          </div>
          <div className="flex items-center text-xs font-bold text-[#8B1E1E] pr-1 group-hover:translate-x-0.5 transition-transform">
            <span>Track</span>
            <ArrowRight className="w-3.5 h-3.5 ml-1" />
          </div>
        </button>
      </div>

      <PastOrderLookupModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
      />
    </>
  );
}
