"use client";

import { Check, Circle } from "lucide-react";
import { Checkbox as CB, RadioGroup as RG, Slider as SL, Switch as SW } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "../lib/cn";

export function Switch({ className, ...props }: ComponentProps<typeof SW.Root>) {
  return (
    <SW.Root
      className={cn(
        "peer inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border border-transparent bg-line-strong transition-colors data-[state=checked]:bg-primary disabled:opacity-50",
        className,
      )}
      {...props}
    >
      <SW.Thumb className="block size-5 translate-x-0.5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-[22px]" />
    </SW.Root>
  );
}

export function Checkbox({ className, ...props }: ComponentProps<typeof CB.Root>) {
  return (
    <CB.Root
      className={cn(
        "grid size-[18px] shrink-0 place-items-center rounded-[5px] border border-line-strong bg-input transition-colors data-[state=checked]:border-primary data-[state=checked]:bg-primary disabled:opacity-50",
        className,
      )}
      {...props}
    >
      <CB.Indicator>
        <Check className="size-3.5 text-white" strokeWidth={3} />
      </CB.Indicator>
    </CB.Root>
  );
}

export function RadioGroup({ className, ...props }: ComponentProps<typeof RG.Root>) {
  return <RG.Root className={cn("grid gap-2.5", className)} {...props} />;
}

export function RadioItem({ className, ...props }: ComponentProps<typeof RG.Item>) {
  return (
    <RG.Item
      className={cn("grid size-[18px] shrink-0 place-items-center rounded-full border border-line-strong bg-input data-[state=checked]:border-primary", className)}
      {...props}
    >
      <RG.Indicator>
        <Circle className="size-2.5 fill-primary text-primary" />
      </RG.Indicator>
    </RG.Item>
  );
}

export function Slider({ className, ...props }: ComponentProps<typeof SL.Root>) {
  const count = (props.value ?? props.defaultValue ?? [0]).length;
  return (
    <SL.Root className={cn("relative flex h-6 w-full touch-none select-none items-center", className)} {...props}>
      <SL.Track className="relative h-1.5 grow overflow-hidden rounded-full bg-line">
        <SL.Range className="absolute h-full bg-primary" />
      </SL.Track>
      {Array.from({ length: count }, (_, i) => (
        <SL.Thumb key={i} aria-label={count > 1 ? (i === 0 ? "Start" : "End") : undefined} className="block size-5 rounded-full border-2 border-primary bg-white shadow focus-visible:ring-4 focus-visible:ring-primary/20" />
      ))}
    </SL.Root>
  );
}
