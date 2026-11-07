"use client";

import { useTheme } from "next-themes";
import { useEffect, useState, type ComponentType } from "react";
import type * as SonnerModule from "sonner";

/**
 * Lazy toasts: sonner (~10 KB gz) is loaded on the first toast, or when the browser is idle,
 * instead of shipping with every public page. Toasts fired before it's ready are queued, not lost.
 */
type Sonner = typeof SonnerModule;
type Msg = Parameters<Sonner["toast"]>[0];
type Opts = Parameters<Sonner["toast"]>[1];

let sonner: Promise<Sonner> | null = null;
let mounted: (() => void) | null = null;
let ready: Promise<void> = new Promise((r) => { mounted = r; });
const listeners = new Set<() => void>();

function load() {
  sonner ??= import("sonner");
  for (const l of listeners) l(); // ask the <Toaster /> to mount now
  return sonner;
}

function call(kind: "default" | "success" | "error" | "message", message: Msg, opts?: Opts) {
  if (typeof window === "undefined") return;
  void load().then(async (s) => {
    await ready;
    if (kind === "default") s.toast(message, opts);
    else s.toast[kind](message, opts);
  });
}

export const toast = Object.assign((message: Msg, opts?: Opts) => call("default", message, opts), {
  success: (message: Msg, opts?: Opts) => call("success", message, opts),
  error: (message: Msg, opts?: Opts) => call("error", message, opts),
  message: (message: Msg, opts?: Opts) => call("message", message, opts),
});

/** Mounts sonner's toaster when the browser is idle (or immediately when a toast is fired). */
export function Toaster() {
  const { resolvedTheme } = useTheme();
  const [Impl, setImpl] = useState<ComponentType<Record<string, unknown>> | null>(null);
  useEffect(() => {
    let done = false;
    const mount = () => {
      if (done) return;
      done = true;
      void load().then((s) => setImpl(() => s.Toaster as unknown as ComponentType<Record<string, unknown>>));
    };
    listeners.add(mount);
    const idle = window.requestIdleCallback ? window.requestIdleCallback(mount, { timeout: 4000 }) : window.setTimeout(mount, 2500);
    return () => {
      listeners.delete(mount);
      if (window.cancelIdleCallback && typeof idle === "number") window.cancelIdleCallback(idle);
      else window.clearTimeout(idle as number);
    };
  }, []);
  useEffect(() => {
    if (!Impl) return;
    // sonner subscribes in its own effect; let it run before releasing queued toasts
    const t = window.setTimeout(() => mounted?.(), 0);
    return () => {
      window.clearTimeout(t);
      ready = new Promise((r) => { mounted = r; });
    };
  }, [Impl]);
  if (!Impl) return null;
  return (
    <Impl
      theme={resolvedTheme === "dark" ? "dark" : "light"}
      position="top-center"
      toastOptions={{ classNames: { toast: "!rounded-md !border-line !bg-card !text-foreground !shadow-pop", description: "!text-muted" } }}
    />
  );
}
