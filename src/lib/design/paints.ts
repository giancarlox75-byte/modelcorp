/** A row of paint_colors as the studio and the paint library use it. */
export interface PaintColorRow {
  id: string;
  brand: string;
  code: string | null;
  name: string;
  hex: string;
  collection: string | null;
  lrv: number | null;
  source_url: string | null;
  active: boolean;
}

export const PAINT_COLUMNS = "id, brand, code, name, hex, collection, lrv, source_url, active";

export const paintTitle = (p: { brand?: string | null; code?: string | null; name: string }) => [p.brand, p.code, p.name].filter(Boolean).join(" ");

/** Relative luminance, for choosing readable text on a swatch. */
export function isDark(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 140;
}
