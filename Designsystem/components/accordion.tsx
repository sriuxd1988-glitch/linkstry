"use client";

import { Plus } from "lucide-react";
import { Accordion as A } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "../lib/cn";

export const Accordion = A.Root;

export function AccordionItem({ className, ...props }: ComponentProps<typeof A.Item>) {
  return <A.Item className={cn("rounded-lg border border-line bg-card transition-colors data-[state=open]:border-line-strong", className)} {...props} />;
}

export function AccordionTrigger({ className, children, ...props }: ComponentProps<typeof A.Trigger>) {
  return (
    <A.Header>
      <A.Trigger
        className={cn("group flex w-full items-center justify-between gap-4 px-5 py-4 text-left font-heading text-[15px] font-semibold md:text-base", className)}
        {...props}
      >
        {children}
        <span className="grid size-7 shrink-0 place-items-center rounded-full bg-soft transition-transform group-data-[state=open]:rotate-45 group-data-[state=open]:bg-primary group-data-[state=open]:text-white">
          <Plus className="size-4" />
        </span>
      </A.Trigger>
    </A.Header>
  );
}

export function AccordionContent({ className, children, ...props }: ComponentProps<typeof A.Content>) {
  return (
    <A.Content className="overflow-hidden data-[state=closed]:animate-none" {...props}>
      <div className={cn("px-5 pb-5 text-[15px] leading-relaxed text-muted", className)}>{children}</div>
    </A.Content>
  );
}
