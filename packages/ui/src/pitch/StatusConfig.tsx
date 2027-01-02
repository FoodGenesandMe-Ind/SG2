import { statusValues, type ListValue, type StatusValue } from '@sgp/mock-data';
import { lazy, Suspense, useState } from 'react';
import { FlipList } from './FlipList';
import { Icon } from './Icon';
import { useReorder } from './reorder';
import { StatusColorPicker } from './StatusColorPicker';
import { StatusPill } from './StatusPill';

// The icon libraries are large, so they load only when someone creates a status.
const IconPicker = lazy(() => import('./IconPicker').then((module) => ({ default: module.IconPicker })));

const height = { height: 'var(--sgp-row-compact)' };

function SaveFlash({ n }: { n: number }) {
  if (n <= 0) return null;
  return <span key={n} aria-hidden className="sgp-cell-flash absolute inset-0 rounded-sm" style={{ background: 'var(--sgp-color-success)' }} />;
}
const control = 'min-w-0 rounded-md border border-line-strong bg-surface-sunken px-2 text-sm text-fg outline-none focus:border-accent';

/** What the editor calls one value: a Status field's values are statuses; a List field's are values. */
export interface ValueTerm {
  one: string;
  many: string;
}

const STATUS_TERM: ValueTerm = { one: 'status', many: 'statuses' };
export const LIST_TERM: ValueTerm = { one: 'value', many: 'values' };
const cap = (text: string) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;

/** Follows hidden-status replacements to the status records finally move to. */
export function resolveReplacement(code: string, replacements: Record<string, string>) {
  let current = code;
  const seen = new Set<string>();
  while (replacements[current] && !seen.has(current)) {
    seen.add(current);
    current = replacements[current]!;
  }
  return current;
}

/**
 * The values a Status or List field offers, in order. Order drives sorting, kanban columns, and the pick list, and is
 * the only workflow meaning a value has. Hiding a value that records use asks for the value those records move to.
 */
/**
 * How a value looks. status: icon, color, and short name, always. icons: a List value, which may have an icon and an
 * icon color. names: names only, with no icon picker.
 */
export type ValueLook = 'status' | 'icons' | 'names';

export function StatusOptions({
  values,
  replacements,
  usage,
  canManage,
  noun,
  onChange,
  pool = statusValues,
  term = STATUS_TERM,
  onCreateValue,
  appliedWhen = 'right away',
  look: lookProp,
  minValues = 1,
  onEditValue,
  onDeleteValue,
}: {
  values: string[];
  /** Hidden status → the status its records move to, applied when the change is saved. */
  replacements: Record<string, string>;
  /** How many records use a status now. */
  usage: (code: string) => number;
  canManage: boolean;
  /** "shot", "task": for counts. */
  noun: string;
  onChange: (values: string[], replacements: Record<string, string>) => void;
  /** Every value the company has for this field: the status pool, or a List field's own options. */
  pool?: ListValue[];
  term?: ValueTerm;
  /** A new value someone made here, with the field's values after it. Absent: it joins the pool. */
  onCreateValue?: (value: ListValue, values: string[]) => void;
  /** When pending moves happen: "right away", "when you update the field". */
  appliedWhen?: string;
  /** Absent: status for Status, icons for a List. A List icon is optional on each value. */
  look?: ValueLook;
  /** Fewest values the field can be left with: 1 once it exists, 0 while it is being made. */
  minValues?: number;
  /** A value's name or look changed; it keeps its code. Absent: values cannot be edited here. */
  onEditValue?: (value: ListValue) => void;
  /** A removed value nothing uses is deleted, so its name can be used again. */
  onDeleteValue?: (code: string) => void;
}) {
  const look: ValueLook = lookProp ?? (term === STATUS_TERM ? 'status' : 'icons');
  const labelOf = (code: string) => pool.find((value) => value.code === code)?.label ?? code;
  const [hiding, setHiding] = useState<{ code: string; to: string } | null>(null);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  // An edit to a value records hold, waiting for "are you sure".
  const [confirmEdit, setConfirmEdit] = useState<ListValue | null>(null);
  const [flashKey, setFlashKey] = useState<string | null>(null);
  const [flashN, setFlashN] = useState(0);
  const mark = (key: string) => {
    setFlashKey(key);
    setFlashN((n) => n + 1);
  };
  const finishEdit = (value: ListValue) => {
    onEditValue?.(value);
    mark(value.code);
    setEditing(null);
    setConfirmEdit(null);
  };
  const reorder = useReorder({
    ids: values,
    onReorder: (next) => {
      onChange(next, replacements);
      const moved = next.find((code, index) => values[index] !== code);
      if (moved) mark(moved);
    },
  });
  const plural = (n: number) => `${n} ${n === 1 ? noun : `${noun}s`}`;
  const usedBy = (code: string) => {
    const moving = Object.entries(replacements)
      .filter(([from]) => resolveReplacement(from, replacements) === code)
      .reduce((sum, [from]) => sum + usage(from), 0);
    return usage(code) + moving;
  };

  const requestHide = (code: string) => {
    if (values.length <= minValues) return;
    if (usedBy(code) === 0) {
      onChange(values.filter((item) => item !== code), replacements);
      onDeleteValue?.(code);
      return;
    }
    setHiding({ code, to: values.find((item) => item !== code) ?? '' });
  };

  const confirmHide = () => {
    if (!hiding?.to) return;
    onChange(
      values.filter((item) => item !== hiding.code),
      { ...replacements, [hiding.code]: hiding.to },
    );
    setHiding(null);
  };

  const show = (code: string) => {
    if (values.includes(code)) return;
    const { [code]: _restored, ...rest } = replacements;
    onChange([...values, code], rest);
    mark(code);
  };

  const pending = Object.entries(replacements).filter(([from]) => !values.includes(from));

  return (
    <fieldset disabled={!canManage} className="flex flex-col gap-2 text-sm">
      <legend className="mb-1 text-fg-muted">{cap(term.many)}, in order</legend>
      <p className="text-xs text-fg-subtle">
        Drag to reorder. The order is the order work moves through: it sets ascending and descending sorts, kanban columns, and the pick list.
      </p>
      <div ref={reorder.listRef} className="relative flex flex-col" data-status-list>
        {reorder.indicator}
        {values.map((code) => {
          const count = usedBy(code);
          const status = pool.find((item) => item.code === code);
          return (
            <div key={code} data-status-row className={`relative flex flex-col rounded-sm transition-opacity ${reorder.dimClass(code)}`}>
              <SaveFlash n={flashKey === code ? flashN : 0} />
              <div {...reorder.itemProps(code)} data-status-head className="flex items-center gap-2 px-1" style={height}>
                <button
                  type="button"
                  className="flex size-6 shrink-0 cursor-grab items-center justify-center rounded-sm text-fg-subtle hover:bg-row-hover hover:text-fg active:cursor-grabbing"
                  aria-label={`Drag ${labelOf(code)} to reorder`}
                  title="Drag to reorder"
                  onPointerDown={(event) => canManage && reorder.startDrag(code, event)}
                >
                  <Icon name="grip-vertical" size={14} />
                </button>
                <span className="min-w-0 flex-1 truncate">
                  <StatusPill code={code} value={status} pillStyle={look === 'names' ? 'tint' : 'icon'} display="long" />
                </span>
                <span className="w-10 shrink-0 font-mono text-xs text-fg-subtle">{status?.shortLabel}</span>
                <span className="w-20 shrink-0 text-right text-xs text-fg-subtle">{count ? plural(count) : 'Not used'}</span>
                {onEditValue && (
                  <button
                    type="button"
                    className="shrink-0 text-xs text-accent hover:underline"
                    aria-label={`Edit ${labelOf(code)}`}
                    aria-expanded={editing === code}
                    title={
                      count
                        ? `Edit ${labelOf(code)}: its name, short name${look === 'names' ? '' : ', icon, and color'}. ${plural(count)} ${count === 1 ? 'uses' : 'use'} it and change with it; you are asked first.`
                        : `Edit ${labelOf(code)}: its name, short name${look === 'names' ? '' : ', icon, and color'}.`
                    }
                    onClick={() => {
                      setEditing((current) => (current === code ? null : code));
                      setConfirmEdit(null);
                    }}
                  >
                    Edit
                  </button>
                )}
                <button
                  type="button"
                  className="w-14 shrink-0 text-right text-xs text-accent hover:underline disabled:cursor-default disabled:text-fg-subtle disabled:no-underline"
                  aria-label={`Remove ${labelOf(code)}`}
                  title={
                    values.length <= minValues
                      ? `This field needs at least one ${term.one}, so its last ${term.one} can't be removed.`
                      : count
                        ? `Remove ${labelOf(code)} from this field. ${plural(count)} ${count === 1 ? 'uses' : 'use'} it; you pick the ${term.one} they move to.`
                        : onDeleteValue
                          ? `Delete ${labelOf(code)}. Nothing uses it, so its name is free to use again.`
                          : `Remove ${labelOf(code)} from this field.`
                  }
                  disabled={values.length <= minValues}
                  onClick={() => requestHide(code)}
                >
                  Remove
                </button>
              </div>
              {editing === code && status && !confirmEdit && (
                <div className="mb-1 ml-8">
                  <CreateStatus
                    key={code}
                    initial={status}
                    listed={values}
                    pool={pool}
                    term={term}
                    look={look}
                    onAddExisting={() => {}}
                    onCreate={(next) => (count ? setConfirmEdit(next) : finishEdit(next))}
                    onCancel={() => setEditing(null)}
                  />
                </div>
              )}
              {editing === code && status && confirmEdit && (
                <div className="mb-1 ml-8 flex flex-col gap-2 rounded-md border border-warning p-2" role="alert">
                  <span className="flex flex-wrap items-center gap-1 text-sm">
                    <ValueName value={status} look={look} /> will be changed to <ValueName value={confirmEdit} look={look} /> on {plural(count)}. Are you sure you want to proceed?
                  </span>
                  <span className="flex gap-2">
                    <button
                      type="button"
                      className="rounded-md bg-accent px-3 text-sm font-medium text-fg-inverse hover:bg-accent-hover"
                      style={height}
                      autoFocus
                      title={`Change ${status.label} on ${plural(count)}`}
                      onClick={() => finishEdit(confirmEdit)}
                    >
                      Change it
                    </button>
                    <button
                      type="button"
                      className="rounded-md border border-line-strong px-3 text-sm hover:bg-row-hover"
                      style={height}
                      title="Go back to editing without changing anything"
                      onClick={() => setConfirmEdit(null)}
                    >
                      Go back
                    </button>
                  </span>
                </div>
              )}
              {hiding?.code === code && (
                <div className="mb-1 ml-8 flex flex-wrap items-center gap-2 rounded-md border border-warning p-2">
                  <span className="text-sm">
                    {plural(count)} {count === 1 ? 'uses' : 'use'} {labelOf(code)}. Move {count === 1 ? 'it' : 'them'} to
                  </span>
                  <select
                    aria-label={`Replacement ${term.one}`}
                    className={control}
                    style={height}
                    value={hiding.to}
                    onChange={(event) => setHiding({ code, to: event.target.value })}
                  >
                    {values
                      .filter((item) => item !== code)
                      .map((item) => (
                        <option key={item} value={item}>
                          {labelOf(item)}
                        </option>
                      ))}
                  </select>
                  <button type="button" className="rounded-md bg-accent px-3 text-sm font-medium text-fg-inverse hover:bg-accent-hover" style={height} onClick={confirmHide}>
                    Remove and move
                  </button>
                  <button type="button" className="rounded-md border border-line-strong px-3 text-sm hover:bg-row-hover" style={height} onClick={() => setHiding(null)}>
                    Keep
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
      {pending.length > 0 && (
        <div className="flex flex-col gap-1 rounded-md bg-surface-sunken p-2 text-xs text-fg-muted">
          {pending.map(([from]) => (
            <span key={from} className="flex items-center gap-2">
              <Icon name="arrow-right" size={12} className="text-fg-subtle" />
              {labelOf(from)} is removed. Its {plural(usage(from))} move to {labelOf(resolveReplacement(from, replacements))} {appliedWhen}.
              <button type="button" className="ml-auto text-accent hover:underline" onClick={() => show(from)}>
                Undo
              </button>
            </span>
          ))}
        </div>
      )}
      <button
        type="button"
        className={`flex items-center gap-1.5 self-start whitespace-nowrap rounded-md border px-2 text-sm ${creating ? 'border-accent bg-accent-subtle' : 'border-line-strong hover:bg-row-hover'} disabled:opacity-40`}
        style={height}
        aria-expanded={creating}
        onClick={() => setCreating((open) => !open)}
      >
        <Icon name="plus" size={13} /> Add {cap(term.one)}
      </button>
      {creating && (
        <CreateStatus
          listed={values}
          pool={pool}
          term={term}
          look={look}
          onAddExisting={(code) => {
            show(code);
            setCreating(false);
          }}
          onCreate={(status) => {
            if (onCreateValue) onCreateValue(status, [...values, status.code]);
            else {
              if (!pool.some((item) => item.code === status.code)) pool.push(status);
              onChange([...values, status.code], replacements);
            }
            mark(status.code);
            setCreating(false);
          }}
          onCancel={() => setCreating(false)}
        />
      )}
      {!canManage && <p className="text-xs text-fg-subtle">Changing {term.many} needs permission to manage fields and settings.</p>}
    </fieldset>
  );
}

/**
 * A Status field's statuses laid out as in Configure > Display: Show ticked statuses at the top, dragged by their grips
 * into the order work moves through, and Not shown below. A status not shown leaves the pick list, kanban columns, and
 * sorts; records that hold one keep it.
 */
export function StatusShowList({
  shown,
  hidden,
  pool,
  usage,
  canManage,
  disabledReason,
  noun,
  onChange,
  onCreateValue,
  canEditValue = () => true,
  editBlockedTitle,
  onEditValue,
  onDeleteValue,
  canDeleteValue = () => true,
  createNote,
  listKey = 'statuses',
}: {
  /** Another list (Company or a project): rows jump instead of gliding. */
  listKey?: string;
  shown: string[];
  /** Not shown, in the order they are listed. */
  hidden: string[];
  pool: ListValue[];
  usage: (code: string) => number;
  canManage: boolean;
  /** Why the list cannot be changed, on hover. */
  disabledReason?: string;
  noun: string;
  onChange: (shown: string[], hidden: string[]) => void;
  /** A new status, shown at the end. */
  onCreateValue: (value: ListValue) => void;
  /** Whether a status's name and look can be edited here. */
  canEditValue?: (code: string) => boolean;
  /** Why a status cannot be edited here, on hover. */
  editBlockedTitle?: (code: string) => string;
  onEditValue?: (value: ListValue) => void;
  /** Absent: statuses cannot be deleted here. Offered for statuses not shown that nothing uses. */
  onDeleteValue?: (code: string) => void;
  /** Whether a status nothing here uses can be deleted, for example when no project shows it. */
  canDeleteValue?: (code: string) => boolean;
  /** Under the Add Status form: where a new status goes. */
  createNote?: string;
}) {
  const term = STATUS_TERM;
  const look: ValueLook = 'status';
  const labelOf = (code: string) => pool.find((value) => value.code === code)?.label ?? code;
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [confirmEdit, setConfirmEdit] = useState<ListValue | null>(null);
  const [flashKey, setFlashKey] = useState<string | null>(null);
  const [flashN, setFlashN] = useState(0);
  const mark = (key: string) => {
    setFlashKey(key);
    setFlashN((n) => n + 1);
  };
  const finishEdit = (value: ListValue) => {
    onEditValue?.(value);
    mark(value.code);
    setEditing(null);
    setConfirmEdit(null);
  };
  const reorder = useReorder({
    ids: canManage ? shown : [],
    onReorder: (next) => {
      onChange(next, hidden);
      const moved = next.find((code, index) => shown[index] !== code);
      if (moved) mark(moved);
    },
  });
  const plural = (n: number) => `${n} ${n === 1 ? noun : `${noun}s`}`;
  const toggle = (code: string) => {
    if (shown.includes(code)) {
      if (shown.length <= 1) return;
      onChange(
        shown.filter((item) => item !== code),
        [code, ...hidden.filter((item) => item !== code)],
      );
    } else {
      onChange(
        [...shown, code],
        hidden.filter((item) => item !== code),
      );
    }
    mark(code);
  };

  const row = (code: string, inShown: boolean) => {
    const status = pool.find((item) => item.code === code);
    const count = usage(code);
    const last = inShown && shown.length <= 1;
    const editable = !!onEditValue && canEditValue(code);
    const deletable = !inShown && !!onDeleteValue && count === 0 && canDeleteValue(code);
    const showTitle = disabledReason
      ? disabledReason
      : last
        ? `${labelOf(code)} is the only status shown. A Status field needs at least one.`
        : inShown
          ? `${labelOf(code)} is shown: it is in the pick list, kanban columns, and sorts. Untick to move it to Not shown; ${count ? `the ${plural(count)} that hold it keep it` : 'nothing holds it now'}.`
          : `${labelOf(code)} is not shown. Tick to show it at the end of the list.`;
    return (
      <div key={code} data-flip={code} data-status-row className={`relative flex flex-col rounded-sm transition-opacity ${inShown ? reorder.dimClass(code) : ''}`}>
        <SaveFlash n={flashKey === code ? flashN : 0} />
        <div {...(inShown ? reorder.itemProps(code) : {})} data-status-head className="group flex items-center gap-1.5 rounded-sm pl-0.5 hover:bg-row-hover" style={height}>
          <span className="flex w-5 shrink-0 justify-center">
            {inShown && (
              <button
                type="button"
                className="flex size-5 cursor-grab items-center justify-center rounded-sm text-fg-subtle hover:text-fg active:cursor-grabbing disabled:cursor-default"
                aria-label={`Drag ${labelOf(code)} to reorder`}
                title={disabledReason ?? 'Drag to reorder'}
                disabled={!canManage}
                onPointerDown={(event) => canManage && reorder.startDrag(code, event)}
              >
                <Icon name="grip-vertical" size={14} />
              </button>
            )}
          </span>
          <span className="flex w-9 shrink-0 justify-center" title={showTitle}>
            <input
              type="checkbox"
              aria-label={`${inShown ? 'Hide' : 'Show'} ${labelOf(code)}`}
              checked={inShown}
              disabled={!canManage || last}
              onChange={() => toggle(code)}
              className="accent-[var(--sgp-color-accent)] disabled:pointer-events-none disabled:opacity-50"
            />
          </span>
          <span className="min-w-0 flex-1 truncate">
            <StatusPill code={code} value={status} pillStyle="icon" display="long" />
          </span>
          <span className="w-10 shrink-0 font-mono text-xs text-fg-subtle">{status?.shortLabel}</span>
          <span className="w-20 shrink-0 text-right text-xs text-fg-subtle">{count ? plural(count) : 'Not used'}</span>
          {onEditValue && (
            <button
              type="button"
              className="w-8 shrink-0 text-right text-xs text-accent hover:underline disabled:cursor-default disabled:text-fg-subtle disabled:no-underline"
              aria-label={`Edit ${labelOf(code)}`}
              aria-expanded={editing === code}
              disabled={!canManage || !editable}
              title={
                disabledReason ??
                (!editable
                  ? (editBlockedTitle?.(code) ?? `${labelOf(code)} cannot be edited here.`)
                  : count
                    ? `Edit ${labelOf(code)}: its name, short name, icon, and color. ${plural(count)} ${count === 1 ? 'uses' : 'use'} it and change with it; you are asked first.`
                    : `Edit ${labelOf(code)}: its name, short name, icon, and color.`)
              }
              onClick={() => {
                setEditing((current) => (current === code ? null : code));
                setConfirmEdit(null);
              }}
            >
              Edit
            </button>
          )}
          {onDeleteValue && (
            <span className="w-12 shrink-0 text-right">
              {deletable && (
                <button
                  type="button"
                  className="text-xs text-accent hover:underline disabled:cursor-default disabled:text-fg-subtle disabled:no-underline"
                  aria-label={`Delete ${labelOf(code)}`}
                  disabled={!canManage}
                  title={disabledReason ?? `Delete ${labelOf(code)}. Nothing uses it, so its name is free to use again.`}
                  onClick={() => onDeleteValue(code)}
                >
                  Delete
                </button>
              )}
            </span>
          )}
        </div>
        {editing === code && status && !confirmEdit && (
          <div className="mb-1 ml-8">
            <CreateStatus
              key={code}
              initial={status}
              listed={[...shown, ...hidden]}
              pool={pool}
              term={term}
              look={look}
              onAddExisting={() => {}}
              onCreate={(next) => (count ? setConfirmEdit(next) : finishEdit(next))}
              onCancel={() => setEditing(null)}
            />
          </div>
        )}
        {editing === code && status && confirmEdit && (
          <div className="mb-1 ml-8 flex flex-col gap-2 rounded-md border border-warning p-2" role="alert">
            <span className="flex flex-wrap items-center gap-1 text-sm">
              <ValueName value={status} look={look} /> will be changed to <ValueName value={confirmEdit} look={look} /> on {plural(count)}. Are you sure you want to proceed?
            </span>
            <span className="flex gap-2">
              <button
                type="button"
                className="rounded-md bg-accent px-3 text-sm font-medium text-fg-inverse hover:bg-accent-hover"
                style={height}
                autoFocus
                title={`Change ${status.label} on ${plural(count)}`}
                onClick={() => finishEdit(confirmEdit)}
              >
                Change it
              </button>
              <button
                type="button"
                className="rounded-md border border-line-strong px-3 text-sm hover:bg-row-hover"
                style={height}
                title="Go back to editing without changing anything"
                onClick={() => setConfirmEdit(null)}
              >
                Go back
              </button>
            </span>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-2 text-sm">
      <p className="text-xs text-fg-subtle">
        Tick the statuses to show and drag them into the order work moves through: it sets ascending and descending sorts, kanban columns, and the pick
        list. A status not shown leaves those; records that hold one keep it.
      </p>
      <FlipList resetKey={listKey} className="flex flex-col">
        <p className="flex items-center gap-1.5 py-1 pr-2 pl-0.5 text-xs text-fg-subtle">
          <span className="w-5 shrink-0" />
          <span className="w-9 shrink-0 text-center">Show</span>
          <span>Status</span>
        </p>
        <div ref={reorder.listRef} role="group" aria-label="Shown statuses" className="relative flex flex-col">
          {reorder.indicator}
          {shown.map((code) => row(code, true))}
        </div>
        {hidden.length > 0 && <p className="mt-3 border-t border-line px-2 pt-2 pb-1 text-xs font-semibold text-fg-muted">Not shown</p>}
        <div role="group" aria-label="Statuses not shown" className="flex flex-col">
          {hidden.map((code) => row(code, false))}
        </div>
      </FlipList>
      <button
        type="button"
        className={`flex items-center gap-1.5 self-start whitespace-nowrap rounded-md border px-2 text-sm ${creating ? 'border-accent bg-accent-subtle' : 'border-line-strong hover:bg-row-hover'} disabled:opacity-40`}
        style={height}
        aria-expanded={creating}
        disabled={!canManage}
        title={disabledReason ?? (createNote ? `Add a status. ${createNote}` : 'Add a status at the end of the list')}
        onClick={() => setCreating((open) => !open)}
      >
        <Icon name="plus" size={13} /> Add Status
      </button>
      {creating && (
        <CreateStatus
          listed={shown}
          pool={pool}
          term={term}
          look={look}
          onAddExisting={(code) => {
            if (!shown.includes(code)) toggle(code);
            setCreating(false);
          }}
          onCreate={(status) => {
            onCreateValue(status);
            mark(status.code);
            setCreating(false);
          }}
          onCancel={() => setCreating(false)}
        />
      )}
      {creating && createNote && <p className="text-xs text-fg-subtle">{createNote}</p>}
      {disabledReason && <p className="text-xs text-fg-subtle">{disabledReason}</p>}
    </div>
  );
}

/** A value as it shows, with its short name, for "Old will be changed to New". */
function ValueName({ value, look }: { value: ListValue; look: ValueLook }) {
  return (
    <span className="inline-flex items-center gap-1">
      <StatusPill code={value.code} value={value} pillStyle={look === 'names' ? 'tint' : 'icon'} display="long" />
      {value.shortLabel && <span className="font-mono text-xs text-fg-subtle">({value.shortLabel})</span>}
    </span>
  );
}

function CreateStatus({
  listed,
  pool,
  term,
  look,
  initial,
  onAddExisting,
  onCreate,
  onCancel,
}: {
  /** Editing this value instead of making a new one: it keeps its code, so records holding it change with it. */
  initial?: ListValue;
  /** Values already on this field. */
  listed: string[];
  pool: ListValue[];
  term: ValueTerm;
  look: ValueLook;
  /** Bring back a status the studio already has. */
  onAddExisting: (code: string) => void;
  onCreate: (status: StatusValue) => void;
  onCancel: () => void;
}) {
  // A status starts with an icon and a color to change. A List value may leave both blank. Names only shows neither.
  const optionalLook = look !== 'status';
  const swatches = [...new Set([...pool, ...statusValues].map((status) => status.color).filter((swatch): swatch is string => !!swatch))];
  const [label, setLabel] = useState(initial?.label ?? '');
  const [short, setShort] = useState(initial?.shortLabel ?? '');
  const [icon, setIcon] = useState(initial ? (initial.icon ?? '') : look === 'status' ? 'circle' : '');
  const [color, setColor] = useState(initial ? (initial.color ?? '') : look === 'status' ? (swatches[0] ?? '#6f7378') : '');
  const shortLabel = optionalLook ? short.trim() : (short || label.replace(/[^A-Za-z0-9]/g, '').slice(0, 3)).toUpperCase().slice(0, 4);
  const code = initial?.code ?? `${term === STATUS_TERM ? 'cs-' : ''}${label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
  const taken = pool.some(
    (status) => status.code !== initial?.code && (status.code === code || status.label.toLowerCase() === label.trim().toLowerCase()),
  );
  // Names are how people, exports, and the API refer to a value, so long and short names are unique in the field.
  const shortTaken =
    !!shortLabel && pool.some((status) => status.code !== code && status.shortLabel?.toLowerCase() === shortLabel.toLowerCase());
  const missing = !label.trim()
    ? `Type a long name for the ${term.one} first`
    : taken
      ? `A ${term.one} with that name already exists`
      : shortTaken
        ? `Another ${term.one} already has the short name ${shortLabel}`
      : null;
  const shape = {
    ...(shortLabel ? { shortLabel } : optionalLook ? {} : { shortLabel: 'NEW' }),
    ...(look !== 'names' && color ? { color } : {}),
    ...(look !== 'names' && icon ? { icon } : {}),
  };
  const preview: StatusValue = { code: '__preview', label: label || `New ${term.one}`, ...shape };
  const unchanged =
    !!initial &&
    label.trim() === initial.label &&
    (shape.shortLabel ?? '') === (initial.shortLabel ?? '') &&
    (shape.color ?? '') === (initial.color ?? '') &&
    (shape.icon ?? '') === (initial.icon ?? '');
  const blocked = missing ?? (unchanged ? `Nothing to update yet. Change the name, short name${look === 'names' ? '' : ', icon, or color'} first.` : null);
  const ready = !blocked;
  const needle = label.trim().toLowerCase();
  const existing = needle && !initial
    ? pool.filter(
        (status) =>
          !listed.includes(status.code) &&
          (status.label.toLowerCase().split(/\s+/).some((word) => word.startsWith(needle)) || status.label.toLowerCase().startsWith(needle) || status.shortLabel?.toLowerCase() === needle),
      )
    : [];
  const alreadyListed = initial ? undefined : pool.find((status) => listed.includes(status.code) && status.label.toLowerCase() === needle);

  return (
    <div className="flex flex-col gap-3 rounded-md border border-line p-3">
      <div className="flex flex-wrap gap-3">
        <label className="flex min-w-40 flex-1 flex-col gap-1">
          <span className="flex flex-wrap items-baseline gap-x-2 text-fg-muted">
            <span>Long name</span>
            {taken && label.trim() ? <span className="text-xs text-danger">A {term.one} with that name already exists.</span> : null}
          </span>
          <input className={control} style={height} value={label} placeholder={term === STATUS_TERM ? 'In Lighting' : 'Animation'} onChange={(event) => setLabel(event.target.value)} />
          {existing.length > 0 && (
            <span className="flex flex-wrap items-center gap-1 text-xs text-fg-subtle">
              The studio already has
              {existing.slice(0, 5).map((status) => (
                <button
                  key={status.code}
                  type="button"
                  title={`Add ${status.label} to this field`}
                  className="rounded-sm hover:bg-row-hover"
                  onClick={() => onAddExisting(status.code)}
                >
                  <StatusPill code={status.code} value={status} pillStyle="tint" display="long" />
                </button>
              ))}
              <span>Click one to add it.</span>
            </span>
          )}
          {alreadyListed && <span className="text-xs text-fg-subtle">{alreadyListed.label} is already on this field.</span>}
        </label>
        <label className="flex w-24 flex-col gap-1">
          <span className="flex flex-wrap items-baseline gap-x-2 text-fg-muted">
            <span>Short name{optionalLook ? ' (optional)' : ''}</span>
            {shortTaken ? <span className="text-xs text-danger">Another {term.one} already has the short name {shortLabel}.</span> : null}
          </span>
          <input
            className={`${control} font-mono uppercase`}
            style={height}
            value={short}
            maxLength={4}
            placeholder={optionalLook ? 'ANM' : shortLabel || 'LGT'}
            title={optionalLook ? 'A short name for compact columns. Leave it empty to show the long name there.' : undefined}
            onChange={(event) => setShort(event.target.value.toUpperCase())}
          />
        </label>
      </div>
      {look !== 'names' && (
        <>
          <div className="flex flex-col gap-1">
            <span className="text-fg-muted">{look === 'icons' ? 'Icon (optional)' : 'Icon'}</span>
            <Suspense fallback={<p className="text-xs text-fg-subtle">Loading icons…</p>}>
              <IconPicker value={icon} color={color || 'currentColor'} onChange={setIcon} />
            </Suspense>
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-fg-muted">{look === 'icons' ? 'Icon color (optional)' : 'Icon color'}</span>
            <StatusColorPicker
              label="Icon color"
              color={color}
              swatches={swatches}
              onChange={setColor}
              swatchTitle={(swatch, selected) => (selected ? `${swatch} is the icon color` : `Use ${swatch} for the icon`)}
            />
          </div>
        </>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-xs text-fg-subtle">Preview</span>
        <PreviewValue status={preview} icons={look !== 'names'} required={look === 'status'} />
        <span className="ml-auto flex shrink-0 gap-2">
          <button type="button" className="shrink-0 whitespace-nowrap rounded-md border border-line-strong px-3 text-sm hover:bg-row-hover" style={height} onClick={onCancel}>
            Cancel
          </button>
          <button
            type="button"
            className={`shrink-0 whitespace-nowrap rounded-md px-3 text-sm font-medium text-fg-inverse ${ready ? 'bg-accent hover:bg-accent-hover' : 'cursor-default bg-accent opacity-40'}`}
            style={height}
            disabled={!ready}
            title={blocked ?? (initial ? `Update ${initial.label} with these changes` : `Add ${label.trim()}`)}
            onClick={() => onCreate({ code, label: label.trim(), ...shape })}
          >
            {initial ? `Update ${term.one}` : `Add ${term.one}`}
          </button>
        </span>
      </div>
    </div>
  );
}

/** A value not saved yet, as it shows in a view: its colored icon beside its name in plain text, when it has one. */
function PreviewValue({ status, icons, required }: { status: StatusValue; icons: boolean; required: boolean }) {
  return (
    <span className="flex items-center gap-3">
      <span className="inline-flex items-center gap-1.5 text-sm whitespace-nowrap text-fg">
        {icons &&
          (status.icon ? (
            <Icon name={status.icon} size={14} strokeWidth={2} className="shrink-0" style={{ color: status.color || 'var(--sgp-color-text-subtle)' }} />
          ) : required ? (
            <span className="size-3.5 shrink-0 rounded-sm border border-dashed border-line-strong" title="No icon picked yet" />
          ) : null)}
        {status.label}
        {status.shortLabel && <span className="font-mono text-xs text-fg-subtle">{status.shortLabel}</span>}
      </span>
      {icons && status.icon && <span className="text-xs text-fg-subtle">The color applies to the icon only; the name stays in the plain text color.</span>}
    </span>
  );
}

