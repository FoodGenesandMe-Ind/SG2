import { useEffect, useRef, useState } from 'react';
import { hexToHsv, hsvToHex, normalizeHex } from './color';
import { blankName, nameTaken } from './nameRules';
import { SHIPPED_THEMES, shippedTheme, type ThemeMode } from './themeCatalog';
import { PALETTE_KINDS, harmonyColors, themeFromPalette, type PaletteKind } from './themePalette';
import {
  createCustomTheme,
  createCustomThemeFromColors,
  sessionTheme,
  themeColors,
  themeCopyName,
  themeName,
  themeNames,
  useCustomThemes,
} from './themeStore';

const height = { height: 'var(--sgp-row-compact)' };
const control =
  'min-w-0 rounded-md border border-line-strong bg-surface-sunken px-2 text-sm text-fg outline-none focus:border-accent';

function showingTheme(mode: ThemeMode): { id: string; colors: NonNullable<ReturnType<typeof themeColors>> } {
  const session = sessionTheme();
  const id = session?.id ?? mode;
  const colors = themeColors(id) ?? shippedTheme(id)?.colors ?? shippedTheme(mode)!.colors;
  return { id, colors };
}

/** Name the theme, then start from an existing theme or a palette. */
export function CustomThemeDialog({ currentMode, onClose }: { currentMode: ThemeMode; onClose: () => void }) {
  const custom = useCustomThemes();
  const nameRef = useRef<HTMLInputElement>(null);
  const [startId, setStartId] = useState('');
  const [name, setName] = useState('');
  const [nameTouched, setNameTouched] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [seed, setSeed] = useState(() => showingTheme(currentMode).colors.accent);
  const [palette, setPalette] = useState<PaletteKind | null>(null);
  const starts = [
    ...SHIPPED_THEMES.map((theme) => ({ id: theme.id, name: themeName(theme.id) })),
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
    if (palette) {
      const base = showingTheme(currentMode);
      createCustomThemeFromColors(name, themeFromPalette(currentMode, palette, seed), currentMode, base.id);
    } else {
      createCustomTheme(startId, name);
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-canvas/70 p-4" role="presentation" onClick={onClose}>
      <div
        role="dialog"
        aria-label="Custom theme"
        className="flex max-h-[min(40rem,90vh)] w-full max-w-xl flex-col gap-3 overflow-hidden rounded-lg border border-line-strong bg-surface-raised p-4 text-fg shadow-lg"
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
            title={paletteOpen ? 'Starting palette is open. Pick a color, then a palette.' : 'Open a color picker and starting palettes.'}
            aria-expanded={paletteOpen}
            onClick={openPalette}
          >
            Or, pick a starting palette.
          </button>
          {paletteOpen ? <PaletteStart seed={seed} selected={palette} onSeed={setSeed} onPick={(kind) => { setPalette(kind); setStartId(''); }} /> : null}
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
            title={blocked ?? 'Add this theme to Themes'}
            onClick={create}
          >
            Create theme
          </button>
        </div>
      </div>
    </div>
  );
}

function PaletteStart({
  seed,
  selected,
  onSeed,
  onPick,
}: {
  seed: string;
  selected: PaletteKind | null;
  onSeed: (color: string) => void;
  onPick: (kind: PaletteKind) => void;
}) {
  return (
    <div className="flex flex-col gap-3" data-palette-start>
      <PaletteColorPicker color={seed} onChange={onSeed} />
      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Starting palettes">
        {PALETTE_KINDS.map((kind) => {
          const colors = harmonyColors(kind.id, seed);
          const on = selected === kind.id;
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
              <span className="flex h-6 overflow-hidden rounded-sm" aria-hidden>
                {colors.map((color) => (
                  <span key={color} className="min-w-0 flex-1" style={{ background: color }} />
                ))}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Hue slider, then the saturation and value square. Opens on the current Accent color. */
function PaletteColorPicker({ color, onChange }: { color: string; onChange: (color: string) => void }) {
  const hsv = hexToHsv(color);
  const hsvRef = useRef(hsv);
  hsvRef.current = hsv;
  const hueRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const commit = (next: { h: number; s: number; v: number }) => {
    onChange(hsvToHex(next.h, Math.min(1, Math.max(0, next.s)), Math.min(1, Math.max(0, next.v))));
  };

  const pickHue = (clientX: number) => {
    const rect = hueRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return;
    const h = Math.min(360, Math.max(0, ((clientX - rect.left) / rect.width) * 360));
    commit({ h, s: hsvRef.current.s || 0.7, v: hsvRef.current.v || 0.7 });
  };

  const pickPanel = (clientX: number, clientY: number) => {
    const rect = panelRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    const s = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const v = Math.min(1, Math.max(0, 1 - (clientY - rect.top) / rect.height));
    commit({ h: hsvRef.current.h, s, v });
  };

  return (
    <div className="flex flex-col gap-2">
      <div
        ref={hueRef}
        role="slider"
        tabIndex={0}
        aria-label="Hue"
        aria-valuemin={0}
        aria-valuemax={360}
        aria-valuenow={Math.round(hsv.h)}
        aria-valuetext={normalizeHex(color) ?? color}
        title="Hue. Drag left or right across the spectrum."
        className="relative h-3 w-full cursor-pointer rounded-sm border border-line-strong"
        style={{
          background:
            'linear-gradient(to right, hsl(0 100% 50%), hsl(60 100% 50%), hsl(120 100% 50%), hsl(180 100% 50%), hsl(240 100% 50%), hsl(300 100% 50%), hsl(360 100% 50%))',
        }}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          pickHue(event.clientX);
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) pickHue(event.clientX);
        }}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
          event.preventDefault();
          const step = event.key === 'ArrowRight' ? 4 : -4;
          commit({ h: hsvRef.current.h + step, s: hsvRef.current.s, v: hsvRef.current.v });
        }}
      >
        <span
          className="pointer-events-none absolute top-1/2 h-4 w-1 -translate-x-1/2 -translate-y-1/2 rounded-sm border border-fg bg-surface-raised"
          style={{ left: `${(hsv.h / 360) * 100}%` }}
        />
      </div>
      <div
        ref={panelRef}
        role="slider"
        tabIndex={0}
        aria-label="Saturation and value"
        aria-valuetext={normalizeHex(color) ?? color}
        title="Saturation and value. Left is greyer, right is more color, top is lighter, and bottom is darker."
        className="relative h-36 w-full cursor-crosshair rounded-sm border border-line-strong"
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
        onKeyDown={(event) => {
          const step = 0.04;
          if (event.key === 'ArrowLeft') commit({ ...hsvRef.current, s: hsvRef.current.s - step });
          else if (event.key === 'ArrowRight') commit({ ...hsvRef.current, s: hsvRef.current.s + step });
          else if (event.key === 'ArrowUp') commit({ ...hsvRef.current, v: hsvRef.current.v + step });
          else if (event.key === 'ArrowDown') commit({ ...hsvRef.current, v: hsvRef.current.v - step });
          else return;
          event.preventDefault();
        }}
      >
        <span
          className="pointer-events-none absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-fg"
          style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%` }}
        />
      </div>
    </div>
  );
}
