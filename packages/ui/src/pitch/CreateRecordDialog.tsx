import { choiceOptions, people, type EffectiveField } from '@sgp/mock-data';
import { useMemo, useState } from 'react';
import {
  createValueFromForm,
  defaultRequiredValue,
  fieldIsEmpty,
  formTextOf,
  otherFieldsOf,
  requiredFieldsOf,
} from './createRecordFields';
import { Icon } from './Icon';
import { linkLockReason } from './recordLocks';
import { linkableRecords, recordName, type AnyRecord } from './records';

const height = { height: 'var(--sgp-row-compact)' };
const control =
  'min-w-0 rounded-md border border-line-strong bg-surface-sunken px-2 text-sm text-fg outline-none focus:border-accent';

type FormValue = string | string[] | boolean;

function initialValues(fields: EffectiveField[]): Record<string, FormValue> {
  const values: Record<string, FormValue> = {};
  for (const field of fields) {
    if (field.type === 'checkbox') values[field.api_name] = false;
    else if (field.type === 'multi_link') values[field.api_name] = [];
    else values[field.api_name] = String(defaultRequiredValue(field) ?? '');
  }
  return values;
}

function linkChoices(field: EffectiveField, projectId: string | null) {
  const options: { id: string; label: string; locked?: string }[] = [];
  for (const table of field.linkTo ?? []) {
    for (const record of linkableRecords(table, projectId)) {
      options.push({ id: record.id, label: recordName(table, record), locked: linkLockReason(record.id) });
    }
  }
  return options;
}

function FieldControl({
  field,
  value,
  projectId,
  autoFocus,
  invalid,
  onChange,
}: {
  field: EffectiveField;
  value: FormValue | undefined;
  projectId: string | null;
  autoFocus?: boolean;
  invalid?: boolean;
  onChange: (value: FormValue) => void;
}) {
  const title = `${field.label}${field.required ? '. Required' : ''}${field.unique ? (field.unique === 'project' ? ', and unique in this project' : ', and unique') : ''}.`;
  if (field.type === 'checkbox') {
    return (
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="accent-[var(--sgp-color-accent)]"
          checked={!!value}
          aria-label={field.label}
          title={title}
          onChange={(event) => onChange(event.target.checked)}
        />
        Yes
      </label>
    );
  }
  if (field.type === 'status' || field.type === 'list') {
    return (
      <select
        className={control}
        style={height}
        value={String(value ?? '')}
        aria-label={field.label}
        aria-invalid={invalid}
        title={title}
        autoFocus={autoFocus}
        onChange={(event) => onChange(event.target.value)}
      >
        {!field.required && <option value=""></option>}
        {choiceOptions(field).map((option) => (
          <option key={option.code} value={option.code}>
            {option.label}
          </option>
        ))}
      </select>
    );
  }
  if (field.type === 'person') {
    return (
      <select
        className={control}
        style={height}
        value={String(value ?? '')}
        aria-label={field.label}
        title={title}
        autoFocus={autoFocus}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value=""></option>
        {people.map((person) => (
          <option key={person.id} value={person.id}>
            {person.name}
          </option>
        ))}
      </select>
    );
  }
  if (field.type === 'link') {
    return (
      <select
        className={control}
        style={height}
        value={String(value ?? '')}
        aria-label={field.label}
        title={title}
        autoFocus={autoFocus}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value=""></option>
        {linkChoices(field, projectId).map((option) => (
          <option key={option.id} value={option.id} disabled={!!option.locked} title={option.locked}>
            {option.label}
          </option>
        ))}
      </select>
    );
  }
  if (field.type === 'multi_link') {
    const chosen = Array.isArray(value) ? value : [];
    return (
      <select
        multiple
        className={`${control} min-h-16 py-1`}
        value={chosen}
        aria-label={field.label}
        title={`${title} Hold Command or Control to pick more than one.`}
        onChange={(event) => onChange([...event.target.selectedOptions].map((option) => option.value))}
      >
        {linkChoices(field, projectId).map((option) => (
          <option key={option.id} value={option.id} disabled={!!option.locked} title={option.locked}>
            {option.label}
          </option>
        ))}
      </select>
    );
  }
  return (
    <input
      className={control}
      style={height}
      value={formTextOf(field, value ?? '')}
      aria-label={field.label}
      aria-invalid={invalid}
      title={title}
      autoFocus={autoFocus}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

/**
 * Asks for a new record's required fields before it is created. Other fillable fields sit in a collapsed section.
 * A field set unique must not match another record's value (in the same project when it is unique per project),
 * the same rule a cell edit follows.
 */
export function CreateRecordDialog({
  noun,
  table,
  fields,
  records,
  projectId,
  onClose,
  onCreate,
}: {
  /** The table's noun, for example "shot". */
  noun: string;
  table: string;
  /** Every field of the table, in order. */
  fields: EffectiveField[];
  /** Records the new one must not clash with on a unique field. */
  records: AnyRecord[];
  projectId: string | null;
  onClose: () => void;
  onCreate: (values: Record<string, unknown>) => void;
}) {
  const required = useMemo(() => requiredFieldsOf(fields, table), [fields, table]);
  const other = useMemo(() => otherFieldsOf(fields, table), [fields, table]);
  const [values, setValues] = useState<Record<string, FormValue>>(() => initialValues([...required, ...other]));
  const [otherOpen, setOtherOpen] = useState(false);
  const [touchedFields, setTouchedFields] = useState<Record<string, boolean>>({});
  const setField = (api_name: string, value: FormValue) => {
    setTouchedFields((all) => ({ ...all, [api_name]: true }));
    setValues((all) => ({ ...all, [api_name]: value }));
  };

  const problemOf = (field: EffectiveField, requiredField: boolean): string | null => {
    const raw = values[field.api_name];
    if (field.type === 'checkbox') return null;
    const stored = createValueFromForm(field, raw);
    const blank = raw == null || raw === '' || (Array.isArray(raw) && raw.length === 0);
    if (blank) return requiredField ? `Enter a ${field.label.toLowerCase()} to create the ${noun}.` : null;
    if ((field.type === 'number' || field.type === 'currency' || field.type === 'percent' || field.type === 'duration') && typeof stored !== 'number') {
      return `Enter a number for ${field.label}.`;
    }
    if (field.type === 'date' && (typeof stored !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(stored))) {
      return `Enter a date for ${field.label}.`;
    }
    if (field.type === 'datetime' && (typeof stored !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(stored))) {
      return `Enter a date and time for ${field.label}.`;
    }
    const empty = fieldIsEmpty(field, stored) || stored == null || stored === '';
    if (empty) return requiredField ? `Enter a ${field.label.toLowerCase()} to create the ${noun}.` : null;
    if (field.unique) {
      const peers = field.unique === 'project' ? records.filter((record) => (record.project ?? null) === projectId) : records;
      const clash = peers.some((record) => String(record[field.api_name] ?? '').trim().toLowerCase() === String(stored).trim().toLowerCase());
      if (clash) return `Another ${noun} ${field.unique === 'project' ? 'in this project ' : ''}already has the ${field.label.toLowerCase()} "${stored}".`;
    }
    return null;
  };
  const problems = [...required.map((field) => ({ field, problem: problemOf(field, true) })), ...other.map((field) => ({ field, problem: problemOf(field, false) }))];
  const blocked = problems.find((item) => item.problem)?.problem ?? null;
  const touched = (field: EffectiveField) => !!touchedFields[field.api_name] || field.type === 'status' || field.type === 'list';
  const create = () => {
    if (blocked) return;
    const stored: Record<string, unknown> = {};
    for (const field of [...required, ...other]) {
      const value = createValueFromForm(field, values[field.api_name]);
      if (field.type === 'checkbox' || !fieldIsEmpty(field, value)) stored[field.api_name] = value;
    }
    onCreate(stored);
  };

  const renderField = (field: EffectiveField, index: number, requiredField: boolean) => {
    const problem = problemOf(field, requiredField);
    const show = !!problem && (requiredField ? touched(field) : true);
    return (
      <label key={field.api_name} className="flex flex-col gap-1">
        <span className="flex flex-wrap items-baseline gap-x-2 text-xs font-semibold uppercase tracking-wide text-fg-subtle">
          <span>{field.label}</span>
          {show ? <span className="font-normal normal-case tracking-normal text-danger">{problem}</span> : null}
        </span>
        <FieldControl
          field={{ ...field, required: requiredField || field.required }}
          value={values[field.api_name]}
          projectId={projectId}
          autoFocus={requiredField && index === 0}
          invalid={show}
          onChange={(value) => setField(field.api_name, value)}
        />
      </label>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-canvas/70 p-4" role="presentation" onClick={onClose}>
      <form
        role="dialog"
        aria-label={`Create ${noun}`}
        className="flex max-h-[90vh] w-full max-w-md flex-col gap-3 overflow-y-auto rounded-lg border border-line-strong bg-surface-raised p-4 text-fg shadow-lg"
        onClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.stopPropagation();
            onClose();
          }
        }}
        onSubmit={(event) => {
          event.preventDefault();
          create();
        }}
      >
        <h2 className="text-lg font-semibold">Create {noun}</h2>
        <section className="flex flex-col gap-3" aria-label="Required fields">
          <h3 className="text-sm font-semibold">Required fields</h3>
          {required.map((field, index) => renderField(field, index, true))}
        </section>
        {other.length > 0 && (
          <section className="flex flex-col gap-3" aria-label="Other fields">
            <button
              type="button"
              className="flex items-center gap-1 self-start text-sm font-semibold"
              aria-expanded={otherOpen}
              title={otherOpen ? 'Other fields is open. Click to hide the other fields you can fill out.' : 'Other fields is collapsed. Click to show the other fields you can fill out.'}
              onClick={() => setOtherOpen((open) => !open)}
            >
              <Icon name={otherOpen ? 'chevron-down' : 'chevron-right'} size={12} />
              Other fields
            </button>
            {otherOpen && other.map((field, index) => renderField(field, index, false))}
          </section>
        )}
        <div className="flex justify-end gap-2">
          <button
            type="button"
            className="rounded-md border border-line-strong px-3 text-sm hover:bg-row-hover"
            style={height}
            title={`Close without creating the ${noun}`}
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-md bg-accent px-3 text-sm font-medium text-fg-inverse hover:bg-accent-hover disabled:cursor-default disabled:opacity-50"
            style={height}
            disabled={!!blocked}
            title={blocked ?? `Create the ${noun}`}
          >
            <Icon name="plus" size={14} />
            Create {noun}
          </button>
        </div>
      </form>
    </div>
  );
}

/** Says where a new record went when it is not on the page in view: its place in the page's sort order. */
export function NewRecordNotice({ message, onOk }: { message: string; onOk: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-canvas/70 p-4" role="presentation">
      <div role="alertdialog" aria-label="Record created" className="flex w-full max-w-md flex-col gap-3 rounded-lg border border-line-strong bg-surface-raised p-4 text-fg shadow-lg">
        <p className="text-md">{message}</p>
        <div className="flex justify-end">
          <button
            type="button"
            autoFocus
            className="rounded-md bg-accent px-3 text-sm font-medium text-fg-inverse hover:bg-accent-hover"
            style={height}
            title="Close this message"
            onClick={onOk}
          >
            OK
          </button>
        </div>
      </div>
    </div>
  );
}
