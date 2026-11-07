"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { cn } from "../lib/cn";

/** 36px round sun/moon toggle used on the website, auth screens, user dashboard and admin. */
export function ThemeToggle({ className }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const isDark = mounted && resolvedTheme === "dark";
  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      className={cn(
        "relative inline-grid size-9 shrink-0 place-items-center rounded-full border border-line bg-transparent text-muted transition-colors hover:bg-soft hover:text-foreground",
        className,
      )}
    >
      <Sun className={cn("size-4 transition-all", isDark ? "scale-0 opacity-0" : "scale-100 opacity-100")} />
      <Moon className={cn("absolute size-4 transition-all", isDark ? "scale-100 opacity-100" : "scale-0 opacity-0")} />
    </button>
  );
}
