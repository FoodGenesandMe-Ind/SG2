import { useSyncExternalStore } from 'react';
import { THEME_FAMILIES, familyForColorId, shippedFamily, shippedTheme, type ThemeColorKey, type ThemeColors, type ThemeMode } from './themeCatalog';
import { sameName } from './nameRules';

export interface CustomTheme {
  id: string;
  name: string;
  /** Dark colors last saved. */
  dark: ThemeColors;
  /** Light colors last saved. */
  light: ThemeColors;
  startId: string;
}

export interface SessionTheme {
  id: string;
  mode: ThemeMode;
  /** The theme family showing now. Dark and Light of that family share this id. */
  familyId: string;
  /** Set when the chosen theme carries its own colors. Unedited Dark and Light use the theme classes. */
  colors?: ThemeColors;
}

interface PresetEdit {
  name: string;
  colors: ThemeColors;
}

let selected: SessionTheme | null = null;
let customThemes: CustomTheme[] = [];
/** Saved name for a shipped theme family. */
let familyNames: Record<string, string> = {};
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

function customColorId(themeId: string, mode: ThemeMode) {
  return `${themeId}-${mode}`;
}

function customFromColorId(id: string): { theme: CustomTheme; mode: ThemeMode } | undefined {
  const theme = customThemes.find((item) => id === customColorId(item.id, 'dark') || id === customColorId(item.id, 'light') || item.id === id);
  if (!theme) return undefined;
  const mode: ThemeMode = id.endsWith('-light') ? 'light' : 'dark';
  return { theme, mode };
}

function savedColors(id: string): ThemeColors | undefined {
  const custom = customFromColorId(id);
  if (custom) return custom.mode === 'light' ? custom.theme.light : custom.theme.dark;
  return savedPreset(id)?.colors;
}

function shownColors(id: string): ThemeColors | undefined {
  return drafts[id] ?? savedColors(id);
}

export function themeName(id: string): string {
  const custom = customThemes.find((theme) => theme.id === id) ?? customFromColorId(id)?.theme;
  if (custom) return custom.name;
  const family = shippedFamily(id) ?? familyForColorId(id);
  if (family) return familyNames[family.id] ?? family.name;
  return savedPreset(id)?.name ?? id;
}

export function themeFamilyId(id: string): string {
  if (customThemes.some((theme) => theme.id === id)) return id;
  const custom = customFromColorId(id);
  if (custom) return custom.theme.id;
  return (shippedFamily(id) ?? familyForColorId(id))?.id ?? id;
}

export function colorIdFor(familyId: string, mode: ThemeMode): string {
  const shipped = shippedFamily(familyId);
  if (shipped) return mode === 'light' ? shipped.light : shipped.dark;
  if (customThemes.some((theme) => theme.id === familyId)) return customColorId(familyId, mode);
  return familyId;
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
    const familyId = familyForColorId(shipped.id)?.id ?? shipped.id;
    selected = useClass ? { id: shipped.id, mode: shipped.mode, familyId } : { id: shipped.id, mode: shipped.mode, familyId, colors };
    return;
  }
  const custom = customFromColorId(id);
  if (!custom) return;
  const colorId = customColorId(custom.theme.id, custom.mode);
  selected = { id: colorId, mode: custom.mode, familyId: custom.theme.id, colors: shownColors(colorId) };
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
  const family = shippedFamily(id) ?? familyForColorId(id);
  if (!family) return false;
  const nameOriginal = (familyNames[family.id] ?? family.name) === family.name;
  return nameOriginal && [family.dark, family.light].every((colorId) => {
    const original = presetOriginal(colorId);
    const saved = savedPreset(colorId);
    return !!original && !!saved && !drafts[colorId] && JSON.stringify(saved.colors) === JSON.stringify(original.colors);
  });
}

export function themeNames(exceptId?: string): string[] {
  const presets = THEME_FAMILIES.filter((family) => family.id !== exceptId).map((family) => themeName(family.id));
  const custom = customThemes.filter((theme) => theme.id !== exceptId).map((theme) => theme.name);
  return [...presets, ...custom];
}

export function themeFamilyDirty(familyId: string): boolean {
  return themeDirty(colorIdFor(familyId, 'dark')) || themeDirty(colorIdFor(familyId, 'light'));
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
  const familyId = themeFamilyId(id);
  if (shippedFamily(familyId) || customThemes.some((theme) => theme.id === familyId)) {
    const mode = selected?.mode ?? fallbackMode;
    applySelectedId(colorIdFor(familyId, mode));
    emit();
    return;
  }
  selected = { id: fallbackMode, mode: fallbackMode, familyId: 'studio' };
  emit();
}

/** Switch the showing theme between its dark set and its light set. */
export function setThemeMode(mode: ThemeMode, fallbackMode: ThemeMode) {
  const familyId = selected?.familyId ?? 'studio';
  if (!selected) selected = { id: fallbackMode, mode: fallbackMode, familyId: 'studio' };
  applySelectedId(colorIdFor(familyId, mode));
  emit();
}

function startTheme(startId: string): { name: string; dark: ThemeColors; light: ThemeColors } | null {
  const familyId = themeFamilyId(startId);
  const shipped = shippedFamily(familyId);
  if (shipped) {
    return {
      name: themeName(familyId),
      dark: shownColors(shipped.dark) ?? shippedTheme(shipped.dark)!.colors,
      light: shownColors(shipped.light) ?? shippedTheme(shipped.light)!.colors,
    };
  }
  const custom = customThemes.find((theme) => theme.id === familyId);
  if (!custom) return null;
  return {
    name: custom.name,
    dark: shownColors(customColorId(custom.id, 'dark')) ?? custom.dark,
    light: shownColors(customColorId(custom.id, 'light')) ?? custom.light,
  };
}

/** Add a custom theme from a starting theme, using the name the person typed. Creates dark and light. */
export function createCustomTheme(startId: string, name: string): CustomTheme | null {
  const start = startTheme(startId);
  const trimmed = name.trim();
  if (!start || !trimmed || nameIsTaken(trimmed)) return null;
  const theme: CustomTheme = {
    id: `custom-${nextCustom++}`,
    name: trimmed,
    dark: { ...start.dark },
    light: { ...start.light },
    startId: themeFamilyId(startId),
  };
  customThemes = [...customThemes, theme];
  applySelectedId(customColorId(theme.id, selected?.mode ?? 'dark'));
  emit();
  return theme;
}

/** Add a custom theme whose dark and light colors come from a starting palette. */
export function createCustomThemeFromColors(name: string, dark: ThemeColors, light: ThemeColors, startId: string): CustomTheme | null {
  const trimmed = name.trim();
  if (!trimmed || nameIsTaken(trimmed)) return null;
  const theme: CustomTheme = {
    id: `custom-${nextCustom++}`,
    name: trimmed,
    dark: { ...dark },
    light: { ...light },
    startId: themeFamilyId(startId),
  };
  customThemes = [...customThemes, theme];
  applySelectedId(customColorId(theme.id, selected?.mode ?? 'dark'));
  emit();
  return theme;
}

/** Remove a custom theme. The current theme stays, so another theme has to be chosen first. */
export function deleteCustomTheme(id: string): boolean {
  if (selected?.familyId === id) return false;
  if (!customThemes.some((theme) => theme.id === id)) return false;
  customThemes = customThemes.filter((theme) => theme.id !== id);
  const dark = customColorId(id, 'dark');
  const light = customColorId(id, 'light');
  const { [dark]: _dark, [light]: _light, ...rest } = drafts;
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
  } else if (shippedFamily(id)) {
    familyNames = { ...familyNames, [id]: trimmed };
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
  const custom = customFromColorId(id);
  if (custom) {
    customThemes = customThemes.map((theme) =>
      theme.id === custom.theme.id ? { ...theme, [custom.mode]: { ...draft } } : theme,
    );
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
  const family = shippedFamily(id) ?? familyForColorId(id);
  if (!family) return;
  const { [family.id]: _name, ...restNames } = familyNames;
  familyNames = restNames;
  const { [family.dark]: _darkSaved, [family.light]: _lightSaved, ...restSaved } = presetSaved;
  presetSaved = restSaved;
  const { [family.dark]: _darkDraft, [family.light]: _lightDraft, ...restDrafts } = drafts;
  drafts = restDrafts;
  if (selected?.familyId === family.id) applySelectedId(colorIdFor(family.id, selected.mode));
  emit();
}

export function saveThemeFamily(familyId: string): { dark: ThemeColors; light: ThemeColors } | null {
  const darkId = colorIdFor(familyId, 'dark');
  const lightId = colorIdFor(familyId, 'light');
  const before = { dark: savedColors(darkId), light: savedColors(lightId) };
  if (!before.dark || !before.light) return null;
  const darkDraft = drafts[darkId];
  const lightDraft = drafts[lightId];
  if (!darkDraft && !lightDraft) return null;
  if (darkDraft) saveTheme(darkId);
  if (lightDraft) saveTheme(lightId);
  return { dark: before.dark, light: before.light };
}

export function revertThemeFamily(familyId: string) {
  revertTheme(colorIdFor(familyId, 'dark'));
  revertTheme(colorIdFor(familyId, 'light'));
}

export function restoreThemeFamily(familyId: string, colors: { dark: ThemeColors; light: ThemeColors }) {
  restoreTheme(colorIdFor(familyId, 'dark'), colors.dark);
  restoreTheme(colorIdFor(familyId, 'light'), colors.light);
}

/** Put a theme back to colors from before the last save. */
export function restoreTheme(id: string, colors: ThemeColors) {
  const custom = customFromColorId(id);
  if (custom) {
    customThemes = customThemes.map((theme) =>
      theme.id === custom.theme.id ? { ...theme, [custom.mode]: { ...colors } } : theme,
    );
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

/** Everything a theme action can change, for undo. */
export interface ThemeSnapshot {
  selected: SessionTheme | null;
  customThemes: CustomTheme[];
  familyNames: Record<string, string>;
  presetSaved: Record<string, { name: string; colors: ThemeColors }>;
  drafts: Record<string, ThemeColors>;
  nextCustom: number;
}

export function snapshotThemes(): ThemeSnapshot {
  return structuredClone({ selected, customThemes, familyNames, presetSaved, drafts, nextCustom });
}

export function restoreThemes(snapshot: ThemeSnapshot) {
  selected = snapshot.selected;
  customThemes = snapshot.customThemes;
  familyNames = snapshot.familyNames;
  presetSaved = snapshot.presetSaved;
  drafts = snapshot.drafts;
  nextCustom = snapshot.nextCustom;
  emit();
}
