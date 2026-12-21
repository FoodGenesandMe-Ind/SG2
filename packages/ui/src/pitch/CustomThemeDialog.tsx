import { useState } from 'react';
import { blankName, nameTaken } from './nameRules';
import { SHIPPED_THEMES } from './themeCatalog';
import { createCustomTheme, themeCopyName, themeName, themeNames, useCustomThemes } from './themeStore';

const height = { height: 'var(--sgp-row-compact)' };
const control =
  'min-w-0 rounded-md border border-line-strong bg-surface-sunken px-2 text-sm text-fg outline-none focus:border-accent';

/** Pick a starting theme and a name. The theme is added to Settings > Themes, where its colors are edited. */
export function CustomThemeDialog({ onClose }: { onClose: () => void }) {
  const custom = useCustomThemes();
  const [startId, setStartId] = useState('');
  const [name, setName] = useState('');
  const [nameTouched, setNameTouched] = useState(false);
  const starts = [
    ...SHIPPED_THEMES.map((theme) => ({ id: theme.id, name: themeName(theme.id) })),
    ...custom.map((theme) => ({ id: theme.id, name: theme.name })),
  ];
  const nameProblem = blankName(name)
    ? 'Enter a theme name.'
    : nameTaken(name, themeNames())
      ? 'Theme name already taken.'
      : null;
  const blocked = !startId ? 'Pick a starting theme first.' : nameProblem;

  const pickStart = (id: string) => {
    setStartId(id);
    if (!nameTouched && id) setName(themeCopyName(themeName(id)));
  };

  const create = () => {
    if (blocked) return;
    createCustomTheme(startId, name);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-canvas/70 p-4" role="presentation" onClick={onClose}>
      <div
        role="dialog"
        aria-label="Pick your starting point"
        className="flex w-full max-w-xl flex-col gap-3 rounded-lg border border-line-strong bg-surface-raised p-4 text-fg shadow-lg"
        onClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.stopPropagation();
            onClose();
          }
        }}
      >
        <h2 className="text-lg font-semibold">Pick your starting point</h2>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-fg-muted">Starting theme</span>
          <select
            className={control}
            style={height}
            aria-label="Starting theme"
            title={startId ? `Starting from ${starts.find((theme) => theme.id === startId)?.name}` : 'Pick the theme this custom theme starts from'}
            value={startId}
            onChange={(event) => pickStart(event.target.value)}
          >
            <option value="">Pick a theme…</option>
            {starts.map((theme) => (
              <option key={theme.id} value={theme.id}>
                {theme.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="flex flex-wrap items-baseline gap-x-2 text-fg-muted">
            <span>Theme name</span>
            {nameTouched && nameProblem ? <span className="text-xs font-normal normal-case tracking-normal text-danger">{nameProblem}</span> : null}
          </span>
          <input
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
