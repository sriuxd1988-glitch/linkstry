/**
 * CSV files for the admin data export. Safe to open in Excel or Google Sheets: a cell starting with = + - @ (which a
 * spreadsheet would run as a formula) gets a leading apostrophe, so text typed by visitors can't run as a formula.
 */

export type CsvValue = string | number | boolean | Date | null | undefined;

export function csvCell(v: CsvValue): string {
  if (v === null || v === undefined) return '';
  let s = v instanceof Date ? v.toISOString() : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** A CSV file with a header row; starts with a byte-order mark so Excel reads accents and ₹ correctly */
export function toCsv<T>(rows: T[], columns: { header: string; value: (row: T) => CsvValue }[]): string {
  const lines = [columns.map((c) => csvCell(c.header)).join(','), ...rows.map((r) => columns.map((c) => csvCell(c.value(r))).join(','))];
  return `﻿${lines.join('\r\n')}\r\n`;
}
