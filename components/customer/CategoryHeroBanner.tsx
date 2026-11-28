import Image from "next/image";
import type { Category } from "@/lib/demo-data";
import type { MenuCategory } from "@/lib/data/menu";

interface CategoryHeroBannerProps {
  category: Category | MenuCategory;
}

export function CategoryHeroBanner({ category }: CategoryHeroBannerProps) {
  // Line art icons matching vintage diner styling
  const renderLineArt = (slug: string) => {
    switch (slug) {
      case "beef-smash":
        return (
          // Minimalist retro cow silhouette outline matching Image 2
          <svg
            className="w-9 h-6 sm:w-12 sm:h-8 text-white/90 fill-none stroke-current stroke-[1.8]"
            viewBox="0 0 48 32"
          >
            <path
              d="M10 26V20M14 26V20M34 26V20M38 26V20M4 14C4 11 6 9 9 9H37C41 9 44 12 44 16C44 20 41 21 38 21H10C6 21 4 18 4 14ZM8 9L6 5M12 9L14 5M4 13L2 14"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        );
      case "chicken-smash":
      case "classic-chicken":
        return (
          // Minimalist retro rooster / chicken outline
          <svg
            className="w-8 h-6 sm:w-11 sm:h-8 text-white/90 fill-none stroke-current stroke-[1.8]"
            viewBox="0 0 40 32"
          >
            <path
              d="M14 26V20M20 26V20M8 17C8 12 12 8 18 8C24 8 28 12 28 17C28 21 24 23 18 23C12 23 8 21 8 17ZM24 8C24 6 26 4 29 4M29 7L34 8L30 11"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        );
      case "loaded-burgers":
        return (
          // Minimalist retro stacked burger outline
          <svg
            className="w-8 h-6 sm:w-11 sm:h-8 text-white/90 fill-none stroke-current stroke-[1.8]"
            viewBox="0 0 40 32"
          >
            <path
              d="M6 14C6 8 12 5 20 5C28 5 34 8 34 14H6ZM4 18H36M6 22C6 25 12 27 20 27C28 27 34 25 34 22H6Z"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        );
      case "drinks":
        return (
          // Minimalist retro diner fountain drink glass outline
          <svg
            className="w-7 h-6 sm:w-10 sm:h-8 text-white/90 fill-none stroke-current stroke-[1.8]"
            viewBox="0 0 32 32"
          >
            <path
              d="M8 8L10 26H22L24 8H8ZM6 8H26M18 4L14 12"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        );
      default:
        return null;
    }
  };

  // Custom subtitle copy matching the visual reference
  const getSubtitles = (slug: string) => {
    switch (slug) {
      case "beef-smash":
        return {
          line1: "Our signature smashed beef burgers.",
          line2: "Crispy edges. Juicy. Bold.",
        };
      case "chicken-smash":
        return {
          line1: "Smashed chicken patties on the flat-top.",
          line2: "Crispy lace edges. Full flavour.",
        };
      case "classic-chicken":
        return {
          line1: "24-hr buttermilk brined chicken.",
          line2: "Extra crunch. House seasoning.",
        };
      case "loaded-burgers":
        return {
          line1: "Double patties stacked high.",
          line2: "Heavier. Saucy. Fully loaded.",
        };
      case "drinks":
        return {
          line1: "Cold fountain sodas & iced coolers.",
          line2: "Pure refreshing diner sips.",
        };
      default:
        return {
          line1: category.description || "Freshly seared on the grill.",
          line2: "Prepared fresh to order.",
        };
    }
  };

  const { line1, line2 } = getSubtitles(category.slug);

  return (
    <div className="relative rounded-2xl sm:rounded-3xl overflow-hidden bg-gradient-to-r from-[#420E0E] via-[#661212] to-[#7D1818] border border-[#8B1E1E]/50 shadow-md p-3.5 sm:p-6 text-[#FDF8F0] flex items-center justify-between gap-3 w-full">
      {/* Left Text Block */}
      <div className="flex-1 min-w-0 z-10">
        {/* Category Line Art Icon */}
        <div className="mb-0.5 select-none opacity-90">{renderLineArt(category.slug)}</div>

        {/* Vintage Script Title with Swoosh Underline */}
        <h1 className="font-script font-bold text-2xl xs:text-3xl sm:text-4xl lg:text-5xl text-[#FDF8F0] tracking-wide leading-tight drop-shadow-sm truncate max-w-full">
          {category.name}
        </h1>

        {/* Cursive Swoosh Underline (Matching Image 2) */}
        <svg
          className="w-24 sm:w-36 h-2.5 sm:h-3 text-[#E5A83B] fill-none stroke-current stroke-[2.5] -mt-0.5 mb-1.5"
          viewBox="0 0 140 12"
        >
          <path
            d="M2 3C40 10 90 10 138 2"
            strokeLinecap="round"
          />
        </svg>

        {/* Subtitles */}
        <p className="text-[11px] sm:text-sm text-[#FDF8F0]/90 font-medium leading-tight truncate max-w-full">
          {line1}
        </p>
        <p className="text-[11px] sm:text-sm text-[#FDF8F0]/80 font-medium leading-tight mt-0.5 truncate max-w-full">
          {line2}
        </p>
      </div>

      {/* Right Hero Food Image (Steaming Burger) */}
      <div className="relative w-24 h-24 sm:w-36 sm:h-36 lg:w-44 lg:h-44 rounded-xl sm:rounded-2xl overflow-hidden shrink-0 shadow-lg border-2 border-white/20 bg-[#2D0A0A]">
        <Image
          src={category.imageUrl}
          alt={category.name}
          fill
          priority
          sizes="(max-width: 640px) 96px, 180px"
          className="object-cover"
        />

        {/* Subtle steam overlay effect */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-white/10 pointer-events-none" />
      </div>

      {/* Subtle background ambient vignette */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.08),transparent_70%)] pointer-events-none" />
    </div>
  );
}
