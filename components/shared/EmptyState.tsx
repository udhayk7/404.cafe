import { ReactNode } from "react";
import { UtensilsCrossed } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { cn } from "@/lib/utils";

interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  actionHref?: string;
  onAction?: () => void;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  actionHref,
  onAction,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center p-8 md:p-12 text-center rounded-2xl border-2 border-dashed border-diner-cream-300 bg-white/60",
        className
      )}
    >
      <div className="flex items-center justify-center w-14 h-14 rounded-2xl bg-diner-cream-200 text-diner-burgundy-600 mb-4 shadow-sm border border-diner-cream-300">
        {icon || <UtensilsCrossed className="w-7 h-7" />}
      </div>
      <h3 className="font-display font-bold text-lg md:text-xl text-diner-espresso-900 mb-1.5">
        {title}
      </h3>
      <p className="text-sm text-diner-espresso-500 max-w-sm mb-6">
        {description}
      </p>

      {actionLabel && actionHref && (
        <Button asChild variant="default" size="default">
          <Link href={actionHref}>{actionLabel}</Link>
        </Button>
      )}

      {actionLabel && onAction && !actionHref && (
        <Button onClick={onAction} variant="default" size="default">
          {actionLabel}
        </Button>
      )}
    </div>
  );
}

