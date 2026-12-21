import { useSyncExternalStore } from 'react';
import { SHIPPED_THEMES, shippedTheme, type ThemeColorKey, type ThemeColors, type ThemeMode } from './themeCatalog';
import { sameName } from './nameRules';

export interface CustomTheme {
  id: string;
  name: string;
  mode: ThemeMode;
  /** Colors last saved. */
  colors: ThemeColors;
  startId: string;
}

export interface SessionTheme {
  id: string;
  mode: ThemeMode;
  /** Set when the chosen theme carries its own colors. Unedited Dark and Light use the theme classes. */
  colors?: ThemeColors;
}

interface PresetEdit {
  name: string;
  colors: ThemeColors;
}

let selected: SessionTheme | null = null;
let customThemes: CustomTheme[] = [];
/** Saved name and colors for a preset that has been changed. */
let presetSaved: Record<string, PresetEdit> = {};
/** Unsaved colors, keyed by theme id. */
let drafts: Record<string, ThemeColors> = {};
let nextCustom = 1;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function presetOriginal(id: string): PresetEdit | undefined {
  const theme = shippedTheme(id);
  return theme ? { name: theme.name, colors: theme.colors } : undefined;
}

function savedPreset(id: string): PresetEdit | undefined {
  return presetSaved[id] ?? presetOriginal(id);
}

function savedColors(id: string): ThemeColors | undefined {
  const custom = customThemes.find((theme) => theme.id === id);
  if (custom) return custom.colors;
  return savedPreset(id)?.colors;
}

function shownColors(id: string): ThemeColors | undefined {
  return drafts[id] ?? savedColors(id);
}

export function themeName(id: string): string {
  const custom = customThemes.find((theme) => theme.id === id);
  if (custom) return custom.name;
  return savedPreset(id)?.name ?? id;
}

export function themeColors(id: string): ThemeColors | undefined {
  return shownColors(id);
}

function applySelectedId(id: string) {
  const shipped = shippedTheme(id);
  if (shipped) {
    const colors = shownColors(id) ?? shipped.colors;
    const original = JSON.stringify(colors) === JSON.stringify(shipped.colors);
    const useClass = (shipped.id === 'dark' || shipped.id === 'light') && original;
    selected = useClass ? { id: shipped.id, mode: shipped.mode } : { id: shipped.id, mode: shipped.mode, colors };
    return;
  }
  const custom = customThemes.find((theme) => theme.id === id);
  if (!custom) return;
  selected = { id: custom.id, mode: custom.mode, colors: shownColors(custom.id) };
}

export function sessionTheme(): SessionTheme | null {
  return selected;
}

export function customThemeList(): CustomTheme[] {
  return customThemes;
}

export function customThemeColors(id: string): ThemeColors | undefined {
  return shownColors(id);
}

export function themeDirty(id: string): boolean {
  const saved = savedColors(id);
  const draft = drafts[id];
  if (!saved || !draft) return false;
  return JSON.stringify(draft) !== JSON.stringify(saved);
}

export function customThemeDirty(id: string): boolean {
  return themeDirty(id);
}

export function presetIsOriginal(id: string): boolean {
  const original = presetOriginal(id);
  const saved = savedPreset(id);
  if (!original || !saved) return false;
  return !drafts[id] && saved.name === original.name && JSON.stringify(saved.colors) === JSON.stringify(original.colors);
}

export function themeNames(exceptId?: string): string[] {
  const presets = SHIPPED_THEMES.filter((theme) => theme.id !== exceptId).map((theme) => themeName(theme.id));
  const custom = customThemes.filter((theme) => theme.id !== exceptId).map((theme) => theme.name);
  return [...presets, ...custom];
}

function nameIsTaken(name: string, exceptId?: string) {
  return themeNames(exceptId).some((item) => sameName(item, name));
}

/** Same copy naming as a pasted record: "Dark copy", then "Dark copy 2". */
export function themeCopyName(startName: string): string {
  const taken = themeNames();
  let name = `${startName} copy`;
  let n = 2;
  while (taken.some((item) => sameName(item, name))) name = `${startName} copy ${n++}`;
  return name;
}

export function selectTheme(id: string, fallbackMode: ThemeMode) {
  if (shippedTheme(id) || customThemes.some((theme) => theme.id === id)) {
    applySelectedId(id);
    emit();
    return;
  }
  selected = { id: fallbackMode, mode: fallbackMode };
  emit();
}

function startTheme(startId: string): { name: string; mode: ThemeMode; colors: ThemeColors } | null {
  const shipped = shippedTheme(startId);
  if (shipped) return { name: themeName(startId), mode: shipped.mode, colors: shownColors(startId) ?? shipped.colors };
  const custom = customThemes.find((theme) => theme.id === startId);
  if (!custom) return null;
  return { name: custom.name, mode: custom.mode, colors: shownColors(custom.id) ?? custom.colors };
}

/** Add a custom theme from a starting theme, using the name the person typed. */
export function createCustomTheme(startId: string, name: string): CustomTheme | null {
  const start = startTheme(startId);
  const trimmed = name.trim();
  if (!start || !trimmed || nameIsTaken(trimmed)) return null;
  const theme: CustomTheme = {
    id: `custom-${nextCustom++}`,
    name: trimmed,
    mode: start.mode,
    colors: { ...start.colors },
    startId,
  };
  customThemes = [...customThemes, theme];
  applySelectedId(theme.id);
  emit();
  return theme;
}

/** Add a custom theme whose colors come from a starting palette. */
export function createCustomThemeFromColors(name: string, colors: ThemeColors, mode: ThemeMode, startId: string): CustomTheme | null {
  const trimmed = name.trim();
  if (!trimmed || nameIsTaken(trimmed)) return null;
  const theme: CustomTheme = {
    id: `custom-${nextCustom++}`,
    name: trimmed,
    mode,
    colors: { ...colors },
    startId,
  };
  customThemes = [...customThemes, theme];
  applySelectedId(theme.id);
  emit();
  return theme;
}

/** Remove a custom theme. The current theme stays, so another theme has to be chosen first. */
export function deleteCustomTheme(id: string): boolean {
  if (selected?.id === id) return false;
  if (!customThemes.some((theme) => theme.id === id)) return false;
  customThemes = customThemes.filter((theme) => theme.id !== id);
  const { [id]: _draft, ...rest } = drafts;
  drafts = rest;
  emit();
  return true;
}

/** Copy a starting theme onto the Themes page and select it. Colors are edited there. */
export function createCustomThemeCopy(startId: string): CustomTheme | null {
  const start = startTheme(startId);
  if (!start) return null;
  return createCustomTheme(startId, themeCopyName(start.name));
}

export function setThemeColor(id: string, key: ThemeColorKey, color: string) {
  const current = shownColors(id);
  if (!current || current[key] === color) return;
  drafts = { ...drafts, [id]: { ...current, [key]: color } };
  if (selected?.id === id) applySelectedId(id);
  emit();
}

export function setCustomThemeColor(id: string, key: ThemeColorKey, color: string) {
  setThemeColor(id, key, color);
}

/** Keep a new theme name. Returns false when the name is blank or taken. */
export function renameTheme(id: string, name: string): boolean {
  const trimmed = name.trim();
  if (!trimmed || nameIsTaken(trimmed, id)) return false;
  if (themeName(id) === trimmed) return true;
  const custom = customThemes.find((theme) => theme.id === id);
  if (custom) {
    customThemes = customThemes.map((theme) => (theme.id === id ? { ...theme, name: trimmed } : theme));
  } else if (shippedTheme(id)) {
    const saved = savedPreset(id)!;
    presetSaved = { ...presetSaved, [id]: { ...saved, name: trimmed } };
  } else {
    return false;
  }
  emit();
  return true;
}

/** Keep the draft colors. Returns the colors from before this save, for undo. */
export function saveTheme(id: string): ThemeColors | null {
  const saved = savedColors(id);
  const draft = drafts[id];
  if (!saved || !draft || JSON.stringify(draft) === JSON.stringify(saved)) return null;
  const custom = customThemes.find((theme) => theme.id === id);
  if (custom) {
    customThemes = customThemes.map((theme) => (theme.id === id ? { ...theme, colors: { ...draft } } : theme));
  } else if (shippedTheme(id)) {
    const current = savedPreset(id)!;
    presetSaved = { ...presetSaved, [id]: { ...current, colors: { ...draft } } };
  } else {
    return null;
  }
  const { [id]: _dropped, ...rest } = drafts;
  drafts = rest;
  if (selected?.id === id) applySelectedId(id);
  emit();
  return saved;
}

export function saveCustomTheme(id: string): ThemeColors | null {
  return saveTheme(id);
}

export function revertTheme(id: string) {
  if (!drafts[id]) return;
  const { [id]: _dropped, ...rest } = drafts;
  drafts = rest;
  if (selected?.id === id) applySelectedId(id);
  emit();
}

export function revertCustomTheme(id: string) {
  revertTheme(id);
}

/** Put a preset back to the name and colors it shipped with. */
export function revertThemeOriginal(id: string) {
  if (!shippedTheme(id)) return;
  const { [id]: _saved, ...restSaved } = presetSaved;
  presetSaved = restSaved;
  const { [id]: _draft, ...restDrafts } = drafts;
  drafts = restDrafts;
  if (selected?.id === id) applySelectedId(id);
  emit();
}

/** Put a theme back to colors from before the last save. */
export function restoreTheme(id: string, colors: ThemeColors) {
  const custom = customThemes.find((theme) => theme.id === id);
  if (custom) {
    customThemes = customThemes.map((theme) => (theme.id === id ? { ...theme, colors: { ...colors } } : theme));
  } else if (shippedTheme(id)) {
    const current = savedPreset(id)!;
    presetSaved = { ...presetSaved, [id]: { ...current, colors: { ...colors } } };
  }
  const { [id]: _dropped, ...rest } = drafts;
  drafts = rest;
  if (selected?.id === id) applySelectedId(id);
  emit();
}

export function restoreCustomTheme(id: string, colors: ThemeColors) {
  restoreTheme(id, colors);
}

export function useSessionTheme(): SessionTheme | null {
  return useSyncExternalStore(subscribe, sessionTheme, sessionTheme);
}

export function useCustomThemes(): CustomTheme[] {
  return useSyncExternalStore(subscribe, customThemeList, customThemeList);
}

const draftSnapshot = () => drafts;
const presetSnapshot = () => presetSaved;

export function useCustomThemeDrafts(): Record<string, ThemeColors> {
  return useSyncExternalStore(subscribe, draftSnapshot, draftSnapshot);
}

export function useThemeDrafts(): Record<string, ThemeColors> {
  return useSyncExternalStore(subscribe, draftSnapshot, draftSnapshot);
}

export function usePresetEdits(): Record<string, PresetEdit> {
  return useSyncExternalStore(subscribe, presetSnapshot, presetSnapshot);
}
