import type { ComponentProps, ReactNode } from "react";
import { cn } from "../lib/cn";

const field =
  "w-full rounded-md border border-line bg-input text-[15px] text-foreground placeholder:text-muted/80 outline-none transition-[border-color,box-shadow] focus:border-primary focus:ring-4 focus:ring-primary/15 disabled:cursor-not-allowed disabled:opacity-60 aria-[invalid=true]:border-danger aria-[invalid=true]:ring-danger/15";

export type InputProps = ComponentProps<"input"> & {
  /** Leading icon rendered inside the field (input gets 44px left padding). */
  icon?: ReactNode;
  /** Trailing element, e.g. a show/hide password button. */
  trailing?: ReactNode;
  inputSize?: "md" | "lg";
};

export function Input({ className, icon, trailing, inputSize = "lg", ...props }: InputProps) {
  const h = inputSize === "lg" ? "h-12" : "h-10";
  if (!icon && !trailing) return <input className={cn(field, h, "px-4", className)} {...props} />;
  return (
    <div className="relative">
      {icon && <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted [&_svg]:size-4">{icon}</span>}
      <input className={cn(field, h, icon ? "pl-11" : "pl-4", trailing ? "pr-12" : "pr-4", className)} {...props} />
      {trailing && <span className="absolute right-1.5 top-1/2 -translate-y-1/2">{trailing}</span>}
    </div>
  );
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cn(field, "min-h-28 px-4 py-3 leading-relaxed", className)} {...props} />;
}

export function Label({ className, ...props }: ComponentProps<"label">) {
  return <label className={cn("mb-1.5 block text-sm font-medium text-foreground", className)} {...props} />;
}

export function FieldError({ children, id }: { children?: ReactNode; id?: string }) {
  if (!children) return null;
  return (
    <p id={id} role="alert" className="mt-1.5 text-[13px] text-danger">
      {children}
    </p>
  );
}

export function FieldHint({ children }: { children?: ReactNode }) {
  return <p className="mt-1.5 text-[13px] text-muted">{children}</p>;
}
