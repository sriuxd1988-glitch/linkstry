"use client";

import { ArrowUp } from "lucide-react";

export function BackToTop() {
  return (
    <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} className="inline-flex items-center gap-1 hover:opacity-80">
      <ArrowUp className="size-3.5" /> Back to top
    </button>
  );
}
