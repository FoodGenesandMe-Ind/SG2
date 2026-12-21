import { hexToHsv, hsvToHex } from './color';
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

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function shade(hue: number, saturation: number, value: number): string {
  return hsvToHex(wrapHue(hue), clamp(saturation, 0, 1), clamp(value, 0, 1));
}

/** Hues that belong to this harmony, starting with the picked color. */
function harmonyHues(kind: PaletteKind, hue: number): number[] {
  if (kind === 'complementary') return [hue, hue + 180];
  if (kind === 'triadic') return [hue, hue + 120, hue + 240];
  if (kind === 'analogous') return [hue - 30, hue, hue + 30, hue + 60];
  return [hue, hue, hue, hue];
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

/**
 * Build every theme swatch from the picked color and the harmony.
 * Dark and light keep the current mode's contrast: dark surfaces with light text, or the reverse.
 * Monochromatic keeps one hue. The other harmonies place their extra hues on selected, hover, and accent roles.
 */
export function themeFromPalette(mode: ThemeMode, kind: PaletteKind, seed: string): ThemeColors {
  const picked = hexToHsv(seed);
  const hues = harmonyHues(kind, picked.h);
  const main = hues[kind === 'analogous' ? 1 : 0] ?? picked.h;
  const second = hues[kind === 'analogous' ? 2 : 1] ?? main;
  const third = hues[kind === 'triadic' ? 2 : kind === 'analogous' ? 3 : 0] ?? main;
  const chroma = picked.s < 0.08 ? picked.s : Math.max(picked.s, 0.42);
  const dark = mode === 'dark';

  const surfaceSat = chroma * (dark ? 0.55 : 0.28);
  const textSat = chroma * (dark ? 0.16 : 0.38);
  const accentValue = dark ? Math.max(picked.v, 0.58) : Math.min(Math.max(picked.v, 0.42), 0.62);
  const accentSat = picked.s < 0.08 ? picked.s : Math.max(picked.s, 0.5);

  const bg = shade(main, surfaceSat, dark ? 0.14 : 0.94);
  const surface = shade(main, surfaceSat * 0.92, dark ? 0.18 : 0.98);
  const text = shade(main, textSat, dark ? 0.93 : 0.16);
  const accent = shade(main, accentSat, accentValue);

  return {
    bg,
    surface,
    surfaceRaised: shade(main, surfaceSat * 0.85, dark ? 0.23 : 1),
    surfaceSunken: shade(main, surfaceSat * 1.05, dark ? 0.1 : 0.9),
    border: shade(main, surfaceSat * 0.8, dark ? 0.3 : 0.82),
    borderStrong: shade(main, surfaceSat * 0.75, dark ? 0.4 : 0.72),
    text,
    textMuted: shade(main, textSat * 1.15, dark ? 0.72 : 0.38),
    textSubtle: shade(main, textSat * 1.2, dark ? 0.52 : 0.52),
    textInverse: shade(main, surfaceSat, dark ? 0.12 : 0.98),
    chrome: shade(main, surfaceSat * 1.05, dark ? 0.11 : 0.9),
    chromeText: text,
    chromeMuted: shade(main, textSat * 1.1, dark ? 0.64 : 0.42),
    nav: shade(main, surfaceSat * 0.95, dark ? 0.16 : 0.92),
    navActive: shade(second, chroma * 0.62, dark ? 0.3 : 0.84),
    rowAlt: shade(main, surfaceSat * 0.9, dark ? 0.19 : 0.96),
    rowHover: shade(third, surfaceSat * 0.95, dark ? 0.25 : 0.9),
    rowSelected: shade(second, chroma * 0.58, dark ? 0.32 : 0.86),
    accent,
    accentHover: shade(main, accentSat, dark ? Math.min(1, accentValue + 0.12) : Math.max(0.28, accentValue - 0.1)),
    accentSubtle: shade(second, chroma * 0.5, dark ? 0.28 : 0.88),
  };
}
