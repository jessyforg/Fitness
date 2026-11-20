export type CsvValue = string | number | null;

/** One field, quoted when it contains a comma, quote or line break (RFC 4180). */
export function csvField(value: CsvValue): string {
  if (value === null) return '';
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/**
 * A CSV document with a header row. Lines end in CRLF, as spreadsheets expect; a leading
 * byte-order mark makes Excel read UTF-8 names correctly.
 */
export function toCsv(header: string[], rows: CsvValue[][]): string {
  const lines = [header, ...rows].map((row) => row.map(csvField).join(','));
  return `﻿${lines.join('\r\n')}\r\n`;
}
