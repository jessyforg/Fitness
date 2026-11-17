// Optional minus, then digits with an optional "." or "," part, or a bare fractional part (".5").
const DECIMAL = /^-?(?:\d+(?:[.,]\d*)?|[.,]\d+)$/;

/**
 * Parses user-entered decimal text. Accepts "." or "," as the decimal separator
 * (Android keyboards use "," in many locales). Returns null for empty or invalid text, never NaN.
 */
export function parseDecimal(text: string): number | null {
  const trimmed = text.trim();
  if (!DECIMAL.test(trimmed)) return null;
  const value = Number(trimmed.replace(',', '.'));
  return Number.isFinite(value) ? value : null;
}
