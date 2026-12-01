import { Icon } from './Icon';
import { ACCESS_COLUMNS, accessHas, type AccessColumn, type FieldAccess, type FieldCondition } from './roles';

/** Label column + Hidden / Read / Create / Edit / Delete (fixed width, no wrap). */
export const MATRIX_COLS = 'grid-cols-[minmax(0,1fr)_2.75rem_2.75rem_2.75rem_2.75rem_2.75rem]';

const height = { height: 'var(--sgp-row-compact)' };

export function AccessRow({
  access,
  onToggle,
  rowLabel,
  condition,
  disabledReason,
}: {
  access: FieldAccess;
  onToggle: (column: AccessColumn) => void;
  rowLabel: string;
  condition?: FieldCondition;
  /** When set, the row is read-only and every cell says why. */
  disabledReason?: string;
}) {
  const cell = (column: AccessColumn, title: string) => {
    const on = accessHas(access, column);
    const conditional = condition && condition.column === column && on;
    const stateTitle = `${rowLabel}: ${title}. ${on ? 'On. Click to turn it off.' : 'Off. Click to turn it on.'}`;
    if (conditional) {
      const tip = disabledReason ?? `${condition.summary}. Changing this clears the condition.`;
      return (
        <button
          type="button"
          className={`flex size-3.5 items-center justify-center ${disabledReason ? 'cursor-default opacity-60' : ''}`}
          title={tip}
          aria-label={`${rowLabel}: ${tip}`}
          aria-pressed="true"
          disabled={!!disabledReason}
          onClick={() => onToggle(column)}
        >
          <span
            className="flex size-3.5 items-center justify-center rounded-sm border border-accent bg-accent/40 text-fg-inverse"
            aria-hidden
          >
            <Icon name="check" size={10} />
          </span>
        </button>
      );
    }
    return (
      <label
        className={`flex size-3.5 items-center justify-center ${disabledReason ? 'cursor-default opacity-60' : 'cursor-pointer'}`}
        title={disabledReason ?? stateTitle}
      >
        <input
          type="checkbox"
          className="size-3.5 accent-[var(--sgp-color-accent)]"
          aria-label={disabledReason ? `${rowLabel}: ${disabledReason}` : stateTitle}
          checked={on}
          disabled={!!disabledReason}
          onChange={() => onToggle(column)}
        />
      </label>
    );
  };
  const condOn = condition && accessHas(access, condition.column);
  return (
    <div className={`grid ${MATRIX_COLS} items-center gap-1 px-2`} style={height}>
      <span className="truncate text-sm text-fg" title={condOn ? condition.summary : rowLabel}>
        {rowLabel}
        {condOn && (
          <span className="ml-1 text-xs text-fg-subtle" title={condition.summary}>
            (conditional)
          </span>
        )}
      </span>
      {ACCESS_COLUMNS.map((column) => (
        <div key={column.column} className="flex items-center justify-center">
          {cell(column.column, column.title)}
        </div>
      ))}
    </div>
  );
}

/** Locked matrix column labels; stays at the top of the access scroll. Title names the first column. */
export function MatrixLockHeader({ permissionName }: { permissionName: string }) {
  return (
    <div
      className={`sticky top-0 z-20 grid ${MATRIX_COLS} items-center gap-1 border-b border-line-strong bg-surface-raised px-2`}
      style={height}
      role="row"
      aria-label={`${permissionName} access columns`}
    >
      <span className="truncate text-xs font-semibold uppercase tracking-wide text-fg-subtle" title={permissionName}>
        {permissionName}
      </span>
      {ACCESS_COLUMNS.map((column) => (
        <span key={column.column} className="text-center text-[0.65rem] leading-none text-fg-muted" title={column.title}>
          {column.short}
        </span>
      ))}
    </div>
  );
}
