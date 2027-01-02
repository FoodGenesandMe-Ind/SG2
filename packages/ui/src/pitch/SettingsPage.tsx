import { tables } from '@sgp/mock-data';
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { CustomThemeDialog } from './CustomThemeDialog';
import { Icon } from './Icon';
import {
  projectsMayCustomizeDetailPages,
  projectsMayCustomizeStatuses,
  setProjectsMayCustomizeDetailPages,
  setProjectsMayCustomizeStatuses,
  useProjectsMayCustomizeDetailPages,
  useProjectsMayCustomizeStatuses,
} from './companySettingsStore';
import { getExcludedSearchTables, setTableInGlobalSearch, useExcludedSearchTables } from './globalSearchStore';
import { blankName, nameTaken } from './nameRules';
import { ThumbSizeSlider } from './PageControls';
import { StatusColorPicker } from './StatusColorPicker';
import { tableIcon } from './records';
import { THEME_COLORS, THEME_FAMILIES, themeSwatches, type ThemeColorKey, type ThemeColors, type ThemeMode } from './themeCatalog';
import {
  colorIdFor,
  deleteCustomTheme,
  presetIsOriginal,
  renameTheme,
  restoreThemeFamily,
  restoreThemes,
  revertThemeFamily,
  revertThemeOriginal,
  saveThemeFamily,
  selectTheme,
  setThemeColor,
  snapshotThemes,
  themeColors,
  themeFamilyDirty,
  themeName,
  themeNames,
  useCustomThemes,
  useSessionTheme,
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
/** Equal travel left and right from the starting size. */
const SWATCH_SIZE_MIN = 24;
const SWATCH_SIZE_MAX = 120;
const SWATCH_SIZE_STEP = 8;
/** Wide enough for the longest swatch label, and never narrower than the swatch. */
const SWATCH_LABEL_WIDTH = 144;

const SWATCH_MOTION_MS = 280;
const SWATCH_EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function motionDuration() {
  return prefersReducedMotion() ? 0 : SWATCH_MOTION_MS;
}

function holdMover(mover: HTMLElement, rect: DOMRect) {
  mover.style.position = 'fixed';
  mover.style.left = `${rect.left}px`;
  mover.style.top = `${rect.top}px`;
  mover.style.width = `${rect.width}px`;
  mover.style.zIndex = '40';
  mover.style.margin = '0';
}

function releaseMover(mover: HTMLElement) {
  mover.style.position = '';
  mover.style.left = '';
  mover.style.top = '';
  mover.style.width = '';
  mover.style.zIndex = '';
  mover.style.margin = '';
}

function flyMover(mover: HTMLElement, from: DOMRect, to: DOMRect, motions: Animation[]) {
  holdMover(mover, from);
  const motion = mover.animate(
    [
      { left: `${from.left}px`, top: `${from.top}px` },
      { left: `${to.left}px`, top: `${to.top}px` },
    ],
    { duration: motionDuration(), easing: SWATCH_EASE, fill: 'forwards' },
  );
  motions.push(motion);
  return motion.finished
    .catch(() => undefined)
    .finally(() => {
      holdMover(mover, to);
      motion.cancel();
    });
}

function rowGap(grid: HTMLElement | null) {
  return grid ? parseFloat(getComputedStyle(grid).rowGap) || 0 : 0;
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
  const moverSlotRef = useRef<HTMLDivElement>(null);
  const sourceRef = useRef<DOMRect | null>(null);
  const motionRef = useRef<Animation[]>([]);
  const motionId = useRef(0);
  const closedKey = useRef<ThemeColorKey | null>(null);
  const [columns, setColumns] = useState(1);
  const [shownKey, setShownKey] = useState<ThemeColorKey | null>(null);
  const [phase, setPhase] = useState<'idle' | 'opening' | 'open' | 'closing'>('idle');
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const measureColumns = useRef<() => void>(() => undefined);

  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    const measure = () => {
      if (phaseRef.current === 'opening' || phaseRef.current === 'closing') return;
      const gap = 16;
      const next = Math.max(1, Math.floor((grid.clientWidth + gap) / (column + gap)));
      setColumns(next);
    };
    measureColumns.current = measure;
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(grid);
    return () => observer.disconnect();
  }, [column]);

  useEffect(() => {
    if (phase === 'opening' || phase === 'closing') return;
    measureColumns.current();
  }, [phase]);

  useLayoutEffect(() => {
    if (!openKey) {
      closedKey.current = null;
      return;
    }
    if (closedKey.current === openKey || shownKey === openKey) return;
    if (shownKey) {
      setShownKey(null);
      setPhase('idle');
      return;
    }
    if (!sourceRef.current) sourceRef.current = slotRefs.current[openKey]?.getBoundingClientRect() ?? null;
    setShownKey(openKey);
    setPhase('opening');
  }, [openKey, shownKey]);

  useLayoutEffect(() => {
    if (phase !== 'opening' || !shownKey) return;
    const row = editRef.current;
    const mover = moverRef.current;
    const slot = moverSlotRef.current;
    const source = sourceRef.current;
    if (!row || !mover || !slot || !source) {
      setPhase('open');
      return;
    }
    for (const motion of motionRef.current) motion.cancel();
    motionRef.current = [];
    const id = ++motionId.current;
    row.style.height = '';
    row.style.marginTop = '';
    row.style.marginBottom = '';
    const height = row.scrollHeight;
    const dest = mover.getBoundingClientRect();
    const gap = rowGap(gridRef.current);
    const openIndex = THEME_COLORS.findIndex((item) => item.key === shownKey);
    const last = Math.min(THEME_COLORS.length - 1, (Math.floor(Math.max(openIndex, 0) / columns) + 1) * columns - 1);
    const below = last < THEME_COLORS.length - 1 ? gap : 0;
    slot.style.minHeight = `${mover.offsetHeight}px`;
    row.style.overflow = 'hidden';
    row.style.height = '0px';
    row.style.marginTop = `${-gap}px`;
    row.style.marginBottom = `${-below}px`;
    holdMover(mover, source);
    const duration = motionDuration();
    const rowMotion = row.animate(
      [
        { height: '0px', marginTop: `${-gap}px`, marginBottom: `${-below}px` },
        { height: `${height}px`, marginTop: '0px', marginBottom: '0px' },
      ],
      { duration, easing: SWATCH_EASE, fill: 'forwards' },
    );
    motionRef.current.push(rowMotion);
    void Promise.all([flyMover(mover, source, dest, motionRef.current), rowMotion.finished.catch(() => undefined)]).finally(() => {
      if (id !== motionId.current) return;
      rowMotion.cancel();
      row.style.height = '';
      row.style.marginTop = '';
      row.style.marginBottom = '';
      row.style.overflow = '';
      releaseMover(mover);
      slot.style.minHeight = '';
      sourceRef.current = null;
      setPhase('open');
    });
  }, [phase, shownKey]);

  const close = () => {
    if (!shownKey || phase === 'closing') return;
    for (const motion of motionRef.current) motion.cancel();
    motionRef.current = [];
    const id = ++motionId.current;
    const row = editRef.current;
    const mover = moverRef.current;
    const slot = moverSlotRef.current;
    const from = mover?.getBoundingClientRect();
    const to = slotRefs.current[shownKey]?.getBoundingClientRect();
    setPhase('closing');
    const finish = () => {
      closedKey.current = shownKey;
      setShownKey(null);
      setPhase('idle');
      onClose?.();
    };
    if (!from || !to || !row || !mover || !slot) {
      finish();
      return;
    }
    const height = row.getBoundingClientRect().height;
    const gap = rowGap(gridRef.current);
    const openIndex = THEME_COLORS.findIndex((item) => item.key === shownKey);
    const last = Math.min(THEME_COLORS.length - 1, (Math.floor(Math.max(openIndex, 0) / columns) + 1) * columns - 1);
    const below = last < THEME_COLORS.length - 1 ? gap : 0;
    slot.style.minHeight = `${mover.offsetHeight}px`;
    row.style.overflow = 'hidden';
    void flyMover(mover, from, to, motionRef.current).finally(() => {
      if (id !== motionId.current) return;
      const collapse = row.animate(
        [
          { height: `${height}px`, marginTop: '0px', marginBottom: '0px' },
          { height: '0px', marginTop: `${-gap}px`, marginBottom: `${-below}px` },
        ],
        { duration: motionDuration(), easing: SWATCH_EASE, fill: 'forwards' },
      );
      motionRef.current.push(collapse);
      void collapse.finished.catch(() => undefined).finally(() => {
        if (id !== motionId.current) return;
        row.style.height = '0px';
        row.style.marginTop = `${-gap}px`;
        row.style.marginBottom = `${-below}px`;
        collapse.cancel();
        finish();
      });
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
                    else {
                      sourceRef.current = slotRefs.current[slot.key]?.getBoundingClientRect() ?? null;
                      onOpen(slot.key);
                    }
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
                style={{ gridColumn: '1 / -1' }}
                data-theme-edit-row
              >
                <div className="flex items-center gap-4 py-2">
                  <div ref={moverSlotRef} className="shrink-0" style={{ width: column }}>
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

/** The Status color picker, already set to the current theme color. */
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
    <div data-theme-picker>
      <StatusColorPicker
        label={`${label} color`}
        color={color}
        swatches={swatches}
        onChange={onChange}
        swatchTitle={(swatch, selected) => (selected ? `${swatch} is the ${label} color` : `Use ${swatch} for ${label}`)}
      />
    </div>
  );
}

/** Company > Admin > Settings. Starts on Global Search. */
export function SettingsPage({
  tableLabels,
  canChange = true,
  currentMode = 'dark',
  onThemeSaved,
  onAction,
  database,
}: {
  tableLabels?: Record<string, string>;
  /** Off when the viewer can open Settings but cannot change Company settings. */
  canChange?: boolean;
  /** The light or dark mode showing now, until a theme is chosen on this page. */
  currentMode?: ThemeMode;
  /** After a custom theme is saved, offer the normal undo. */
  onThemeSaved?: (name: string, undo: () => void) => void;
  /** Offer undo after a setting changes. */
  onAction?: (label: string, undo: () => void) => void;
  /** Configure > Database, with every table and no Query. */
  database?: ReactNode;
}) {
  const excluded = useExcludedSearchTables();
  const allowStatuses = useProjectsMayCustomizeStatuses();
  const allowDetailPages = useProjectsMayCustomizeDetailPages();
  const sessionTheme = useSessionTheme();
  const customThemes = useCustomThemes();
  const [tab, setTab] = useState<'search' | 'projects' | 'themes' | 'database'>('search');
  const [customOpen, setCustomOpen] = useState(false);
  const [swatchSize, setSwatchSize] = useState(SWATCH_SIZE_DEFAULT);
  const [picker, setPicker] = useState<{ themeId: string; key: ThemeColorKey } | null>(null);
  const [openThemes, setOpenThemes] = useState<Record<string, boolean>>({});
  const [namingId, setNamingId] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState('');
  const [flash, setFlash] = useState<Record<string, number>>({});
  const blocked = canChange ? undefined : 'Changing Company settings needs a Company permission with Manage fields and settings.';
  const listed = [...tables]
    .map((table) => ({ api_name: table.api_name, label: tableLabels?.[table.api_name] ?? table.label }))
    .sort((a, b) => a.label.localeCompare(b.label) || a.api_name.localeCompare(b.api_name));
  const selectTab = (next: 'search' | 'projects' | 'themes' | 'database') => {
    if (next !== tab) setTab(next);
  };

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
            onClick={() => selectTab('search')}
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
            onClick={() => selectTab('projects')}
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
            onClick={() => selectTab('themes')}
          >
            <Icon name="palette" size={14} className={tab === 'themes' ? 'text-accent' : 'text-fg-subtle'} />
            Themes
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'database'}
            className={fileTab(tab === 'database')}
            style={TAB_HEIGHT}
            title={`Database${tab === 'database' ? ' (open)' : ''}: field configuration for every table`}
            onClick={() => selectTab('database')}
          >
            <Icon name="database" size={14} className={tab === 'database' ? 'text-accent' : 'text-fg-subtle'} />
            Database
          </button>
        </div>
        {tab === 'database' ? (
          <div className={`${filePanel} min-h-0`} role="tabpanel" aria-label="Database">
            {database}
          </div>
        ) : tab === 'themes' ? (
          <div className={filePanel} role="tabpanel" aria-label="Themes">
            <div className="min-h-0 flex-1 overflow-auto px-3 py-3">
              <div className="mb-3">
                <ThumbSizeSlider
                  size={swatchSize}
                  onSize={setSwatchSize}
                  label="Swatch size"
                  min={SWATCH_SIZE_MIN}
                  max={SWATCH_SIZE_MAX}
                  step={SWATCH_SIZE_STEP}
                />
              </div>
              <ul className="flex flex-col gap-3" aria-label="Themes">
                {(
                  [
                    ...THEME_FAMILIES.map((family) => ({ id: family.id, name: themeName(family.id), preset: true })),
                    ...customThemes.map((theme) => ({ id: theme.id, name: theme.name, preset: false })),
                  ]
                ).map((theme) => {
                  const selected = (sessionTheme?.familyId ?? 'studio') === theme.id;
                  const expanded = !!openThemes[theme.id];
                  const naming = namingId === theme.id;
                  const nameProblem = !naming
                    ? null
                    : blankName(nameDraft)
                      ? 'Enter a theme name.'
                      : nameTaken(nameDraft, themeNames(theme.id), theme.name)
                        ? 'Theme name already taken.'
                        : null;
                  const dirty = themeFamilyDirty(theme.id);
                  const darkId = colorIdFor(theme.id, 'dark');
                  const lightId = colorIdFor(theme.id, 'light');
                  const darkColors = themeColors(darkId);
                  const lightColors = themeColors(lightId);
                  const title = blocked
                    ?? (selected ? `${theme.name} is the current theme.` : `Use the ${theme.name} theme.`);
                  const commitName = () => {
                    if (nameProblem) {
                      requestAnimationFrame(() => document.querySelector<HTMLInputElement>('[aria-label="Theme name"]')?.focus());
                      return;
                    }
                    const changed = nameDraft.trim() !== theme.name;
                    const before = snapshotThemes();
                    if (!renameTheme(theme.id, nameDraft)) return;
                    setNamingId(null);
                    if (changed) {
                      setFlash((all) => ({ ...all, [theme.id]: (all[theme.id] ?? 0) + 1 }));
                      onAction?.(`undo: rename on ${theme.name}`, () => restoreThemes(before));
                    }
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
                              const before = snapshotThemes();
                              selectTheme(theme.id, currentMode);
                              setFlash((all) => ({ ...all, [theme.id]: (all[theme.id] ?? 0) + 1 }));
                              onAction?.(`undo: theme on ${theme.name}`, () => restoreThemes(before));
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
                              const before = snapshotThemes();
                              if (!deleteCustomTheme(theme.id)) return;
                              if (picker?.themeId === darkId || picker?.themeId === lightId) setPicker(null);
                              if (namingId === theme.id) setNamingId(null);
                              setOpenThemes((all) => {
                                const next = { ...all };
                                delete next[theme.id];
                                return next;
                              });
                              onAction?.(`undo: delete on ${theme.name}`, () => restoreThemes(before));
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
                                const before = snapshotThemes();
                                revertThemeOriginal(theme.id);
                                setPicker(null);
                                setNamingId(null);
                                setFlash((all) => ({ ...all, [theme.id]: (all[theme.id] ?? 0) + 1 }));
                                onAction?.(`undo: revert on ${theme.name}`, () => restoreThemes(before));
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
                              const before = snapshotThemes();
                              revertThemeFamily(theme.id);
                              setPicker(null);
                              onAction?.(`undo: revert on ${theme.name}`, () => restoreThemes(before));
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
                              const before = saveThemeFamily(theme.id);
                              if (!before) return;
                              setFlash((all) => ({ ...all, [theme.id]: (all[theme.id] ?? 0) + 1 }));
                              onThemeSaved?.(theme.name, () => restoreThemeFamily(theme.id, before));
                            }}
                          >
                            Save
                          </button>
                        </span>
                      </div>
                      {expanded ? (
                        <div className="flex flex-col gap-3">
                          {([
                            ['Dark', darkId, darkColors],
                            ['Light', lightId, lightColors],
                          ] as const).map(([modeLabel, colorId, colors]) =>
                            colors ? (
                              <div key={colorId}>
                                <p className="px-1 text-sm text-fg-muted">{modeLabel}</p>
                                <ThemeSwatches
                                  name={`${theme.name} ${modeLabel}`}
                                  colors={colors}
                                  size={swatchSize}
                                  openKey={picker?.themeId === colorId ? picker.key : null}
                                  onOpen={canChange ? (key) => setPicker({ themeId: colorId, key }) : undefined}
                                  onClose={() => setPicker(null)}
                                  picker={
                                    picker?.themeId === colorId ? (
                                      <ThemeColorPicker
                                        label={THEME_COLORS.find((slot) => slot.key === picker.key)?.label ?? 'Color'}
                                        color={(themeColors(colorId) ?? colors)[picker.key]}
                                        swatches={themeSwatches(colors)}
                                        onChange={(color) => setThemeColor(colorId, picker.key, color)}
                                      />
                                    ) : undefined
                                  }
                                />
                              </div>
                            ) : null,
                          )}
                        </div>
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
                            const beforeStatuses = projectsMayCustomizeStatuses();
                            const beforeDetails = projectsMayCustomizeDetailPages();
                            item.set(next);
                            setFlash((all) => ({ ...all, [item.id]: (all[item.id] ?? 0) + 1 }));
                            onAction?.(`undo: ${item.label}`, () => {
                              setProjectsMayCustomizeStatuses(beforeStatuses);
                              setProjectsMayCustomizeDetailPages(beforeDetails);
                            });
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
                          const before = new Set(getExcludedSearchTables());
                          setTableInGlobalSearch(table.api_name, next);
                          setFlash((all) => ({ ...all, [table.api_name]: (all[table.api_name] ?? 0) + 1 }));
                          onAction?.(`undo: search on ${table.label}`, () => {
                            for (const item of tables) setTableInGlobalSearch(item.api_name, !before.has(item.api_name));
                          });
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
      {customOpen ? (
        <CustomThemeDialog
          currentMode={sessionTheme?.mode ?? currentMode}
          onClose={() => setCustomOpen(false)}
          onAction={onAction}
        />
      ) : null}
    </div>
  );
}
