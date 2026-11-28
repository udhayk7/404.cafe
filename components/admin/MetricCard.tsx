import { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface MetricCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon?: ReactNode;
  trend?: {
    value: string;
    isPositive: boolean;
  };
  className?: string;
}

export function MetricCard({
  title,
  value,
  subtitle,
  icon,
  trend,
  className,
}: MetricCardProps) {
  return (
    <div
      className={cn(
        "p-4 md:p-5 rounded-2xl bg-white border border-diner-cream-300 shadow-diner-sm flex flex-col justify-between transition-all",
        className
      )}
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="text-xs font-semibold text-diner-espresso-500 uppercase tracking-wider">
          {title}
        </span>
        {icon && (
          <div className="w-8 h-8 rounded-xl bg-diner-cream-100 border border-diner-cream-300 text-diner-burgundy-600 flex items-center justify-center shrink-0">
            {icon}
          </div>
        )}
      </div>

      <div className="font-display font-extrabold text-2xl md:text-3xl text-diner-espresso-900 tracking-tight">
        {value}
      </div>

      {(subtitle || trend) && (
        <div className="flex items-center gap-2 mt-2 pt-2 border-t border-diner-cream-200 text-xs">
          {trend && (
            <span
              className={cn(
                "font-bold text-[11px] px-1.5 py-0.5 rounded",
                trend.isPositive
                  ? "bg-green-50 text-green-700"
                  : "bg-red-50 text-red-700"
              )}
            >
              {trend.value}
            </span>
          )}
          {subtitle && (
            <span className="text-[11px] text-diner-espresso-400">
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

