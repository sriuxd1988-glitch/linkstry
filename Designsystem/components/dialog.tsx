"use client";

import { X } from "lucide-react";
import { Dialog as D } from "radix-ui";
import type { ComponentProps, ReactNode } from "react";
import { Drawer as V } from "vaul";
import { cn } from "../lib/cn";
import { useMediaQuery } from "../lib/use-media-query";

export const Dialog = D.Root;
export const DialogTrigger = D.Trigger;
export const DialogClose = D.Close;

export function DialogContent({ className, children, hideClose, ...props }: ComponentProps<typeof D.Content> & { hideClose?: boolean }) {
  return (
    <D.Portal>
      <D.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px]" />
      <D.Content
        className={cn(
          "fixed left-1/2 top-1/2 z-50 max-h-[calc(100svh-32px)] w-[calc(100vw-32px)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border border-line bg-card p-6 shadow-pop outline-none",
          className,
        )}
        {...props}
      >
        {children}
        {!hideClose && (
          <D.Close className="absolute right-4 top-4 grid size-8 place-items-center rounded-full text-muted hover:bg-soft hover:text-foreground" aria-label="Close">
            <X className="size-4" />
          </D.Close>
        )}
      </D.Content>
    </D.Portal>
  );
}

export function DialogTitle({ className, ...props }: ComponentProps<typeof D.Title>) {
  return <D.Title className={cn("pr-8 font-heading text-xl font-semibold", className)} {...props} />;
}
export function DialogDescription({ className, ...props }: ComponentProps<typeof D.Description>) {
  return <D.Description className={cn("mt-1.5 text-sm text-muted", className)} {...props} />;
}

/** Bottom sheet for mobile. */
export function Drawer({ open, onOpenChange, title, description, children }: { open: boolean; onOpenChange: (o: boolean) => void; title: ReactNode; description?: ReactNode; children: ReactNode }) {
  return (
    <V.Root open={open} onOpenChange={onOpenChange}>
      <V.Portal>
        <V.Overlay className="fixed inset-0 z-50 bg-black/50" />
        <V.Content className="fixed inset-x-0 bottom-0 z-50 flex max-h-[92svh] flex-col rounded-t-xl border-t border-line bg-card pb-[env(safe-area-inset-bottom)] outline-none">
          <div className="mx-auto mt-3 h-1.5 w-12 shrink-0 rounded-full bg-line-strong" aria-hidden />
          <div className="overflow-y-auto px-5 pb-6 pt-4">
            <V.Title className="font-heading text-lg font-semibold">{title}</V.Title>
            {description && <V.Description className="mt-1 text-sm text-muted">{description}</V.Description>}
            <div className="mt-4">{children}</div>
          </div>
        </V.Content>
      </V.Portal>
    </V.Root>
  );
}

/** Dialog on desktop (≥768px), bottom-sheet Drawer on mobile. */
export function ResponsiveDialog({ open, onOpenChange, title, description, children, className }: { open: boolean; onOpenChange: (o: boolean) => void; title: ReactNode; description?: ReactNode; children: ReactNode; className?: string }) {
  const desktop = useMediaQuery("(min-width: 768px)", true);
  if (!desktop)
    return (
      <Drawer open={open} onOpenChange={onOpenChange} title={title} description={description}>
        {children}
      </Drawer>
    );
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={className}>
        <DialogTitle>{title}</DialogTitle>
        {description ? <DialogDescription>{description}</DialogDescription> : <D.Description className="sr-only">{String(title)}</D.Description>}
        <div className="mt-5">{children}</div>
      </DialogContent>
    </Dialog>
  );
}
