import Link from "next/link";
import Image from "next/image";
import { ChevronRight, Utensils } from "lucide-react";
import type { Category } from "@/lib/demo-data";
import type { MenuCategory } from "@/lib/data/menu";

interface CategoryCardProps {
  category: Category | MenuCategory;
  compact?: boolean;
}

export function CategoryCard({ category, compact = false }: CategoryCardProps) {
  const imageUrl = category.imageUrl || "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=600&q=80";

  return (
    <Link
      href={`/menu/${category.slug}`}
      className="group relative flex items-center justify-between p-3 sm:p-4.5 rounded-2xl sm:rounded-3xl bg-gradient-to-r from-[#240A0A] via-[#481111] to-[#6A1616] border border-[#7D2222]/60 shadow-md hover:shadow-xl hover:border-diner-burgundy-400/80 transition-all active:scale-[0.99] overflow-hidden w-full"
    >
      {/* Left Text Block */}
      <div className="flex flex-col items-start z-10 pr-2 min-w-0 flex-1">
        <h3 className="font-script font-bold text-xl xs:text-2xl sm:text-3xl text-[#FDF8F0] tracking-wide drop-shadow-sm group-hover:text-white transition-colors truncate max-w-full">
          {category.name}
        </h3>
        
        {/* Golden accent swoop underline */}
        <div className="w-10 sm:w-12 h-[2.5px] bg-[#E5A83B] rounded-full mt-1 mb-1.5 transition-all group-hover:w-16 shrink-0" />

        <p className="text-xs sm:text-sm text-[#FDF8F0]/80 font-sans truncate max-w-full leading-snug">
          {category.description || "Prepared fresh on the flat-top."}
        </p>
      </div>

      {/* Right Image & Action Arrow */}
      <div className="flex items-center gap-2 sm:gap-3.5 shrink-0 z-10">
        {/* Category Food Visual */}
        <div className="relative w-16 h-14 xs:w-20 xs:h-16 sm:w-24 sm:h-20 rounded-xl overflow-hidden shadow-sm shrink-0 border border-white/10 bg-[#2D0A0A] flex items-center justify-center">
          {imageUrl ? (
            <Image
              src={imageUrl}
              alt={category.name}
              fill
              sizes="(max-width: 640px) 70px, 100px"
              className="object-cover transition-transform duration-500 group-hover:scale-110"
            />
          ) : (
            <Utensils className="w-6 h-6 text-[#E5A83B]/60" />
          )}
        </div>

        {/* Vintage Round Cream Button with Red Chevron */}
        <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-full bg-[#FDF7EC] text-[#8B1E1E] flex items-center justify-center shrink-0 shadow-md border border-[#F4E2CA] group-hover:bg-white group-hover:translate-x-0.5 transition-all">
          <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.5]" />
        </div>
      </div>

      {/* Subtle background ambient texture */}
      <div className="absolute inset-0 bg-radial from-transparent via-transparent to-black/20 pointer-events-none" />
    </Link>
  );
}
