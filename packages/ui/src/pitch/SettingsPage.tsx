import { tables } from '@sgp/mock-data';
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { CustomThemeDialog } from './CustomThemeDialog';
import { Icon } from './Icon';
import {
  setProjectsMayCustomizeDetailPages,
  setProjectsMayCustomizeStatuses,
  useProjectsMayCustomizeDetailPages,
  useProjectsMayCustomizeStatuses,
} from './companySettingsStore';
import { setTableInGlobalSearch, useExcludedSearchTables } from './globalSearchStore';
import { hexToHsl, hexToHsv, hexToRgb, hslToHex, hsvToHex, normalizeHex, rgbToHex } from './color';
import { blankName, nameTaken } from './nameRules';
import { THUMB_SIZE, ThumbSizeSlider } from './PageControls';
import { tableIcon } from './records';
import { SHIPPED_THEMES, THEME_COLORS, themeSwatches, type ThemeColorKey, type ThemeColors, type ThemeMode } from './themeCatalog';
import {
  deleteCustomTheme,
  presetIsOriginal,
  renameTheme,
  restoreTheme,
  revertTheme,
  revertThemeOriginal,
  saveTheme,
  selectTheme,
  setThemeColor,
  themeColors,
  themeDirty,
  themeName,
  themeNames,
  useCustomThemes,
  usePresetEdits,
  useSessionTheme,
  useThemeDrafts,
} from './themeStore';

const fileTab = (selected: boolean) =>
  `relative z-10 -mb-px flex items-center gap-1.5 rounded-t-md border px-3 text-sm ${
    selected
      ? 'border-line-strong border-b-0 bg-surface-raised font-medium text-fg'
      : 'border-transparent text-fg-muted hover:text-fg'
  }`;

const filePanel = 'flex min-h-0 flex-1 flex-col overflow-hidden rounded-b-md rounded-tr-md border border-line-strong bg-surface-raised';

const TAB_HEIGHT = { height: 'calc(var(--sgp-row-compact) + 0.5rem)' };

const STATUS_TOGGLE = 'Allow Projects to customize their own system Status fields.';
const DETAIL_TOGGLE = 'Allow Projects to customize their own Detail Pages.';

/** 25% smaller than the previous default, on the same step the Thumbnail size slider uses. */
const SWATCH_SIZE_DEFAULT = 72;
/** Wide enough for the longest swatch label, and never narrower than the swatch. */
const SWATCH_LABEL_WIDTH = 144;

const SWATCH_MOTION_MS = 200;

function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function flySwatch(node: HTMLElement, from: DOMRect, to: DOMRect) {
  const dx = from.left - to.left;
  const dy = from.top - to.top;
  return node.animate(
    [
      { transform: `translate(${dx}px, ${dy}px)`, transformOrigin: 'top left' },
      { transform: 'none', transformOrigin: 'top left' },
    ],
    { duration: prefersReducedMotion() ? 0 : SWATCH_MOTION_MS, easing: 'cubic-bezier(0.2, 0, 0, 1)' },
  ).finished;
}

function ThemeSwatches({
  name,
  colors,
  size,
  openKey,
  onOpen,
  onClose,
  picker,
}: {
  name: string;
  colors: ThemeColors;
  size: number;
  openKey?: ThemeColorKey | null;
  onOpen?: (key: ThemeColorKey) => void;
  onClose?: () => void;
  picker?: ReactNode;
}) {
  const column = Math.max(size + 16, SWATCH_LABEL_WIDTH);
  const gridRef = useRef<HTMLUListElement>(null);
  const slotRefs = useRef<Partial<Record<ThemeColorKey, HTMLLIElement | null>>>({});
  const editRef = useRef<HTMLLIElement>(null);
  const moverRef = useRef<HTMLDivElement>(null);
  const [columns, setColumns] = useState(1);
  const [shownKey, setShownKey] = useState<ThemeColorKey | null>(null);
  const [phase, setPhase] = useState<'idle' | 'opening' | 'open' | 'closing'>('idle');
  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    const measure = () => {
      const gap = 16;
      const next = Math.max(1, Math.floor((grid.clientWidth + gap) / (column + gap)));
      setColumns(next);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(grid);
    return () => observer.disconnect();
  }, [column]);

  useLayoutEffect(() => {
    if (!openKey || shownKey === openKey) return;
    if (shownKey) {
      setShownKey(null);
      setPhase('idle');
      return;
    }
    const source = slotRefs.current[openKey]?.getBoundingClientRect();
    setShownKey(openKey);
    setPhase('opening');
    requestAnimationFrame(() => {
      const row = editRef.current;
      const mover = moverRef.current;
      if (!row || !mover || !source) {
        setPhase('open');
        return;
      }
      const height = row.scrollHeight;
      const rowMotion = row.animate(
        [
          { height: '0px', opacity: 0 },
          { height: `${height}px`, opacity: 1 },
        ],
        { duration: prefersReducedMotion() ? 0 : SWATCH_MOTION_MS, easing: 'cubic-bezier(0.2, 0, 0, 1)' },
      );
      rowMotion.finished.finally(() => {
        row.style.height = '';
        row.style.opacity = '';
      });
      const dest = mover.getBoundingClientRect();
      void flySwatch(mover, source, dest).finally(() => setPhase('open'));
    });
  }, [openKey, shownKey]);

  const close = () => {
    if (!shownKey || phase === 'closing') return;
    const source = moverRef.current?.getBoundingClientRect();
    const dest = slotRefs.current[shownKey]?.getBoundingClientRect();
    const row = editRef.current;
    const mover = moverRef.current;
    setPhase('closing');
    const finish = () => {
      setShownKey(null);
      setPhase('idle');
      onClose?.();
    };
    if (!source || !dest || !row || !mover) {
      finish();
      return;
    }
    const height = row.getBoundingClientRect().height;
    void flySwatch(mover, dest, source).finally(() => {
      const collapse = row.animate(
        [
          { height: `${height}px`, opacity: 1 },
          { height: '0px', opacity: 0 },
        ],
        { duration: prefersReducedMotion() ? 0 : SWATCH_MOTION_MS, easing: 'cubic-bezier(0.2, 0, 0, 1)' },
      );
      void collapse.finished.finally(finish);
    });
  };

  useEffect(() => {
    if (!shownKey) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const openIndex = shownKey ? THEME_COLORS.findIndex((slot) => slot.key === shownKey) : -1;
  const rowEnd = openIndex < 0 ? -1 : Math.min(THEME_COLORS.length - 1, (Math.floor(openIndex / columns) + 1) * columns - 1);
  const openSlot = shownKey ? THEME_COLORS.find((slot) => slot.key === shownKey) : undefined;

  return (
    <ul
      ref={gridRef}
      className="mt-2 grid justify-start gap-x-4 gap-y-4 px-1"
      style={{ gridTemplateColumns: `repeat(auto-fill, ${column}px)` }}
      aria-label={`${name} colors`}
    >
      {THEME_COLORS.map((slot, index) => {
        const away = shownKey === slot.key;
        const title = onOpen
          ? away
            ? `${slot.label} is open below. Pick a color, then click Done.`
            : `${name} ${slot.label} is ${colors[slot.key]}. Click the swatch or the label to change it.`
          : `${name} ${slot.label} is ${colors[slot.key]}. Open this theme to change a color.`;
        const body = (
          <>
            <span className="shrink-0 rounded-md border border-line-strong" style={{ width: size, height: size, background: colors[slot.key] }} aria-hidden />
            <span className="w-full">{slot.label}</span>
          </>
        );
        return (
          <Fragment key={slot.key}>
            <li
              ref={(node) => {
                slotRefs.current[slot.key] = node;
              }}
              className="flex flex-col items-center text-center text-sm text-fg-muted"
              style={{ width: column }}
            >
              {onOpen ? (
                <button
                  type="button"
                  className={`flex w-full flex-col items-center gap-2 rounded-sm ${away ? '' : 'hover:bg-row-hover'}`}
                  aria-expanded={away}
                  aria-label={`${slot.label} color`}
                  title={title}
                  onClick={() => {
                    if (away) close();
                    else onOpen(slot.key);
                  }}
                >
                  <span className={away ? 'invisible flex w-full flex-col items-center gap-2' : 'flex w-full flex-col items-center gap-2'}>{body}</span>
                </button>
              ) : (
                <span className="flex w-full flex-col items-center gap-2" title={title}>
                  {body}
                </span>
              )}
            </li>
            {index === rowEnd && openSlot ? (
              <li
                ref={editRef}
                className="list-none overflow-hidden"
                style={{ gridColumn: '1 / -1', height: phase === 'opening' ? 0 : undefined }}
                data-theme-edit-row
              >
                <div className="flex items-center gap-4 py-2">
                  <div ref={moverRef} className="flex shrink-0 flex-col items-center gap-2 text-center text-sm text-fg-muted" style={{ width: column }}>
                    <button
                      type="button"
                      className="flex w-full flex-col items-center gap-2 rounded-sm bg-row-selected"
                      aria-label={`${openSlot.label} color`}
                      title={`${openSlot.label} is open. Pick a color, then click Done.`}
                      onClick={close}
                    >
                      <span className="shrink-0 rounded-md border border-line-strong" style={{ width: size, height: size, background: colors[openSlot.key] }} aria-hidden />
                      <span className="w-full">{openSlot.label}</span>
                    </button>
                  </div>
                  <div className="min-w-0 flex-1">{picker}</div>
                  <button
                    type="button"
                    className="ml-auto shrink-0 text-sm text-accent hover:underline"
                    title={`Done. Put the ${openSlot.label} swatch back.`}
                    onClick={close}
                  >
                    Done
                  </button>
                </div>
              </li>
            ) : null}
          </Fragment>
        );
      })}
    </ul>
  );
}

/** Suggested theme colors, then the color selector. The row stays open until Done. */
function ThemeColorPicker({
  label,
  color,
  swatches,
  onChange,
}: {
  label: string;
  color: string;
  swatches: string[];
  onChange: (color: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3" data-theme-picker>
      <div className="flex flex-wrap items-center gap-1" role="radiogroup" aria-label={`${label} color suggestions`}>
        {swatches.map((swatch) => (
          <button
            key={swatch}
            type="button"
            role="radio"
            aria-checked={color === swatch}
            aria-label={swatch}
            title={color === swatch ? `${swatch} is the ${label} color` : `Use ${swatch} for ${label}`}
            className={`size-6 rounded-sm border-2 ${color === swatch ? 'border-fg' : 'border-transparent'}`}
            style={{ background: swatch }}
            onClick={() => onChange(swatch)}
          />
        ))}
      </div>
      <ThemeColorSelector label={label} color={color} onChange={onChange} />
    </div>
  );
}

type ColorValueMode = 'rgb' | 'hsl' | 'hex';

function colorDrafts(color: string) {
  const hex = normalizeHex(color) ?? color;
  const rgb = hexToRgb(hex);
  const hsl = hexToHsl(hex);
  return {
    hex,
    r: String(rgb.r),
    g: String(rgb.g),
    b: String(rgb.b),
    h: String(Math.round(hsl.h)),
    s: String(Math.round(hsl.s)),
    l: String(Math.round(hsl.l)),
  };
}

function readChannel(value: string, max: number): number | null {
  if (!/^\d+$/.test(value.trim())) return null;
  const next = Number(value);
  return next >= 0 && next <= max ? next : null;
}

/** Saturation, brightness, hue, screen picker, and RGB, HSL, or Hex, shown in the row. */
function ThemeColorSelector({ label, color, onChange }: { label: string; color: string; onChange: (color: string) => void }) {
  const hsv = hexToHsv(color);
  const hsvRef = useRef(hsv);
  hsvRef.current = hsv;
  const [mode, setMode] = useState<ColorValueMode>('hex');
  const [draft, setDraft] = useState(() => colorDrafts(color));
  const panelRef = useRef<HTMLDivElement>(null);
  const hueRef = useRef<HTMLDivElement>(null);
  const canPickFromScreen = typeof window !== 'undefined' && 'EyeDropper' in window;
  useEffect(() => {
    setDraft(colorDrafts(color));
  }, [color]);

  const commitHex = (hex: string) => {
    setDraft(colorDrafts(hex));
    onChange(hex);
  };

  const commitHsv = (next: { h: number; s: number; v: number }) => {
    commitHex(hsvToHex(next.h, next.s, next.v));
  };

  const pickPanel = (clientX: number, clientY: number) => {
    const rect = panelRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    const s = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const v = Math.min(1, Math.max(0, 1 - (clientY - rect.top) / rect.height));
    commitHsv({ h: hsvRef.current.h, s, v });
  };

  const pickHue = (clientY: number) => {
    const rect = hueRef.current?.getBoundingClientRect();
    if (!rect || rect.height === 0) return;
    const h = Math.min(360, Math.max(0, ((clientY - rect.top) / rect.height) * 360));
    commitHsv({ h, s: hsvRef.current.s, v: hsvRef.current.v });
  };

  return (
    <div className="flex items-center gap-2" data-theme-selector>
      <div
        ref={panelRef}
        role="slider"
        tabIndex={0}
        aria-label={`${label} saturation and brightness`}
        aria-valuetext={normalizeHex(color) ?? color}
        title={`${label} saturation and brightness. Drag to change the color.`}
        className="relative size-28 shrink-0 cursor-crosshair rounded-sm border border-line-strong"
        style={{
          background: `linear-gradient(to top, black, transparent), linear-gradient(to right, white, hsl(${hsv.h} 100% 50%))`,
        }}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          pickPanel(event.clientX, event.clientY);
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) pickPanel(event.clientX, event.clientY);
        }}
      >
        <span
          className="pointer-events-none absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-fg"
          style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%` }}
        />
      </div>
      <div
        ref={hueRef}
        role="slider"
        tabIndex={0}
        aria-label={`${label} hue`}
        aria-valuemin={0}
        aria-valuemax={360}
        aria-valuenow={Math.round(hsv.h)}
        title={`${label} hue. Drag to change the hue.`}
        className="relative h-28 w-3 shrink-0 cursor-pointer rounded-sm border border-line-strong"
        style={{
          background: 'linear-gradient(to bottom, hsl(0 100% 50%), hsl(60 100% 50%), hsl(120 100% 50%), hsl(180 100% 50%), hsl(240 100% 50%), hsl(300 100% 50%), hsl(360 100% 50%))',
        }}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          pickHue(event.clientY);
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) pickHue(event.clientY);
        }}
      >
        <span
          className="pointer-events-none absolute left-1/2 h-1 w-4 -translate-x-1/2 -translate-y-1/2 rounded-sm border border-fg bg-surface-raised"
          style={{ top: `${(hsv.h / 360) * 100}%` }}
        />
      </div>
      <div className="flex min-w-0 flex-col gap-2">
        <div className="flex items-center gap-1">
          <button
            type="button"
            className={`flex size-6 shrink-0 items-center justify-center rounded-sm text-fg-muted hover:bg-row-hover ${canPickFromScreen ? '' : 'cursor-default opacity-40'}`}
            disabled={!canPickFromScreen}
            aria-label={`Pick ${label} from the screen`}
            title={canPickFromScreen ? `Pick the ${label} color from the screen` : 'This browser cannot pick a color from the screen.'}
            onClick={() => {
              const Dropper = (window as Window & { EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> } }).EyeDropper;
              if (!Dropper) return;
              void new Dropper()
                .open()
                .then((picked) => {
                  const hex = normalizeHex(picked.sRGBHex);
                  if (hex) commitHex(hex);
                })
                .catch(() => undefined);
            }}
          >
            <Icon name="pipette" size={14} />
          </button>
          {(['rgb', 'hsl', 'hex'] as const).map((item) => (
            <button
              key={item}
              type="button"
              className={`rounded-sm px-1.5 text-sm ${mode === item ? 'bg-row-selected font-medium text-fg' : 'text-fg-muted hover:bg-row-hover'}`}
              aria-pressed={mode === item}
              title={mode === item ? `${item.toUpperCase()} is showing` : `Show the ${label} color as ${item.toUpperCase()}`}
              onClick={() => setMode(item)}
            >
              {item.toUpperCase()}
            </button>
          ))}
        </div>
        {mode === 'hex' ? (
          <input
            className="w-24 rounded-md border border-line-strong bg-surface-sunken px-2 text-sm text-fg outline-none focus:border-accent"
            style={{ height: 'var(--sgp-row-compact)' }}
            value={draft.hex}
            aria-label={`${label} hex color`}
            title={`${label} color as a hex value`}
            onChange={(event) => {
              const next = event.target.value;
              setDraft((current) => ({ ...current, hex: next }));
              const hex = normalizeHex(next);
              if (hex) onChange(hex);
            }}
          />
        ) : (
          <div className="flex items-center gap-1">
            {(mode === 'rgb'
              ? ([
                  ['r', 'R', 255],
                  ['g', 'G', 255],
                  ['b', 'B', 255],
                ] as const)
              : ([
                  ['h', 'H', 360],
                  ['s', 'S', 100],
                  ['l', 'L', 100],
                ] as const)
            ).map(([key, name, max]) => (
              <label key={key} className="flex items-center gap-1 text-xs text-fg-muted">
                <span>{name}</span>
                <input
                  className="w-12 rounded-md border border-line-strong bg-surface-sunken px-1 text-sm text-fg outline-none focus:border-accent"
                  style={{ height: 'var(--sgp-row-compact)' }}
                  value={draft[key]}
                  inputMode="numeric"
                  aria-label={`${label} ${name}`}
                  title={`${label} ${name}, from 0 to ${max}`}
                  onChange={(event) => {
                    const next = event.target.value;
                    const updated = { ...draft, [key]: next };
                    setDraft(updated);
                    if (mode === 'rgb') {
                      const r = readChannel(updated.r, 255);
                      const g = readChannel(updated.g, 255);
                      const b = readChannel(updated.b, 255);
                      if (r === null || g === null || b === null) return;
                      onChange(rgbToHex(r, g, b));
                    } else {
                      const h = readChannel(updated.h, 360);
                      const s = readChannel(updated.s, 100);
                      const l = readChannel(updated.l, 100);
                      if (h === null || s === null || l === null) return;
                      onChange(hslToHex(h, s, l));
                    }
                  }}
                />
              </label>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/** Company > Admin > Settings. Starts on Global Search. */
export function SettingsPage({
  tableLabels,
  canChange = true,
  currentMode = 'dark',
  onThemeSaved,
}: {
  tableLabels?: Record<string, string>;
  /** Off when the viewer can open Settings but cannot change Company settings. */
  canChange?: boolean;
  /** The light or dark mode showing now, until a theme is chosen on this page. */
  currentMode?: ThemeMode;
  /** After a custom theme is saved, offer the normal undo. */
  onThemeSaved?: (name: string, undo: () => void) => void;
}) {
  const excluded = useExcludedSearchTables();
  const allowStatuses = useProjectsMayCustomizeStatuses();
  const allowDetailPages = useProjectsMayCustomizeDetailPages();
  const sessionTheme = useSessionTheme();
  const customThemes = useCustomThemes();
  const drafts = useThemeDrafts();
  const presetEdits = usePresetEdits();
  const [tab, setTab] = useState<'search' | 'projects' | 'themes'>('search');
  const [customOpen, setCustomOpen] = useState(false);
  const [swatchSize, setSwatchSize] = useState(SWATCH_SIZE_DEFAULT);
  const [picker, setPicker] = useState<{ themeId: string; key: ThemeColorKey } | null>(null);
  const [openThemes, setOpenThemes] = useState<Record<string, boolean>>({});
  const [namingId, setNamingId] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState('');
  const [flash, setFlash] = useState<Record<string, number>>({});
  useEffect(() => {
    if (!picker) return;
    document.querySelector('[data-theme-edit-row]')?.scrollIntoView({ block: 'nearest' });
  }, [picker]);
  const blocked = canChange ? undefined : 'Changing Company settings needs permission to manage the schema.';
  const listed = [...tables]
    .map((table) => ({ api_name: table.api_name, label: tableLabels?.[table.api_name] ?? table.label }))
    .sort((a, b) => a.label.localeCompare(b.label) || a.api_name.localeCompare(b.api_name));

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-surface-raised text-fg" role="region" aria-label="Settings">
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-3 pb-3 pt-3">
        <div role="tablist" aria-label="Settings" className="flex shrink-0 gap-1">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'search'}
            className={fileTab(tab === 'search')}
            style={TAB_HEIGHT}
            title={`Global Search${tab === 'search' ? ' (open)' : ''}: which tables Global Search includes`}
            onClick={() => setTab('search')}
          >
            <Icon name="search" size={14} className={tab === 'search' ? 'text-accent' : 'text-fg-subtle'} />
            Global Search
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'projects'}
            className={fileTab(tab === 'projects')}
            style={TAB_HEIGHT}
            title={`Projects${tab === 'projects' ? ' (open)' : ''}: whether projects may customize their own system Status fields and Detail Pages`}
            onClick={() => setTab('projects')}
          >
            <Icon name={tableIcon('Project')} size={14} className={tab === 'projects' ? 'text-accent' : 'text-fg-subtle'} />
            Projects
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'themes'}
            className={fileTab(tab === 'themes')}
            style={TAB_HEIGHT}
            title={`Themes${tab === 'themes' ? ' (open)' : ''}: preset and custom color themes`}
            onClick={() => setTab('themes')}
          >
            <Icon name="palette" size={14} className={tab === 'themes' ? 'text-accent' : 'text-fg-subtle'} />
            Themes
          </button>
        </div>
        {tab === 'themes' ? (
          <div className={filePanel} role="tabpanel" aria-label="Themes">
            <div className="min-h-0 flex-1 overflow-auto px-3 py-3">
              <div className="mb-3">
                <ThumbSizeSlider
                  size={swatchSize}
                  onSize={setSwatchSize}
                  label="Swatch size"
                  min={64}
                  max={THUMB_SIZE.max}
                  step={THUMB_SIZE.step}
                />
              </div>
              <ul className="flex flex-col gap-3" aria-label="Themes">
                {(
                  [
                    ...SHIPPED_THEMES.map((theme) => ({
                      id: theme.id,
                      name: themeName(theme.id),
                      colors: drafts[theme.id] ?? presetEdits[theme.id]?.colors ?? theme.colors,
                      preset: true,
                    })),
                    ...customThemes.map((theme) => ({ id: theme.id, name: theme.name, colors: drafts[theme.id] ?? theme.colors, preset: false })),
                  ]
                ).map((theme) => {
                  const selected = (sessionTheme?.id ?? currentMode) === theme.id;
                  const expanded = !!openThemes[theme.id];
                  const naming = namingId === theme.id;
                  const nameProblem = !naming
                    ? null
                    : blankName(nameDraft)
                      ? 'Enter a theme name.'
                      : nameTaken(nameDraft, themeNames(theme.id), theme.name)
                        ? 'Theme name already taken.'
                        : null;
                  const dirty = themeDirty(theme.id);
                  const title = blocked
                    ?? (selected ? `${theme.name} is the current theme.` : `Use the ${theme.name} theme.`);
                  const commitName = () => {
                    if (nameProblem) {
                      requestAnimationFrame(() => document.querySelector<HTMLInputElement>('[aria-label="Theme name"]')?.focus());
                      return;
                    }
                    const changed = nameDraft.trim() !== theme.name;
                    if (!renameTheme(theme.id, nameDraft)) return;
                    setNamingId(null);
                    if (changed) setFlash((all) => ({ ...all, [theme.id]: (all[theme.id] ?? 0) + 1 }));
                  };
                  return (
                    <li key={theme.id} className="relative">
                      {flash[theme.id] ? (
                        <span
                          key={flash[theme.id]}
                          aria-hidden
                          className="sgp-cell-flash absolute inset-0 rounded-sm"
                          style={{ background: 'var(--sgp-color-success)' }}
                        />
                      ) : null}
                      <div className="relative flex flex-wrap items-center gap-2 rounded-sm px-1 text-sm" style={{ minHeight: 'var(--sgp-row-compact)' }}>
                        <button
                          type="button"
                          className="flex size-6 shrink-0 items-center justify-center rounded-sm text-fg-subtle hover:bg-row-hover"
                          aria-expanded={expanded}
                          aria-label={expanded ? `Collapse ${theme.name}` : `Expand ${theme.name}`}
                          title={expanded ? `${theme.name} is open. Click to hide its colors.` : `${theme.name} is collapsed. Click to show its colors.`}
                          onClick={() => {
                            setOpenThemes((all) => ({ ...all, [theme.id]: !expanded }));
                            if (expanded) setPicker(null);
                          }}
                        >
                          <Icon name={expanded ? 'chevron-down' : 'chevron-right'} size={14} />
                        </button>
                        <label className={`flex items-center gap-2 ${canChange ? '' : 'opacity-50'}`} title={title}>
                          <input
                            type="radio"
                            name="settings-theme"
                            className="accent-[var(--sgp-color-accent)]"
                            checked={selected}
                            disabled={!canChange}
                            aria-label={theme.name}
                            title={title}
                            onChange={() => {
                              if (selected) return;
                              selectTheme(theme.id, currentMode);
                              setFlash((all) => ({ ...all, [theme.id]: (all[theme.id] ?? 0) + 1 }));
                            }}
                          />
                          {naming ? (
                            <input
                              className="min-w-0 rounded-md border border-line-strong bg-surface-sunken px-2 text-sm text-fg outline-none focus:border-accent"
                              style={{ height: 'var(--sgp-row-compact)' }}
                              value={nameDraft}
                              aria-label="Theme name"
                              aria-invalid={!!nameProblem}
                              title="Type the new theme name. Press Enter to keep it, or Escape to cancel."
                              autoFocus
                              onChange={(event) => setNameDraft(event.target.value)}
                              onBlur={commitName}
                              onKeyDown={(event) => {
                                if (event.key === 'Enter') {
                                  event.preventDefault();
                                  commitName();
                                }
                                if (event.key === 'Escape') {
                                  event.preventDefault();
                                  event.stopPropagation();
                                  setNamingId(null);
                                  setNameDraft(theme.name);
                                }
                              }}
                            />
                          ) : (
                            <span>{theme.name}</span>
                          )}
                        </label>
                        {nameProblem ? <span className="text-xs text-danger">{nameProblem}</span> : null}
                        <button
                          type="button"
                          className={`text-sm text-accent hover:underline ${canChange ? '' : 'cursor-default opacity-40 no-underline'}`}
                          disabled={!canChange}
                          title={blocked ?? (naming ? 'Keep this theme name' : `Edit the theme name (${theme.name})`)}
                          onMouseDown={(event) => event.preventDefault()}
                          onClick={() => {
                            if (naming) commitName();
                            else {
                              setNameDraft(theme.name);
                              setNamingId(theme.id);
                            }
                          }}
                        >
                          {naming ? 'Keep' : 'Edit theme name'}
                        </button>
                        {theme.preset ? null : (
                          <button
                            type="button"
                            className={`text-sm text-accent hover:underline ${!canChange || selected ? 'cursor-default opacity-40 no-underline' : ''}`}
                            disabled={!canChange || selected}
                            title={
                              blocked
                                ?? (selected
                                  ? `${theme.name} is the current theme. Choose another theme before deleting it.`
                                  : `Delete ${theme.name}.`)
                            }
                            onClick={() => {
                              if (!deleteCustomTheme(theme.id)) return;
                              if (picker?.themeId === theme.id) setPicker(null);
                              if (namingId === theme.id) setNamingId(null);
                              setOpenThemes((all) => {
                                const next = { ...all };
                                delete next[theme.id];
                                return next;
                              });
                            }}
                          >
                            Delete
                          </button>
                        )}
                        <span className="ml-auto flex items-center gap-2">
                          {theme.preset ? (
                            <button
                              type="button"
                              className="rounded-md border border-line-strong px-3 text-sm hover:bg-row-hover disabled:cursor-default disabled:opacity-40"
                              style={{ height: 'var(--sgp-row-compact)' }}
                              disabled={!canChange || presetIsOriginal(theme.id)}
                              title={
                                blocked
                                  ?? (presetIsOriginal(theme.id)
                                    ? `${theme.name} already matches the original theme.`
                                    : `Put ${theme.name} back to its original name and colors.`)
                              }
                              onClick={() => {
                                revertThemeOriginal(theme.id);
                                setPicker(null);
                                setNamingId(null);
                                setFlash((all) => ({ ...all, [theme.id]: (all[theme.id] ?? 0) + 1 }));
                              }}
                            >
                              Revert to original
                            </button>
                          ) : null}
                          <button
                            type="button"
                            className="rounded-md border border-line-strong px-3 text-sm hover:bg-row-hover disabled:cursor-default disabled:opacity-40"
                            style={{ height: 'var(--sgp-row-compact)' }}
                            disabled={!canChange || !dirty}
                            title={
                              blocked
                                ?? (dirty ? `Put ${theme.name} back to the colors last saved.` : `${theme.name} matches the colors last saved.`)
                            }
                            onClick={() => {
                              revertTheme(theme.id);
                              setPicker(null);
                            }}
                          >
                            Revert to Saved
                          </button>
                          <button
                            type="button"
                            className={`rounded-md px-3 text-sm font-medium text-fg-inverse ${canChange && dirty ? 'bg-accent hover:bg-accent-hover' : 'cursor-default bg-accent opacity-40'}`}
                            style={{ height: 'var(--sgp-row-compact)' }}
                            disabled={!canChange || !dirty}
                            title={blocked ?? (dirty ? `Save the colors of ${theme.name}.` : `Change a color of ${theme.name} first.`)}
                            onClick={() => {
                              const before = saveTheme(theme.id);
                              if (!before) return;
                              setFlash((all) => ({ ...all, [theme.id]: (all[theme.id] ?? 0) + 1 }));
                              onThemeSaved?.(theme.name, () => restoreTheme(theme.id, before));
                            }}
                          >
                            Save
                          </button>
                        </span>
                      </div>
                      {expanded ? (
                        <ThemeSwatches
                          name={theme.name}
                          colors={theme.colors}
                          size={swatchSize}
                          openKey={picker?.themeId === theme.id ? picker.key : null}
                          onOpen={canChange ? (key) => setPicker({ themeId: theme.id, key }) : undefined}
                          onClose={() => setPicker(null)}
                          picker={
                            picker?.themeId === theme.id ? (
                              <ThemeColorPicker
                                label={THEME_COLORS.find((slot) => slot.key === picker.key)?.label ?? 'Color'}
                                color={(themeColors(theme.id) ?? theme.colors)[picker.key]}
                                swatches={themeSwatches(theme.colors)}
                                onChange={(color) => setThemeColor(theme.id, picker.key, color)}
                              />
                            ) : undefined
                          }
                        />
                      ) : null}
                    </li>
                  );
                })}
              </ul>
              <button
                type="button"
                className={`mt-3 self-start text-sm text-accent hover:underline ${canChange ? '' : 'cursor-default opacity-40 no-underline'}`}
                disabled={!canChange}
                title={blocked ?? 'Start a custom theme from an existing theme or a palette'}
                onClick={() => setCustomOpen(true)}
              >
                + Custom theme
              </button>
            </div>
          </div>
        ) : tab === 'projects' ? (
          <div className={filePanel} role="tabpanel" aria-label="Projects">
            <div className="min-h-0 flex-1 overflow-auto px-3 py-3">
              <ul className="flex flex-col" aria-label="Project customization">
                {(
                  [
                    {
                      id: 'statuses',
                      label: STATUS_TOGGLE,
                      on: allowStatuses,
                      set: setProjectsMayCustomizeStatuses,
                      onTitle: 'Projects may customize their own system Status fields. Click to turn this off. Existing project Status lists stay. Further changes cannot be made until this is turned back on.',
                      offTitle: 'Projects may not customize their own system Status fields. Click to turn this on.',
                    },
                    {
                      id: 'details',
                      label: DETAIL_TOGGLE,
                      on: allowDetailPages,
                      set: setProjectsMayCustomizeDetailPages,
                      onTitle: 'Projects may customize their own Detail Pages. Click to turn this off. Existing project Detail Pages stay. Further changes cannot be made until this is turned back on.',
                      offTitle: 'Projects may not customize their own Detail Pages. Click to turn this on.',
                    },
                  ] as const
                ).map((item) => {
                  const title = blocked ?? (item.on ? item.onTitle : item.offTitle);
                  return (
                    <li key={item.id} className="relative">
                      {flash[item.id] ? (
                        <span
                          key={flash[item.id]}
                          aria-hidden
                          className="sgp-cell-flash absolute inset-0 rounded-sm"
                          style={{ background: 'var(--sgp-color-success)' }}
                        />
                      ) : null}
                      <label className={`relative flex items-center gap-2 rounded-sm px-1 text-sm ${canChange ? '' : 'opacity-50'}`} style={{ minHeight: 'var(--sgp-row-compact)' }} title={title}>
                        <input
                          type="checkbox"
                          className="accent-[var(--sgp-color-accent)]"
                          checked={item.on}
                          disabled={!canChange}
                          aria-label={item.label}
                          title={title}
                          onChange={(event) => {
                            const next = event.target.checked;
                            if (next === item.on) return;
                            item.set(next);
                            setFlash((all) => ({ ...all, [item.id]: (all[item.id] ?? 0) + 1 }));
                          }}
                        />
                        <span>{item.label}</span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        ) : (
        <div className={filePanel} role="tabpanel" aria-label="Global Search">
          <div className="min-h-0 flex-1 overflow-auto px-3 py-3">
            <p className="text-sm text-fg">Select which tables are included and excluded in the Global Search:</p>
            <ul className="mt-3 flex flex-col" aria-label="Tables in Global Search">
              {listed.map((table) => {
                const included = !excluded.has(table.api_name);
                const title = included
                  ? `${table.label} is included in Global Search. Click to exclude it.`
                  : `${table.label} is excluded from Global Search. Click to include it.`;
                return (
                  <li key={table.api_name} className="relative">
                    {flash[table.api_name] ? (
                      <span
                        key={flash[table.api_name]}
                        aria-hidden
                        className="sgp-cell-flash absolute inset-0 rounded-sm"
                        style={{ background: 'var(--sgp-color-success)' }}
                      />
                    ) : null}
                    <label className="relative flex items-center gap-2 rounded-sm px-1 text-sm" style={{ height: 'var(--sgp-row-compact)' }} title={title}>
                      <input
                        type="checkbox"
                        className="accent-[var(--sgp-color-accent)]"
                        checked={included}
                        aria-label={table.label}
                        title={title}
                        onChange={(event) => {
                          const next = event.target.checked;
                          if (next === included) return;
                          setTableInGlobalSearch(table.api_name, next);
                          setFlash((all) => ({ ...all, [table.api_name]: (all[table.api_name] ?? 0) + 1 }));
                        }}
                      />
                      <span>{table.label}</span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
        )}
      </div>
      {customOpen ? <CustomThemeDialog currentMode={sessionTheme?.mode ?? currentMode} onClose={() => setCustomOpen(false)} /> : null}
    </div>
  );
}
