import { useEffect, useRef, useState } from 'react';
import { hexToHsl, hexToHsv, hexToRgb, hslToHex, hsvToHex, normalizeHex, rgbToHex } from './color';
import { Icon } from './Icon';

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

/** Saturation, brightness, hue, screen picker, and RGB, HSL, or Hex. Opens on the current color. */
export function ThemeColorSelector({ label, color, onChange }: { label: string; color: string; onChange: (color: string) => void }) {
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
