import { cva, type VariantProps } from "class-variance-authority";
import { Lock } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "../lib/cn";

export const badgeVariants = cva("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full font-medium", {
  variants: {
    variant: {
      neutral: "border border-line bg-card text-foreground",
      primary: "bg-primary-50 text-primary-700 dark:text-primary-300",
      live: "bg-success/12 text-[#166534] dark:text-success",
      soon: "bg-soft text-muted",
      maintenance: "bg-warning/15 text-[#92400e] dark:text-warning",
      danger: "bg-danger/12 text-danger",
      lime: "bg-lime text-on-accent",
      cyan: "bg-cyan text-on-accent",
      yellow: "bg-yellow text-on-accent",
      dark: "bg-secondary text-white dark:bg-white dark:text-secondary",
    },
    size: { sm: "h-5 px-2 text-[11px]", md: "h-6 px-2.5 text-xs", lg: "h-8 px-3.5 text-[13px]" },
  },
  defaultVariants: { variant: "neutral", size: "md" },
});

export type BadgeProps = ComponentProps<"span"> & VariantProps<typeof badgeVariants> & { dot?: boolean };

export function Badge({ className, variant, size, dot, children, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant, size }), className)} {...props}>
      {dot && <span className="size-1.5 rounded-full bg-current" aria-hidden />}
      {children}
    </span>
  );
}

/** Small uppercase eyebrow pill shown above section headings. */
export function Eyebrow({ className, children, ...props }: ComponentProps<"span">) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-full border border-line bg-card px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted",
        className,
      )}
      {...props}
    >
      <span className="size-1.5 rounded-full bg-primary" aria-hidden />
      {children}
    </span>
  );
}

/** Lime "PRO" lock chip used on gated formats and features. */
export function ProChip({ className, locked = true, label = "PRO" }: { className?: string; locked?: boolean; label?: string }) {
  return (
    <span className={cn("inline-flex h-5 items-center gap-1 whitespace-nowrap rounded-full bg-lime px-1.5 text-[10px] font-bold tracking-wide text-on-accent", className)}>
      {locked && <Lock className="size-2.5" aria-hidden />}
      {label}
    </span>
  );
}

/** Lock chip for a feature: "PRO" (lime) or "FREE ACCT" (cyan) when signing up free is enough. */
export function LockChip({ level, className }: { level: "pro" | "free"; className?: string }) {
  return level === "free" ? <ProChip label="FREE ACCT" className={cn("bg-cyan", className)} /> : <ProChip className={className} />;
}

export type PlatformStatus = "ACTIVE" | "COMING_SOON" | "MAINTENANCE";

export function StatusBadge({ status, className }: { status: PlatformStatus; className?: string }) {
  const map = {
    ACTIVE: { variant: "live", label: "Live" },
    COMING_SOON: { variant: "soon", label: "Soon" },
    MAINTENANCE: { variant: "maintenance", label: "Maintenance" },
  } as const;
  const m = map[status];
  return (
    <Badge variant={m.variant} size="sm" dot className={className}>
      {m.label}
    </Badge>
  );
}
