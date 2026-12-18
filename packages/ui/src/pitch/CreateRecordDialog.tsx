import type { EffectiveField } from '@sgp/mock-data';
import { useState } from 'react';
import { Icon } from './Icon';
import type { AnyRecord } from './records';

const height = { height: 'var(--sgp-row-compact)' };
const control =
  'min-w-0 rounded-md border border-line-strong bg-surface-sunken px-2 text-sm text-fg outline-none focus:border-accent';

/**
 * Asks for a new record's required fields before it is created. A field set unique must not match another record's
 * value (in the same project when it is unique per project), the same rule a cell edit follows.
 */
export function CreateRecordDialog({
  noun,
  fields,
  records,
  projectId,
  onClose,
  onCreate,
}: {
  /** The table's noun, for example "shot". */
  noun: string;
  /** The required fields, in order. */
  fields: EffectiveField[];
  /** Records the new one must not clash with on a unique field. */
  records: AnyRecord[];
  projectId: string | null;
  onClose: () => void;
  onCreate: (values: Record<string, string>) => void;
}) {
  const [values, setValues] = useState<Record<string, string>>({});
  const problemOf = (field: EffectiveField): string | null => {
    const value = (values[field.api_name] ?? '').trim();
    if (!value) return `Enter a ${field.label.toLowerCase()} to create the ${noun}.`;
    if (field.unique) {
      const peers = field.unique === 'project' ? records.filter((record) => (record.project ?? null) === projectId) : records;
      const clash = peers.some((record) => String(record[field.api_name] ?? '').trim().toLowerCase() === value.toLowerCase());
      if (clash) return `Another ${noun} ${field.unique === 'project' ? 'in this project ' : ''}already has the ${field.label.toLowerCase()} "${value}".`;
    }
    return null;
  };
  const problems = fields.map((field) => ({ field, problem: problemOf(field) }));
  const blocked = problems.find((item) => item.problem)?.problem ?? null;
  const touched = (field: EffectiveField) => (values[field.api_name] ?? '') !== '';
  const create = () => {
    if (blocked) return;
    onCreate(Object.fromEntries(fields.map((field) => [field.api_name, (values[field.api_name] ?? '').trim()])));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-canvas/70 p-4" role="presentation" onClick={onClose}>
      <form
        role="dialog"
        aria-label={`Create ${noun}`}
        className="flex w-full max-w-md flex-col gap-3 rounded-lg border border-line-strong bg-surface-raised p-4 text-fg shadow-lg"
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
        {problems.map(({ field, problem }, index) => (
          <label key={field.api_name} className="flex flex-col gap-1">
            <span className="text-xs font-semibold uppercase tracking-wide text-fg-subtle">{field.label}</span>
            <input
              className={control}
              style={height}
              value={values[field.api_name] ?? ''}
              aria-label={field.label}
              aria-invalid={touched(field) && !!problem}
              title={`${field.label}. Required${field.unique ? field.unique === 'project' ? ', and unique in this project' : ', and unique' : ''}.`}
              autoFocus={index === 0}
              onChange={(event) => setValues((all) => ({ ...all, [field.api_name]: event.target.value }))}
            />
            {touched(field) && problem && <span className="text-xs text-danger">{problem}</span>}
          </label>
        ))}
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
