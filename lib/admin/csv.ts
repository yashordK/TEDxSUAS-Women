import "server-only";
import { NextResponse } from "next/server";

function cell(v: unknown) {
  if (v === null || v === undefined) return "";
  const s = v instanceof Date ? v.toISOString() : typeof v === "boolean" ? (v ? "Yes" : "No") : String(v);
  // Neutralise spreadsheet formulas, then quote.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

/** Downloadable CSV of `rows`; `columns` maps row keys to headings. */
export function csvResponse(name: string, columns: [string, string][], rows: Record<string, unknown>[]) {
  const lines = [
    columns.map(([, h]) => cell(h)).join(","),
    ...rows.map((r) => columns.map(([k]) => cell(r[k])).join(",")),
  ];
  const stamp = new Date().toISOString().slice(0, 10);
  // BOM so Excel opens UTF-8 (Hindi names etc.) correctly.
  return new NextResponse("\uFEFF" + lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="tedxsuas-women-${name}-${stamp}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
