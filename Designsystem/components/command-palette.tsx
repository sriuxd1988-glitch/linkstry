"use client";

import { Command } from "cmdk";
import { Search } from "lucide-react";
import { Dialog as D } from "radix-ui";
import { useEffect, type ReactNode } from "react";

export type CommandGroupDef = { heading: string; items: { id: string; label: string; icon?: ReactNode; shortcut?: string; onSelect: () => void }[] };

/** Cmd/Ctrl+K palette (admin + user dashboard). */
export function CommandPalette({ open, onOpenChange, groups, placeholder = "Search pages, users, posts…" }: { open: boolean; onOpenChange: (o: boolean) => void; groups: CommandGroupDef[]; placeholder?: string }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px]" />
        <D.Content className="fixed left-1/2 top-[12vh] z-50 w-[calc(100vw-32px)] max-w-xl -translate-x-1/2 overflow-hidden rounded-xl border border-line bg-card shadow-pop outline-none">
          <D.Title className="sr-only">Command palette</D.Title>
          <D.Description className="sr-only">Type to search and jump anywhere</D.Description>
          <Command loop className="flex flex-col">
            <div className="flex items-center gap-3 border-b border-line px-4">
              <Search className="size-4 text-muted" />
              <Command.Input placeholder={placeholder} className="h-14 flex-1 bg-transparent text-[15px] outline-none placeholder:text-muted" />
              <kbd className="rounded border border-line px-1.5 py-0.5 font-mono text-[11px] text-muted">Esc</kbd>
            </div>
            <Command.List className="max-h-[50vh] overflow-y-auto p-2">
              <Command.Empty className="py-10 text-center text-sm text-muted">No results found.</Command.Empty>
              {groups.map((g) => (
                <Command.Group key={g.heading} heading={g.heading} className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-2 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted">
                  {g.items.map((it) => (
                    <Command.Item
                      key={it.id}
                      onSelect={() => {
                        it.onSelect();
                        onOpenChange(false);
                      }}
                      className="flex h-11 cursor-pointer items-center gap-3 rounded-md px-3 text-sm data-[selected=true]:bg-soft [&_svg]:size-4 [&_svg]:text-muted"
                    >
                      {it.icon}
                      <span className="flex-1">{it.label}</span>
                      {it.shortcut && <kbd className="font-mono text-[11px] text-muted">{it.shortcut}</kbd>}
                    </Command.Item>
                  ))}
                </Command.Group>
              ))}
            </Command.List>
          </Command>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
