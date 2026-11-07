"use client";

import { Check, ChevronDown } from "lucide-react";
import { Select as S } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "../lib/cn";

export type SelectOption = { value: string; label: string; disabled?: boolean };

export function Select({
  options,
  placeholder = "Select…",
  className,
  ...props
}: ComponentProps<typeof S.Root> & { options: SelectOption[]; placeholder?: string; className?: string }) {
  return (
    <S.Root {...props}>
      <S.Trigger
        className={cn(
          "inline-flex h-12 w-full items-center justify-between gap-2 rounded-md border border-line bg-input px-4 text-[15px] text-foreground outline-none focus:border-primary focus:ring-4 focus:ring-primary/15 data-[placeholder]:text-muted",
          className,
        )}
      >
        <S.Value placeholder={placeholder} />
        <S.Icon>
          <ChevronDown className="size-4 text-muted" />
        </S.Icon>
      </S.Trigger>
      <S.Portal>
        <S.Content position="popper" sideOffset={6} className="z-50 max-h-72 min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-md border border-line bg-card p-1 shadow-pop">
          <S.Viewport>
            {options.map((o) => (
              <S.Item
                key={o.value}
                value={o.value}
                disabled={o.disabled}
                className="relative flex h-10 cursor-pointer select-none items-center rounded-sm pl-3 pr-8 text-sm outline-none data-[disabled]:opacity-50 data-[highlighted]:bg-soft"
              >
                <S.ItemText>{o.label}</S.ItemText>
                <S.ItemIndicator className="absolute right-2.5">
                  <Check className="size-4 text-primary" />
                </S.ItemIndicator>
              </S.Item>
            ))}
          </S.Viewport>
        </S.Content>
      </S.Portal>
    </S.Root>
  );
}
