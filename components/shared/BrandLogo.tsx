import Link from "next/link";
import { cn } from "@/lib/utils";

interface BrandLogoProps {
  className?: string;
  variant?: "header" | "footer" | "iconOnly" | "admin";
  showTagline?: boolean;
  href?: string;
}

export function BrandLogo({
  className,
  variant = "header",
  showTagline = true,
  href = "/",
}: BrandLogoProps) {
  const isDark = variant === "footer";

  const content = (
    <div className={cn("inline-flex flex-col items-center justify-center select-none group max-w-full", className)}>
      <div className="flex items-center gap-1">
        <span
          className={cn(
            "font-script font-normal text-2xl sm:text-4xl tracking-tight leading-none transition-transform group-hover:scale-102",
            isDark ? "text-diner-cream-50" : "text-diner-burgundy-600"
          )}
        >
          404.cafe
        </span>
        <span className="text-amber-500 text-base sm:text-xl font-bold leading-none animate-pulse">
          ✦
        </span>
      </div>

      {showTagline && variant !== "iconOnly" && (
        <span
          className={cn(
            "text-[8px] sm:text-[10px] font-black tracking-[0.14em] sm:tracking-[0.22em] uppercase mt-0.5 truncate max-w-full text-center",
            isDark ? "text-diner-cream-200" : "text-diner-espresso-800"
          )}
        >
          BURGERS • SMASHES • LOADED • DRINKS
        </span>
      )}
    </div>
  );

  if (href) {
    return <Link href={href} className="max-w-full inline-block">{content}</Link>;
  }

  return content;
}
