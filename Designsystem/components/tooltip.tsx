"use client";

import { Tooltip as TT } from "radix-ui";
import type { ReactNode } from "react";

/** App-wide provider is optional: each Tooltip brings its own, so pages without tooltips don't load Radix Tooltip. */
export const TooltipProvider = TT.Provider;

export function Tooltip({ content, children, side = "top" }: { content: ReactNode; children: ReactNode; side?: "top" | "bottom" | "left" | "right" }) {
  return (
    <TT.Provider delayDuration={150}>
      <TT.Root delayDuration={150}>
        <TT.Trigger asChild>{children}</TT.Trigger>
        <TT.Portal>
          <TT.Content side={side} sideOffset={6} className="z-50 max-w-xs rounded-sm bg-secondary px-2.5 py-1.5 text-xs text-white shadow-pop dark:bg-white dark:text-secondary">
            {content}
            <TT.Arrow className="fill-secondary dark:fill-white" />
          </TT.Content>
        </TT.Portal>
      </TT.Root>
    </TT.Provider>
  );
}
