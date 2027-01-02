import { choiceOf, choiceOptions as fieldChoices, tables, type EffectiveField, type NumberDisplay } from '@sgp/mock-data';
import { useEffect, useRef, useState } from 'react';
import type { ChoiceOption } from './ChoiceEditor';
import { isPairField } from './connections';
import { linkLockReason } from './recordLocks';
import { formatDate, formatDateTime, parseDateText, parseDateTimeText } from './dates';
import { DatePicker } from './DatePicker';
import { numberEditText, parseNumberText } from './numberDisplay';
import { linkableRecords, recordName, recordsOf, tableLabel, type AnyRecord } from './records';
import { reverseIdsOf, reverseReadOnly } from './reverseLinks';

const NUMBERS = new Set(['number', 'currency', 'percent', 'duration']);
const PERCENT: NumberDisplay = { style: 'percent', decimals: 0 };
const EDITABLE = new Set([...NUMBERS, 'text', 'url', 'date', 'datetime', 'status', 'list', 'icon']);
/** Tables the platform keeps for itself; nothing links to their records from a cell. */
const NOT_LINKABLE = new Set(tables.filter((table) => table.linkable === false).map((table) => table.api_name));

/** Person fields that say who did something. The platform writes them, so nobody can put another name on it. */
const WHO_DID_IT = new Set(['created_by', 'updated_by', 'who', 'author', 'reviewed_by']);

/** The platform writes these. A changed ID would break every link to the record. */
const PLATFORM_WRITES = new Set(['id', 'created_at', 'updated_at']);

/** The tables a link or person field points at. */
function linkTables(field: EffectiveField): string[] {
  return field.type === 'person' ? ['Person'] : (field.linkTo ?? []);
}

/** Whether a field that holds one record can be left empty. The app's own links, such as a Shot's Sequence, cannot. */
export function canClear(field: EffectiveField) {
  return !field.required && (field.type === 'person' || (field.type === 'link' && !field.system));
}

export function fieldEditable(field: EffectiveField, table?: string) {
  if (field.related || field.api_name === 'project' || PLATFORM_WRITES.has(field.api_name)) return false;
  if (field.reverseOf && reverseReadOnly(field)) return false;
  // The permission a person holds is picked from the live Company permissions.
  if (field.permissionScope) return true;
  // A connection's two records and its name come from the link that made it.
  if (isPairField(table, field.api_name)) return false;
  // Event history is written by the platform; nobody edits those system fields in cells.
  if (table === 'Event' && field.system) return false;
  if (field.type === 'link' || field.type === 'multi_link') {
    return (field.linkTo ?? []).some((code) => !NOT_LINKABLE.has(code) && recordsOf(code).length > 0);
  }
  if (field.type === 'person') return !WHO_DID_IT.has(field.api_name);
  if (field.type === 'checkbox') return true;
  return EDITABLE.has(field.type);
}

/** Pick-list fields edit in a dropdown: one value, or several shown as chips. */
export function choiceKind(field: EffectiveField, table?: string): 'single' | 'multi' | null {
  if (!fieldEditable(field, table)) return null;
  if (field.type === 'multi_link') return 'multi';
  if (field.type === 'status' || field.type === 'list' || field.type === 'link' || field.type === 'person' || field.type === 'checkbox') return 'single';
  return null;
}

/** The values a pick-list cell can take for this shot, in their natural order. */
export function choiceOptions(field: EffectiveField, shot: AnyRecord): ChoiceOption[] {
  if (field.type === 'status' || field.type === 'list') {
    return fieldChoices(field).map((value) => ({ id: value.code, label: value.label, keywords: `${value.code} ${value.shortLabel ?? ""}` }));
  }
  if (field.type === 'checkbox') {
    return [
      { id: 'true', label: 'Yes', keywords: 'yes true on' },
      { id: 'false', label: 'No', keywords: 'no false off' },
    ];
  }
  const tables = linkTables(field);
  const options: ChoiceOption[] = [];
  for (const table of tables.filter((code) => field.permissionScope || !NOT_LINKABLE.has(code))) {
    for (const record of linkableRecords(table, shot.project ?? null)) {
      if (field.permissionScope && record.scope !== field.permissionScope) continue;
      const label = recordName(table, record);
      // A second name (a sequence's title beside its code) helps pick it; with several tables, which table it is.
      const name = typeof record.name === 'string' && record.name !== label ? record.name : undefined;
      options.push({ id: record.id, label, keywords: name, detail: tables.length > 1 ? [tableLabel(table), name].filter(Boolean).join(' · ') : name, locked: linkLockReason(record.id) });
    }
  }
  return options;
}

/** The ids a pick-list cell holds now. */
export function choiceValue(field: EffectiveField, shot: AnyRecord): string[] {
  if (field.reverseOf) return reverseIdsOf(shot, field);
  if (field.type === 'checkbox') return [shot[field.api_name] ? 'true' : 'false'];
  const raw = shot[field.api_name];
  if (Array.isArray(raw)) return raw.map(String);
  return raw == null || raw === '' ? [] : [String(raw)];
}

/** What the editor shows. Dates are the stored ISO day, statuses the long name. */
export function fieldEditText(field: EffectiveField, shot: AnyRecord): string {
  const raw = shot[field.api_name];
  if (field.type === 'date') return typeof raw === 'string' ? formatDate(raw.slice(0, 10)) : '';
  if (field.type === 'datetime') return typeof raw === 'string' ? formatDateTime(raw, field.dateFormat) : '';
  if (field.type === 'status' || field.type === 'list') {
    const code = String(raw ?? '');
    return choiceOf(field, code)?.label ?? code;
  }
  if (NUMBERS.has(field.type) && typeof raw === 'number') return field.type === 'percent' ? numberEditText(raw, PERCENT) : numberEditText(raw, field.display);
  if (raw == null) return '';
  return String(raw);
}

/** The number as typed, read the way the field shows it: 12 in a percent field is 12%, and 3d in a duration field is 3. */
function numberText(field: EffectiveField, text: string) {
  if (field.type === 'percent') return text && !text.endsWith('%') ? `${text}%` : text;
  return field.type === 'duration' ? text.replace(/\s*d$/i, '') : text;
}

function matchChoice(field: EffectiveField, text: string): string | null {
  const needle = text.trim().toLowerCase();
  if (!needle) return null;
  const match = fieldChoices(field).find(
    (item) => item.code.toLowerCase() === needle || item.label.toLowerCase() === needle || item.shortLabel?.toLowerCase() === needle,
  );
  return match?.code ?? null;
}

/** What an accepted edit writes: a patch on the record, or link values kept on the other side. */
export interface FieldChange {
  patch: Partial<AnyRecord>;
  reverse?: { record: AnyRecord; field: EffectiveField; ids: string[] };
}

/** The records a unique value may not repeat: the same project's, or the whole table's. */
export function uniquePeers(field: EffectiveField, record: AnyRecord, records: AnyRecord[]) {
  if (field.unique !== 'project') return records;
  return records.filter((item) => (item.project ?? null) === (record.project ?? null));
}

export function commitField(
  field: EffectiveField,
  input: string | string[],
  shot: AnyRecord,
  shots: AnyRecord[],
  lock: 'open' | 'locked' | 'system',
  table?: string,
): ({ ok: true; changed: boolean } & FieldChange) | { ok: false; reason: string } {
  const locked = lock === 'system' ? 'Locked by the system. This cannot be changed.' : 'This record is locked. Unlock it to change this value.';
  if (!fieldEditable(field, table)) return { ok: false, reason: 'This field cannot be edited.' };
  if (field.type === 'checkbox') {
    const ids = (Array.isArray(input) ? input : [input]).filter(Boolean);
    if (ids.length !== 1 || (ids[0] !== 'true' && ids[0] !== 'false')) return { ok: false, reason: 'Pick yes or no.' };
    const stored = ids[0] === 'true';
    const changed = !!shot[field.api_name] !== stored;
    if (!changed) return { ok: true, changed: false, patch: {} };
    if (lock !== 'open') return { ok: false, reason: locked };
    return { ok: true, changed: true, patch: { [field.api_name]: stored } as Partial<AnyRecord> };
  }
  if (field.type === 'link' || field.type === 'person' || field.type === 'multi_link') {
    const allowed = new Set(choiceOptions(field, shot).map((option) => option.id));
    const ids = (Array.isArray(input) ? input : [input]).filter(Boolean);
    if (ids.some((id) => !allowed.has(id))) return { ok: false, reason: 'Pick a record this field can link to.' };
    const one = field.type !== 'multi_link';
    if (one && ids.length !== 1 && !(ids.length === 0 && canClear(field))) return { ok: false, reason: field.type === 'person' ? 'Pick a person.' : 'Pick one record.' };
    const stored = one ? (ids[0] ?? null) : ids;
    const changed = JSON.stringify(choiceValue(field, shot)) !== JSON.stringify(ids);
    if (!changed) return { ok: true, changed: false, patch: {} };
    if (lock !== 'open') return { ok: false, reason: locked };
    if (field.reverseOf) return { ok: true, changed: true, patch: {}, reverse: { record: shot, field, ids } };
    return { ok: true, changed: true, patch: { [field.api_name]: stored } as unknown as Partial<AnyRecord> };
  }
  const text = Array.isArray(input) ? (input[0] ?? '') : input;
  const trimmed = text.trim();
  let stored: string | number | null = null;
  if (NUMBERS.has(field.type)) {
    const number = parseNumberText(numberText(field, trimmed));
    if (number === null && (trimmed || field.type === 'number' || field.required)) return { ok: false, reason: `Enter a number for ${field.label}.` };
    stored = number;
  } else if (field.type === 'date') {
    const iso = parseDateText(trimmed);
    if (!iso) return { ok: false, reason: `Enter a date for ${field.label}.` };
    stored = iso;
  } else if (field.type === 'datetime') {
    const iso = parseDateTimeText(trimmed);
    if (!iso) return { ok: false, reason: `Enter a date and time for ${field.label}.` };
    stored = iso;
  } else if (field.type === 'status' || field.type === 'list') {
    const code = matchChoice(field, trimmed);
    if (!code) return { ok: false, reason: `Enter a ${field.label} value from the list.` };
    stored = code;
  } else if (field.type === 'icon') {
    if (!trimmed) return { ok: false, reason: 'Pick an icon.' };
    stored = trimmed;
  } else if (field.type === 'text' || field.type === 'url') {
    if (field.unique && trimmed === '') return { ok: false, reason: `${field.label} cannot be empty.` };
    if (field.unique && uniquePeers(field, shot, shots).some((item) => item.id !== shot.id && String(item[field.api_name] ?? '').toLowerCase() === trimmed.toLowerCase())) {
      return { ok: false, reason: `Another record already has this ${field.label}.` };
    }
    stored = trimmed;
  } else {
    return { ok: false, reason: 'This field cannot be edited.' };
  }
  const changed = String(shot[field.api_name] ?? '') !== String(stored ?? '');
  if (!changed) return { ok: true, changed: false, patch: {} };
  if (lock !== 'open') return { ok: false, reason: locked };
  return { ok: true, changed: true, patch: { [field.api_name]: stored } as Partial<AnyRecord> };
}

/** The text box for one cell. Enter, Tab, and blur save. Escape cancels. */
export function CellEditor({
  value,
  numeric,
  date = false,
  heading,
  onCommit,
}: {
  value: string;
  numeric: boolean;
  /** Date fields open a calendar under the cell; typing still works. */
  date?: boolean;
  /** Shown above the box when the value applies to more than one record. */
  heading?: string;
  onCommit: (text: string, how: 'save' | 'cancel', tab: -1 | 0 | 1) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const done = useRef(false);
  const [draft, setDraft] = useState(value);

  useEffect(() => {
    const input = ref.current;
    if (!input) return;
    input.focus();
    input.select();
  }, []);

  const finish = (how: 'save' | 'cancel', tab: -1 | 0 | 1 = 0, text = draft) => {
    if (done.current) return;
    done.current = true;
    onCommit(text, how, tab);
  };

  return (
    <>
    {heading && (
      <span className="absolute bottom-full left-0 z-30 mb-0.5 whitespace-nowrap rounded-sm border border-line bg-surface-raised px-1.5 py-0.5 text-xs font-semibold text-fg">
        {heading}
      </span>
    )}
    <input
      ref={ref}
      aria-label={heading ?? 'Edit cell'}
      value={draft}
      onChange={(event) => setDraft(event.target.value)}
      onMouseDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
      onBlur={() => finish('save')}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          finish('cancel');
          return;
        }
        if (event.key === 'Enter') {
          event.preventDefault();
          finish('save');
          return;
        }
        if (event.key === 'Tab') {
          event.preventDefault();
          finish('save', event.shiftKey ? -1 : 1);
        }
      }}
      className={`h-full w-full min-w-0 bg-transparent text-sm text-fg outline outline-1 outline-accent ${numeric ? 'text-right tabular-nums' : ''}`}
      style={{ userSelect: 'text' }}
    />
    {date && <DatePicker anchorRef={ref} value={parseDateText(draft)} onPick={(iso) => finish('save', 0, formatDate(iso))} />}
    </>
  );
}
