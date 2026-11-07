import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "../lib/cn";

export const cardVariants = cva("relative rounded-lg", {
  variants: {
    variant: {
      default: "card-surface",
      bordered: "border border-line bg-card",
      soft: "bg-soft",
      glass: "border border-white/40 bg-white/60 backdrop-blur-xl dark:border-white/10 dark:bg-white/5",
      /** Highlighted pricing card */
      highlight: "card-surface ring-2 ring-primary",
    },
    padding: { none: "", sm: "p-4", md: "p-5 md:p-6", lg: "p-6 md:p-8" },
  },
  defaultVariants: { variant: "default", padding: "md" },
});

export type CardProps = ComponentProps<"div"> & VariantProps<typeof cardVariants>;

export function Card({ className, variant, padding, ...props }: CardProps) {
  return <div className={cn(cardVariants({ variant, padding }), className)} {...props} />;
}

export function CardTitle({ className, ...props }: ComponentProps<"h3">) {
  return <h3 className={cn("font-heading text-lg font-semibold leading-snug", className)} {...props} />;
}

export function CardDescription({ className, ...props }: ComponentProps<"p">) {
  return <p className={cn("text-sm text-muted", className)} {...props} />;
}

/** Rounded 24px frame with a soft gradient border — for product screenshots and mockups. */
export function FramedScreenshot({ className, children, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "rounded-xl bg-[linear-gradient(160deg,color-mix(in_oklab,var(--primary-500)_35%,transparent),transparent_40%,color-mix(in_oklab,var(--accent-cyan)_35%,transparent))] p-[1px] shadow-pop",
        className,
      )}
      {...props}
    >
      <div className="overflow-hidden rounded-[calc(var(--ds-radius-xl)-1px)] bg-card">{children}</div>
    </div>
  );
}
