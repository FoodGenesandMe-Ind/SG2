import type { ReactNode } from 'react';
import { Icon } from './Icon';
import { ACCESS_COLUMNS, accessHas, type AccessColumn, type FieldAccess } from './roles';

/** Label column + Hidden / Read / Create / Edit / Delete (fixed width, no wrap). */
export const MATRIX_COLS = 'grid-cols-[minmax(0,1fr)_2.75rem_2.75rem_2.75rem_2.75rem_2.75rem]';
/**
 * Label + condition link + Hidden / Read / Create / Edit / Delete, used when a row offers Add condition. Too narrow for
 * one line, the label and link go above the ticks, so neither is cut off. Goes inside an `@container`.
 */
export const MATRIX_COLS_WITH_CONDITION =
  'grid-cols-5 @[30rem]:grid-cols-[minmax(0,1fr)_minmax(6.5rem,max-content)_2.75rem_2.75rem_2.75rem_2.75rem_2.75rem]';

const LABEL_SPAN = 'col-span-3 @[30rem]:col-span-1';
const CONDITION_SPAN = 'col-span-2 @[30rem]:col-span-1';
const stacks = 'gap-y-1.5 py-1.5 @[30rem]:py-0';

/** A condition as a row shows it: the column it limits, and the condition in words. */
export interface ConditionNote {
  column: AccessColumn;
  summary: string;
}

const height = { height: 'var(--sgp-row-compact)' };

export function AccessRow({
  access,
  onToggle,
  rowLabel,
  condition,
  disabledReason,
  lockedColumns,
  conditionAction,
  flashColumn,
  flashN = 0,
}: {
  access: FieldAccess;
  onToggle: (column: AccessColumn) => void;
  rowLabel: string;
  condition?: ConditionNote;
  /** When set, the row is read-only and every cell says why. */
  disabledReason?: string;
  /** Columns that stay locked, each with the reason shown on hover. */
  lockedColumns?: Partial<Record<AccessColumn, string>>;
  /** Optional control left of Hidden (Add condition). Widens the grid so checkboxes stay under their headers. */
  conditionAction?: ReactNode;
  /** Column whose control just saved, for the green flash. */
  flashColumn?: AccessColumn;
  flashN?: number;
}) {
  const flash = (column: AccessColumn) =>
    flashColumn === column && flashN > 0 ? (
      <span key={flashN} aria-hidden className="sgp-cell-flash absolute inset-0 rounded-sm" style={{ background: 'var(--sgp-color-success)' }} />
    ) : null;
  const cell = (column: AccessColumn, title: string) => {
    const on = accessHas(access, column);
    const conditional = condition && condition.column === column && on;
    const locked = disabledReason ?? lockedColumns?.[column];
    const stateTitle = `${rowLabel}: ${title}. ${on ? 'On. Click to turn it off.' : 'Off. Click to turn it on.'}`;
    if (conditional) {
      const tip = locked ?? `${condition.summary}. Changing this clears the condition.`;
      return (
        <span className="relative inline-flex">
        <button
          type="button"
          className={`flex size-3.5 items-center justify-center ${locked ? 'cursor-default opacity-60' : ''}`}
          title={tip}
          aria-label={`${rowLabel}: ${tip}`}
          aria-pressed="true"
          disabled={!!locked}
          onClick={() => onToggle(column)}
        >
          <span
            className="flex size-3.5 items-center justify-center rounded-sm border border-accent bg-accent/40 text-fg-inverse"
            aria-hidden
          >
            <Icon name="check" size={10} />
          </span>
        </button>
        {flash(column)}
        </span>
      );
    }
    return (
      <label
        className={`relative flex size-3.5 items-center justify-center ${locked ? 'cursor-default opacity-60' : 'cursor-pointer'}`}
        title={locked ?? stateTitle}
      >
        <input
          type="checkbox"
          className="size-3.5 accent-[var(--sgp-color-accent)]"
          aria-label={locked ? `${rowLabel}: ${locked}` : stateTitle}
          checked={on}
          disabled={!!locked}
          onChange={() => onToggle(column)}
        />
        {flash(column)}
      </label>
    );
  };
  const condOn = condition && accessHas(access, condition.column);
  const cols = conditionAction ? MATRIX_COLS_WITH_CONDITION : MATRIX_COLS;
  return (
    <div className={`grid ${cols} items-center gap-1 px-2 ${conditionAction ? stacks : ''}`} style={conditionAction ? { minHeight: height.height } : height}>
      <span className={`truncate text-sm text-fg ${conditionAction ? LABEL_SPAN : ''}`} title={condOn ? condition.summary : rowLabel}>
        {rowLabel}
        {condOn && (
          <span className="ml-1 text-xs text-fg-subtle" title={condition.summary}>
            (conditional)
          </span>
        )}
      </span>
      {conditionAction && <span className={`flex min-w-0 ${CONDITION_SPAN}`}>{conditionAction}</span>}
      {ACCESS_COLUMNS.map((column) => (
        <div key={column.column} className="flex items-center justify-center">
          {cell(column.column, column.title)}
        </div>
      ))}
    </div>
  );
}

/** Locked matrix column labels; stays at the top of the access scroll. Title names the first column. */
export function MatrixLockHeader({
  permissionName,
  conditionColumn,
}: {
  permissionName: string;
  /** When true, reserves the condition column so headers line up with Add condition rows. */
  conditionColumn?: boolean;
}) {
  const cols = conditionColumn ? MATRIX_COLS_WITH_CONDITION : MATRIX_COLS;
  return (
    <div
      className={`sticky top-0 z-20 grid ${cols} items-center gap-1 border-b border-line-strong bg-surface-raised px-2 ${conditionColumn ? stacks : ''}`}
      style={conditionColumn ? { minHeight: height.height } : height}
      role="row"
      aria-label={`${permissionName} access columns`}
    >
      <span className={`truncate text-xs font-semibold uppercase tracking-wide text-fg-subtle ${conditionColumn ? LABEL_SPAN : ''}`} title={permissionName}>
        {permissionName}
      </span>
      {conditionColumn && (
        <span className={`truncate text-[0.65rem] leading-none text-fg-muted ${CONDITION_SPAN}`} title="Limit access with a condition">
          Condition
        </span>
      )}
      {ACCESS_COLUMNS.map((column) => (
        <span key={column.column} className="text-center text-[0.65rem] leading-none text-fg-muted" title={column.title}>
          {column.short}
        </span>
      ))}
    </div>
  );
}
