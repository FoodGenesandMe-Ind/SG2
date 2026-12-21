/** The Status icon-color picker: swatches, then Other, which opens the system color control. */
export function StatusColorPicker({
  label,
  color,
  swatches,
  onChange,
  swatchTitle,
}: {
  label: string;
  color: string;
  swatches: string[];
  onChange: (color: string) => void;
  /** Tooltip for one swatch. Status keeps its icon-color wording. */
  swatchTitle?: (swatch: string, selected: boolean) => string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1" role="radiogroup" aria-label={label} data-status-color-picker>
      {swatches.map((swatch) => {
        const selected = color === swatch;
        return (
          <button
            key={swatch}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={swatch}
            title={swatchTitle?.(swatch, selected) ?? (selected ? `${swatch} is the ${label}` : `Use ${swatch} for ${label}`)}
            className={`size-6 rounded-sm border-2 ${selected ? 'border-fg' : 'border-transparent'}`}
            style={{ background: swatch }}
            onClick={() => onChange(swatch)}
          />
        );
      })}
      <label className="ml-1 flex items-center gap-1 text-xs text-fg-subtle" title="Pick any other color">
        Other
        <input
          type="color"
          aria-label="Other color"
          value={color || '#6f7378'}
          onChange={(event) => onChange(event.target.value)}
          className="size-6 cursor-pointer rounded-sm bg-transparent"
        />
      </label>
    </div>
  );
}
