import { cva, type VariantProps } from "class-variance-authority";
import { ArrowRight, Loader2 } from "lucide-react";
import { Slot } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "../lib/cn";

export const buttonVariants = cva(
  "group/btn relative inline-flex shrink-0 select-none items-center justify-center gap-2 whitespace-nowrap rounded-full font-medium transition-[background-color,color,border-color,box-shadow,transform] duration-150 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "bg-primary text-on-primary hover:bg-primary-hover shadow-[0_6px_16px_-6px_color-mix(in_oklab,var(--primary-500)_60%,transparent)]",
        dark: "bg-btn-dark text-on-btn-dark hover:bg-btn-dark-hover",
        outline: "border border-line-strong bg-transparent text-foreground hover:bg-soft",
        ghost: "bg-transparent text-foreground hover:bg-soft",
        soft: "bg-primary-50 text-primary-700 hover:bg-primary-100 dark:text-primary-300",
        link: "h-auto rounded-none px-0 text-primary underline-offset-4 hover:underline",
        danger: "bg-danger text-white hover:opacity-90",
        nexsas: "bg-[#864FFE] text-white hover:bg-[#723be8] pl-5 pr-1.5 py-1 shadow-[0_2px_10px_rgba(134,79,254,0.35)] hover:shadow-[0_6px_22px_rgba(134,79,254,0.45)] hover:-translate-y-0.5 border border-[#864FFE]",
        nexsasSecondary: "bg-white text-black hover:bg-[#F8F9FC] border border-[#DFE4EB] dark:bg-[#12111D] dark:text-white dark:border-[#2D2A4A] dark:hover:bg-[#1A182E] pl-5 pr-1.5 py-1 shadow-[0_2px_6px_rgba(0,0,0,0.04)] hover:-translate-y-0.5",
      },
      size: {
        sm: "h-9 px-4 text-[13px]",
        md: "h-11 px-5 text-sm",
        lg: "h-12 px-6 text-[15px]",
        icon: "size-11",
        "icon-sm": "size-9",
      },
      fullWidth: { true: "w-full", false: "" },
      /** Full width below 640px only (mobile-first CTA). */
      mobileFull: { true: "w-full sm:w-auto", false: "" },
    },
    compoundVariants: [{ variant: "link", className: "h-auto px-0" }],
    defaultVariants: { variant: "primary", size: "md", fullWidth: false, mobileFull: false },
  },
);

export type ButtonProps = ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
    loading?: boolean;
    /** Show a trailing arrow that slides 2px on hover. */
    arrow?: boolean;
  };

export function Button({ className, variant, size, fullWidth, mobileFull, asChild, loading, arrow, children, disabled, ...props }: ButtonProps) {
  const Comp = asChild ? Slot.Root : "button";
  return (
    <Comp
      className={cn(buttonVariants({ variant, size, fullWidth, mobileFull }), className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {asChild ? (
        children
      ) : (
        <>
          {loading && <Loader2 className="animate-spin" aria-hidden />}
          {children}
          {arrow && !loading && <ArrowRight className="transition-transform duration-150 group-hover/btn:translate-x-0.5" aria-hidden />}
        </>
      )}
    </Comp>
  );
}
