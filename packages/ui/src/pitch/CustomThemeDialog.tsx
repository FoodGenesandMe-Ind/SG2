import { useEffect, useRef, useState } from 'react';
import { blankName, nameTaken } from './nameRules';
import { THEME_COLORS, THEME_FAMILIES, shippedTheme, themeSwatches, type ThemeColors, type ThemeMode } from './themeCatalog';
import { PALETTE_KINDS, harmonyColors, themeFromPalette, type PaletteKind } from './themePalette';
import {
  createCustomTheme,
  createCustomThemeFromColors,
  restoreThemes,
  sessionTheme,
  snapshotThemes,
  themeColors,
  themeCopyName,
  themeFamilyId,
  themeName,
  themeNames,
  useCustomThemes,
} from './themeStore';
import { StatusColorPicker } from './StatusColorPicker';

const height = { height: 'var(--sgp-row-compact)' };
const control =
  'min-w-0 rounded-md border border-line-strong bg-surface-sunken px-2 text-sm text-fg outline-none focus:border-accent';

function showingTheme(mode: ThemeMode): { id: string; colors: ThemeColors } {
  const session = sessionTheme();
  const id = session?.id ?? mode;
  const colors = themeColors(id) ?? shippedTheme(id)?.colors ?? shippedTheme(mode)!.colors;
  return { id: themeFamilyId(id), colors };
}

function themeColorList(colors: ThemeColors): string[] {
  return THEME_COLORS.map((slot) => colors[slot.key]);
}

/** Name the theme, then start from an existing theme or a palette. Creates dark and light. */
export function CustomThemeDialog({
  currentMode,
  onClose,
  onAction,
}: {
  currentMode: ThemeMode;
  onClose: () => void;
  /** Offer undo after the theme is created. */
  onAction?: (label: string, undo: () => void) => void;
}) {
  const custom = useCustomThemes();
  const nameRef = useRef<HTMLInputElement>(null);
  const [startId, setStartId] = useState('');
  const [name, setName] = useState('');
  const [nameTouched, setNameTouched] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [seed, setSeed] = useState(() => showingTheme(currentMode).colors.accent);
  const [palette, setPalette] = useState<PaletteKind | null>(null);
  const starts = [
    ...THEME_FAMILIES.map((family) => ({ id: family.id, name: themeName(family.id) })),
    ...custom.map((theme) => ({ id: theme.id, name: theme.name })),
  ];
  const nameProblem = blankName(name)
    ? 'Enter a theme name.'
    : nameTaken(name, themeNames())
      ? 'Theme name already taken.'
      : null;
  const blocked = nameProblem ?? (!startId && !palette ? 'Pick an existing theme or a starting palette.' : null);

  useEffect(() => {
    nameRef.current?.focus();
  }, []);

  const pickStart = (id: string) => {
    setStartId(id);
    setPalette(null);
    setPaletteOpen(false);
    if (!nameTouched && id) setName(themeCopyName(themeName(id)));
  };

  const openPalette = () => {
    setPaletteOpen(true);
    setSeed(showingTheme(currentMode).colors.accent);
  };

  const create = () => {
    if (blocked) return;
    const before = snapshotThemes();
    const made = palette
      ? (() => {
          const base = showingTheme(currentMode);
          return createCustomThemeFromColors(name, themeFromPalette('dark', palette, seed), themeFromPalette('light', palette, seed), base.id);
        })()
      : createCustomTheme(startId, name);
    if (!made) return;
    onAction?.(`undo: create on ${made.name}`, () => restoreThemes(before));
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-canvas/70 p-4" role="presentation" onClick={onClose}>
      <div
        role="dialog"
        aria-label="Custom theme"
        className={`flex max-h-[90vh] w-full flex-col gap-3 overflow-hidden rounded-lg border border-line-strong bg-surface-raised p-4 text-fg shadow-lg ${paletteOpen ? 'max-w-2xl' : 'max-w-xl'}`}
        onClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.stopPropagation();
            onClose();
          }
        }}
      >
        <h2 className="text-lg font-semibold">Custom theme</h2>
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-auto">
          <label className="flex flex-col gap-1 text-sm">
            <span className="flex flex-wrap items-baseline gap-x-2 text-fg-muted">
              <span>Theme name</span>
              {nameTouched && nameProblem ? <span className="text-xs font-normal normal-case tracking-normal text-danger">{nameProblem}</span> : null}
            </span>
            <input
              ref={nameRef}
              className={control}
              style={height}
              value={name}
              aria-label="Theme name"
              aria-invalid={!!(nameTouched && nameProblem)}
              title={nameProblem ?? 'Name for the new theme'}
              onChange={(event) => {
                setNameTouched(true);
                setName(event.target.value);
              }}
            />
          </label>
          <h3 className="text-sm font-medium">Pick your starting point</h3>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-fg-muted">Pick an existing theme</span>
            <select
              className={control}
              style={height}
              aria-label="Pick an existing theme"
              title={startId ? `Starting from ${starts.find((theme) => theme.id === startId)?.name}` : 'Pick an existing theme to start from'}
              value={startId}
              onChange={(event) => pickStart(event.target.value)}
            >
              <option value="">Pick an existing theme</option>
              {starts.map((theme) => (
                <option key={theme.id} value={theme.id}>
                  {theme.name}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="self-start text-sm text-accent hover:underline"
            title={paletteOpen ? 'Starting palette is open. Pick a color, then a palette.' : 'Open the Status color picker and starting palettes.'}
            aria-expanded={paletteOpen}
            onClick={openPalette}
          >
            Or, pick a starting palette.
          </button>
          {paletteOpen ? (
            <PaletteStart
              seed={seed}
              swatches={themeSwatches(showingTheme(currentMode).colors)}
              selected={palette}
              onSeed={setSeed}
              onPick={(kind) => {
                setPalette(kind);
                setStartId('');
              }}
            />
          ) : null}
        </div>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            className="rounded-md border border-line-strong px-3 text-sm hover:bg-row-hover"
            style={height}
            title="Close without creating a theme"
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            type="button"
            className={`rounded-md px-3 text-sm font-medium text-fg-inverse ${blocked ? 'cursor-default bg-accent opacity-40' : 'bg-accent hover:bg-accent-hover'}`}
            style={height}
            disabled={!!blocked}
            title={blocked ?? 'Add this theme to Themes. Dark and light are both created.'}
            onClick={create}
          >
            Create theme
          </button>
        </div>
      </div>
    </div>
  );
}

function ColorBar({ colors, label }: { colors: string[]; label: string }) {
  return (
    <span className="flex h-6 overflow-hidden rounded-sm" aria-hidden title={label}>
      {colors.map((color, index) => (
        <span key={`${color}-${index}`} className="min-w-0 flex-1" style={{ background: color }} />
      ))}
    </span>
  );
}

function PaletteStart({
  seed,
  swatches,
  selected,
  onSeed,
  onPick,
}: {
  seed: string;
  swatches: string[];
  selected: PaletteKind | null;
  onSeed: (color: string) => void;
  onPick: (kind: PaletteKind) => void;
}) {
  return (
    <div className="flex flex-col gap-3" data-palette-start>
      <StatusColorPicker
        label="Starting palette color"
        color={seed}
        swatches={swatches}
        onChange={onSeed}
        swatchTitle={(swatch, selectedSwatch) =>
          selectedSwatch ? `${swatch} is the starting palette color` : `Use ${swatch} for the starting palette`
        }
      />
      <div className="grid min-w-0 flex-1 grid-cols-2 gap-2" role="radiogroup" aria-label="Starting palettes">
        {PALETTE_KINDS.map((kind) => {
          const colors = harmonyColors(kind.id, seed);
          const on = selected === kind.id;
          const dark = themeColorList(themeFromPalette('dark', kind.id, seed));
          const light = themeColorList(themeFromPalette('light', kind.id, seed));
          return (
            <button
              key={kind.id}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={kind.label}
              title={on ? `${kind.label} is the starting palette` : `Use the ${kind.label} palette`}
              className={`flex flex-col gap-2 rounded-md border p-3 text-left ${on ? 'border-fg bg-row-selected' : 'border-line-strong hover:bg-row-hover'}`}
              onClick={() => onPick(kind.id)}
            >
              <span className="text-sm font-medium">{kind.label}</span>
              <ColorBar colors={colors} label={`${kind.label} colors`} />
              <span className="text-xs text-fg-muted">Dark</span>
              <ColorBar colors={dark} label={`${kind.label} dark theme colors`} />
              <span className="text-xs text-fg-muted">Light</span>
              <ColorBar colors={light} label={`${kind.label} light theme colors`} />
            </button>
          );
        })}
      </div>
    </div>
  );
}
