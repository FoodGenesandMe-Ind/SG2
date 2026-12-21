import { hexToHsv, hsvToHex, mixHex } from './color';
import type { ThemeColors, ThemeMode } from './themeCatalog';

export const PALETTE_KINDS = [
  { id: 'monochromatic', label: 'Monochromatic' },
  { id: 'complementary', label: 'Complementary' },
  { id: 'triadic', label: 'Triadic' },
  { id: 'analogous', label: 'Analogous' },
] as const;

export type PaletteKind = (typeof PALETTE_KINDS)[number]['id'];

function wrapHue(hue: number): number {
  return ((hue % 360) + 360) % 360;
}

function shade(hue: number, saturation: number, value: number): string {
  return hsvToHex(wrapHue(hue), Math.min(1, Math.max(0, saturation)), Math.min(1, Math.max(0, value)));
}

/** Colors shown on the harmony bar, derived from the color picked in the dialog. */
export function harmonyColors(kind: PaletteKind, seed: string): string[] {
  const { h, s, v } = hexToHsv(seed);
  const sat = s < 0.08 ? s : Math.max(s, 0.35);
  if (kind === 'monochromatic') {
    return [0.32, 0.5, 0.68, 0.86].map((step) => shade(h, sat, step));
  }
  if (kind === 'complementary') {
    return [shade(h, sat, Math.max(v, 0.45)), shade(h + 180, sat, Math.max(v, 0.45))];
  }
  if (kind === 'triadic') {
    return [0, 120, 240].map((offset) => shade(h + offset, sat, Math.max(v, 0.45)));
  }
  return [-30, 0, 30, 60].map((offset) => shade(h + offset, sat, Math.max(v, 0.45)));
}

/** Keep the accent readable on the current light or dark surfaces. */
function usableAccent(seed: string, mode: ThemeMode): string {
  const { h, s, v } = hexToHsv(seed);
  if (mode === 'dark' && v < 0.48) return shade(h, Math.max(s, 0.38), 0.64);
  if (mode === 'light' && (v > 0.72 || s < 0.18)) return shade(h, Math.max(s, 0.42), Math.min(v, 0.5));
  return seed;
}

/**
 * Build a theme from a harmony. Surfaces and text stay with the theme showing now.
 * The accent follows the picked color. A second harmony color tints the selected row.
 */
export function themeFromPalette(base: ThemeColors, mode: ThemeMode, kind: PaletteKind, seed: string): ThemeColors {
  const bar = harmonyColors(kind, seed);
  const accent = usableAccent(seed, mode);
  const second = bar[1] ?? accent;
  const accentHover = mode === 'dark' ? mixHex(accent, '#ffffff', 0.18) : mixHex(accent, '#000000', 0.16);
  const accentSubtle = mixHex(base.bg, accent, mode === 'dark' ? 0.28 : 0.18);
  const selected = mixHex(base.bg, second, mode === 'dark' ? 0.32 : 0.2);
  return {
    ...base,
    accent,
    accentHover,
    accentSubtle,
    rowSelected: selected,
    navActive: selected,
  };
}
