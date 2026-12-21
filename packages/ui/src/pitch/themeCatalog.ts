/** Color slots a theme sets. Values match the shipped theme classes in directions.css. */
export const THEME_COLORS = [
  { key: 'bg', label: 'Background', token: '--sgp-color-bg' },
  { key: 'surface', label: 'Surface', token: '--sgp-color-surface' },
  { key: 'surfaceRaised', label: 'Raised surface', token: '--sgp-color-surface-raised' },
  { key: 'surfaceSunken', label: 'Sunken surface', token: '--sgp-color-surface-sunken' },
  { key: 'border', label: 'Border', token: '--sgp-color-border' },
  { key: 'borderStrong', label: 'Strong border', token: '--sgp-color-border-strong' },
  { key: 'text', label: 'Text', token: '--sgp-color-text' },
  { key: 'textMuted', label: 'Muted text', token: '--sgp-color-text-muted' },
  { key: 'textSubtle', label: 'Subtle text', token: '--sgp-color-text-subtle' },
  { key: 'textInverse', label: 'Inverse text', token: '--sgp-color-text-inverse' },
  { key: 'chrome', label: 'Top bar', token: '--sgp-color-chrome' },
  { key: 'chromeText', label: 'Top bar text', token: '--sgp-color-chrome-text' },
  { key: 'chromeMuted', label: 'Top bar muted text', token: '--sgp-color-chrome-muted' },
  { key: 'nav', label: 'Navigation', token: '--sgp-color-nav' },
  { key: 'navActive', label: 'Active navigation', token: '--sgp-color-nav-active' },
  { key: 'rowAlt', label: 'Alternate row', token: '--sgp-color-row-alt' },
  { key: 'rowHover', label: 'Hover row', token: '--sgp-color-row-hover' },
  { key: 'rowSelected', label: 'Selected row', token: '--sgp-color-row-selected' },
  { key: 'accent', label: 'Accent', token: '--sgp-color-accent' },
  { key: 'accentHover', label: 'Accent hover', token: '--sgp-color-accent-hover' },
  { key: 'accentSubtle', label: 'Accent subtle', token: '--sgp-color-accent-subtle' },
] as const;

export type ThemeColorKey = (typeof THEME_COLORS)[number]['key'];
export type ThemeColors = Record<ThemeColorKey, string>;
export type ThemeMode = 'dark' | 'light';

export interface ShippedTheme {
  id: string;
  name: string;
  mode: ThemeMode;
  colors: ThemeColors;
}

const studioDark: ThemeColors = {
  bg: '#1c1c1c',
  surface: '#242424',
  surfaceRaised: '#2c2c2c',
  surfaceSunken: '#171717',
  border: '#353535',
  borderStrong: '#4a4a4a',
  text: '#e2e2e2',
  textMuted: '#a3a3a3',
  textSubtle: '#6e6e6e',
  textInverse: '#171717',
  chrome: '#191919',
  chromeText: '#e2e2e2',
  chromeMuted: '#8c8c8c',
  nav: '#202020',
  navActive: '#333333',
  rowAlt: '#282828',
  rowHover: '#303030',
  rowSelected: '#1c3633',
  accent: '#3fb0a7',
  accentHover: '#55c4bb',
  accentSubtle: '#1c3633',
};

const studioLight: ThemeColors = {
  bg: '#e9e9e9',
  surface: '#f6f6f6',
  surfaceRaised: '#ffffff',
  surfaceSunken: '#e0e0e0',
  border: '#d2d2d2',
  borderStrong: '#bababa',
  text: '#222222',
  textMuted: '#5a5a5a',
  textSubtle: '#8a8a8a',
  textInverse: '#ffffff',
  chrome: '#dedede',
  chromeText: '#222222',
  chromeMuted: '#666666',
  nav: '#e4e4e4',
  navActive: '#d0d0d0',
  rowAlt: '#efefef',
  rowHover: '#e6e6e6',
  rowSelected: '#d3ebe9',
  accent: '#1d877f',
  accentHover: '#17736c',
  accentSubtle: '#d3ebe9',
};

const classicDark: ThemeColors = {
  bg: '#1a1c1f',
  surface: '#222529',
  surfaceRaised: '#2a2e33',
  surfaceSunken: '#16181b',
  border: '#33383f',
  borderStrong: '#49505a',
  text: '#e7e9ec',
  textMuted: '#a2aab4',
  textSubtle: '#6f7882',
  textInverse: '#16181b',
  chrome: '#101214',
  chromeText: '#e7e9ec',
  chromeMuted: '#8d96a1',
  nav: '#1e2124',
  navActive: '#233a5c',
  rowAlt: '#24272b',
  rowHover: '#2a2f35',
  rowSelected: '#233a5c',
  accent: '#4b93ff',
  accentHover: '#6aa6ff',
  accentSubtle: '#233a5c',
};

const classicLight: ThemeColors = {
  bg: '#eef0f3',
  surface: '#ffffff',
  surfaceRaised: '#ffffff',
  surfaceSunken: '#e6e9ed',
  border: '#d9dde3',
  borderStrong: '#bfc5ce',
  text: '#1d2127',
  textMuted: '#56606c',
  textSubtle: '#8a939e',
  textInverse: '#ffffff',
  chrome: '#23272d',
  chromeText: '#eef0f3',
  chromeMuted: '#a5adb8',
  nav: '#f7f8fa',
  navActive: '#dce9fd',
  rowAlt: '#fafbfc',
  rowHover: '#f1f5fb',
  rowSelected: '#dce9fd',
  accent: '#2b7de9',
  accentHover: '#1f6bd1',
  accentSubtle: '#dce9fd',
};

const boldDark: ThemeColors = {
  bg: '#111317',
  surface: '#191c21',
  surfaceRaised: '#21252c',
  surfaceSunken: '#0d0f12',
  border: '#282d35',
  borderStrong: '#3a414c',
  text: '#f0f1f4',
  textMuted: '#a8afbb',
  textSubtle: '#6a7282',
  textInverse: '#111317',
  chrome: '#0a0b0d',
  chromeText: '#f0f1f4',
  chromeMuted: '#8a91a0',
  nav: '#14161a',
  navActive: '#3a2416',
  rowAlt: '#1c1f25',
  rowHover: '#22262d',
  rowSelected: '#3a2416',
  accent: '#ff8a3d',
  accentHover: '#ff9e5e',
  accentSubtle: '#3a2416',
};

/** Mid-century modern: cream, teak, avocado, and burnt orange. */
const vintageLight: ThemeColors = {
  bg: '#f0e6d2',
  surface: '#f7f0e2',
  surfaceRaised: '#fff8ec',
  surfaceSunken: '#e4d7c0',
  border: '#d4c4a8',
  borderStrong: '#b7a486',
  text: '#3a2e28',
  textMuted: '#6d5c50',
  textSubtle: '#9a8778',
  textInverse: '#fff8ec',
  chrome: '#5c4636',
  chromeText: '#f7f0e2',
  chromeMuted: '#d2c2ae',
  nav: '#ebe0cc',
  navActive: '#e2c9a4',
  rowAlt: '#f4ecdc',
  rowHover: '#eadfcb',
  rowSelected: '#dce8c8',
  accent: '#c4622d',
  accentHover: '#a85224',
  accentSubtle: '#f0d8b8',
};

const vintageDark: ThemeColors = {
  bg: '#2a2420',
  surface: '#342c27',
  surfaceRaised: '#3e342e',
  surfaceSunken: '#221c19',
  border: '#4a3f38',
  borderStrong: '#65564c',
  text: '#f0e6d6',
  textMuted: '#c4b4a2',
  textSubtle: '#8d7d70',
  textInverse: '#221c19',
  chrome: '#1e1916',
  chromeText: '#f0e6d6',
  chromeMuted: '#a89888',
  nav: '#2e2723',
  navActive: '#4a3a28',
  rowAlt: '#322a26',
  rowHover: '#3a312c',
  rowSelected: '#3d4a32',
  accent: '#d4a017',
  accentHover: '#e0b43a',
  accentSubtle: '#3d4a32',
};

const boldLight: ThemeColors = {
  bg: '#f4f4f1',
  surface: '#ffffff',
  surfaceRaised: '#ffffff',
  surfaceSunken: '#ecece7',
  border: '#e0e0da',
  borderStrong: '#c7c7bf',
  text: '#151618',
  textMuted: '#55585e',
  textSubtle: '#898c92',
  textInverse: '#ffffff',
  chrome: '#151618',
  chromeText: '#f4f4f1',
  chromeMuted: '#a3a5aa',
  nav: '#fbfbf9',
  navActive: '#fde5d3',
  rowAlt: '#fbfbf9',
  rowHover: '#f7f3ee',
  rowSelected: '#fde5d3',
  accent: '#e5661a',
  accentHover: '#cc5712',
  accentSubtle: '#fde5d3',
};

/** Shipped themes. Dark and Light are Studio neutral. Classic and Bold are the approved alternatives. Vintage is a mid-century pair. */
export const SHIPPED_THEMES: ShippedTheme[] = [
  { id: 'dark', name: 'Dark', mode: 'dark', colors: studioDark },
  { id: 'light', name: 'Light', mode: 'light', colors: studioLight },
  { id: 'classic-dark', name: 'Classic Dark', mode: 'dark', colors: classicDark },
  { id: 'classic-light', name: 'Classic Light', mode: 'light', colors: classicLight },
  { id: 'bold-dark', name: 'Bold Dark', mode: 'dark', colors: boldDark },
  { id: 'bold-light', name: 'Bold Light', mode: 'light', colors: boldLight },
  { id: 'vintage-dark', name: 'Vintage Dark', mode: 'dark', colors: vintageDark },
  { id: 'vintage-light', name: 'Vintage Light', mode: 'light', colors: vintageLight },
];

/** One theme holds a dark set and a light set. The corner toggle chooses which set is showing. */
export const THEME_FAMILIES = [
  { id: 'studio', name: 'Studio', dark: 'dark', light: 'light' },
  { id: 'classic', name: 'Classic', dark: 'classic-dark', light: 'classic-light' },
  { id: 'bold', name: 'Bold', dark: 'bold-dark', light: 'bold-light' },
  { id: 'vintage', name: 'Vintage', dark: 'vintage-dark', light: 'vintage-light' },
] as const;

export type ThemeFamilyId = (typeof THEME_FAMILIES)[number]['id'];

export function shippedFamily(id: string) {
  return THEME_FAMILIES.find((family) => family.id === id);
}

export function familyForColorId(colorId: string) {
  return THEME_FAMILIES.find((family) => family.dark === colorId || family.light === colorId);
}

export function shippedTheme(id: string): ShippedTheme | undefined {
  return SHIPPED_THEMES.find((theme) => theme.id === id);
}

/** Inline token overrides for a custom color set. */
export function themeColorStyle(colors: ThemeColors): Record<string, string> {
  const style: Record<string, string> = {};
  for (const slot of THEME_COLORS) style[slot.token] = colors[slot.key];
  return style;
}

export function themeSwatches(colors: ThemeColors): string[] {
  return [...new Set(THEME_COLORS.map((slot) => colors[slot.key]))];
}
