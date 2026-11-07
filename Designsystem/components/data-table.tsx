import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "../lib/cn";

export type Column<T> = { key: string; header: string; cell: (row: T) => ReactNode; className?: string; /** Hide inside the mobile card view */ hideOnMobile?: boolean };

/**
 * Responsive table: a real <table> from 768px up, a stack of cards below.
 */
export function DataTable<T>({ columns, rows, rowKey, className, empty }: { columns: Column<T>[]; rows: T[]; rowKey: (row: T) => string; className?: string; empty?: ReactNode }) {
  if (rows.length === 0 && empty) return <>{empty}</>;
  return (
    <div className={className}>
      <div className="hidden overflow-x-auto rounded-lg border border-line md:block">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="bg-soft">
              {columns.map((c) => (
                <th key={c.key} className={cn("whitespace-nowrap px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-muted", c.className)}>
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={rowKey(r)} className="border-t border-line hover:bg-soft/50">
                {columns.map((c) => (
                  <td key={c.key} className={cn("px-4 py-3 align-middle", c.className)}>
                    {c.cell(r)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="grid gap-3 md:hidden">
        {rows.map((r) => (
          <li key={rowKey(r)} className="rounded-lg border border-line bg-card p-4">
            <dl className="grid gap-2">
              {columns
                .filter((c) => !c.hideOnMobile)
                .map((c) => (
                  <div key={c.key} className="flex items-center justify-between gap-4 text-sm">
                    <dt className="text-muted">{c.header}</dt>
                    <dd className="text-right">{c.cell(r)}</dd>
                  </div>
                ))}
            </dl>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Pagination({ page, pageCount, onPageChange, className }: { page: number; pageCount: number; onPageChange: (p: number) => void; className?: string }) {
  const pages = Array.from({ length: pageCount }, (_, i) => i + 1).filter((p) => p === 1 || p === pageCount || Math.abs(p - page) <= 1);
  const btn = "grid size-10 place-items-center rounded-full text-sm font-medium transition-colors disabled:opacity-40";
  return (
    <nav aria-label="Pagination" className={cn("flex items-center justify-center gap-1", className)}>
      <button type="button" className={cn(btn, "hover:bg-soft")} disabled={page <= 1} onClick={() => onPageChange(page - 1)} aria-label="Previous page">
        <ChevronLeft className="size-4" />
      </button>
      {pages.map((p, i) => (
        <span key={p} className="contents">
          {i > 0 && p - (pages[i - 1] ?? p) > 1 && <span className="px-1 text-muted">…</span>}
          <button type="button" onClick={() => onPageChange(p)} aria-current={p === page ? "page" : undefined} className={cn(btn, p === page ? "bg-btn-dark text-on-btn-dark" : "hover:bg-soft")}>
            {p}
          </button>
        </span>
      ))}
      <button type="button" className={cn(btn, "hover:bg-soft")} disabled={page >= pageCount} onClick={() => onPageChange(page + 1)} aria-label="Next page">
        <ChevronRight className="size-4" />
      </button>
    </nav>
  );
}
