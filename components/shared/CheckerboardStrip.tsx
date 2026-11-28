import { cn } from "@/lib/utils";

interface CheckerboardStripProps {
  className?: string;
  variant?: "diner" | "subtle" | "bold" | "burgundy";
  rows?: 1 | 2;
  height?: "sm" | "md" | "lg";
}

export function CheckerboardStrip({
  className,
  variant = "diner",
  rows = 2,
  height,
}: CheckerboardStripProps) {
  const isSubtle = variant === "subtle";

  const heightClass =
    height === "sm"
      ? "h-2.5"
      : height === "md"
      ? "h-3.5 sm:h-4"
      : height === "lg"
      ? "h-5 sm:h-6"
      : rows === 2
      ? "h-3.5 sm:h-4"
      : "h-2.5";

  return (
    <div
      className={cn(
        "w-full select-none overflow-hidden",
        heightClass,
        className
      )}
      style={{
        backgroundImage: isSubtle
          ? `conic-gradient(#E8D8C3 90deg, #FFFDF9 90deg 180deg, #E8D8C3 180deg 270deg, #FFFDF9 270deg)`
          : `conic-gradient(#8B1E1E 90deg, #FDF7EC 90deg 180deg, #8B1E1E 180deg 270deg, #FDF7EC 270deg)`,
        backgroundSize: height === "lg" ? "18px 18px" : "14px 14px",
      }}
      aria-hidden="true"
    />
  );
}
