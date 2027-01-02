import { isRestricted, withoutRestricted } from './hiddenFields';
import { choiceOptions, people, type EffectiveField } from '@sgp/mock-data';
import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import {
  isRequiredField,
  legacyValueLabel,
  requiredValueIsValid,
} from './createRecordFields';
import { Icon } from './Icon';
import { uniquePeers } from './cellEdit';
import { cellText, uniqueCopy, type TablePageModel } from './tablePage';
import { linkableRecords, recordName, type AnyRecord } from './records';
import { type ChoiceDisplays } from './viewDisplay';

export interface ShotClip {
  /** The table's plural name, for the exported file: "shots.csv". */
  fileStem: string;
  columns: { api_name: string; label: string }[];
  rows: { id: string; cells: string[] }[];
  records: AnyRecord[];
}

let clip: ShotClip | null = null;
const listeners = new Set<() => void>();

function publish(next: ShotClip | null) {
  clip = next;
  listeners.forEach((listen) => listen());
}

/** Records copied in this session. Paste is offered wherever the page has blank space. */
export function useCopiedShots() {
  const [value, setValue] = useState(clip);
  useEffect(() => {
    const sync = () => setValue(clip);
    listeners.add(sync);
    return () => {
      listeners.delete(sync);
    };
  }, []);
  return value;
}

export function shotClip(page: TablePageModel, shots: AnyRecord[], statusDisplay: ChoiceDisplays): ShotClip {
  const columns = page.columns.filter((c) => c.type !== 'media');
  return {
    fileStem: page.kind.label.toLowerCase().replace(/\s+/g, '-'),
    columns: columns.map((c) => ({ api_name: c.api_name, label: c.label })),
    rows: shots.map((shot) => ({ id: shot.id, cells: columns.map((c) => cellText(c, shot, statusDisplay)) })),
    records: shots,
  };
}

export function copyShots(page: TablePageModel, shots: AnyRecord[], statusDisplay: ChoiceDisplays) {
  const copied = shotClip(page, shots, statusDisplay);
  const text = [copied.columns.map((c) => c.label).join('\t'), ...copied.rows.map((r) => r.cells.join('\t'))].join('\n');
  navigator.clipboard?.writeText(text).catch(() => undefined);
  publish(copied);
}

export function exportShotsCsv(copied: ShotClip) {
  const esc = (value: string) => (/[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);
  const lines = [copied.columns.map((c) => esc(c.label)).join(','), ...copied.rows.map((r) => r.cells.map(esc).join(','))];
  const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${copied.fileStem}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export interface PastePreview {
  source: AnyRecord;
  /** Field code to the renamed value, for fields set unique. */
  renamed: Record<string, string>;
}

/** New shots from a paste: fresh ids and reserved fields, and " copy" on fields set unique. */
export function planPaste(
  records: AnyRecord[],
  existing: AnyRecord[],
  page: TablePageModel,
  viewerId: string,
  fields: EffectiveField[] = page.fields,
): { shots: AnyRecord[]; preview: PastePreview[] } {
  const uniqueFields = fields.filter((field) => field.unique);
  // One set of used values per field, or per field and project when it is unique within a project.
  const taken = new Map<string, Set<string>>();
  const takenFor = (field: EffectiveField, source: AnyRecord) => {
    const key = field.unique === 'project' ? `${field.api_name}:${source.project ?? ''}` : field.api_name;
    const used = taken.get(key) ?? new Set(uniquePeers(field, source, existing).map((s) => String(s[field.api_name] ?? '')));
    taken.set(key, used);
    return used;
  };
  const now = new Date().toISOString();
  const preview: PastePreview[] = [];
  const shots = records.map(withoutRestricted).map((source, i) => {
    const renamed: Record<string, string> = {};
    const shot: AnyRecord = {
      ...source,
      id: `sh-paste-${now.slice(11, 19).replace(/:/g, '')}-${i}`,
      created_at: now,
      created_by: viewerId,
      updated_at: now,
      updated_by: viewerId,
    };
    for (const field of uniqueFields) {
      const code = field.api_name;
      // A value the viewer cannot read is not copied, so there is nothing to make unique.
      if (isRestricted(records[i]!, code)) continue;
      const next = uniqueCopy(String(source[code] ?? ''), takenFor(field, source));
      renamed[code] = next;
      (shot as unknown as Record<string, unknown>)[code] = next;
    }
    preview.push({ source, renamed });
    return shot;
  });
  return { shots, preview };
}

export interface LegacyPasteIssue {
  field: EffectiveField;
  /** The stored value that is no longer valid. */
  value: string;
  /** The name a person sees for that value. */
  label: string;
  count: number;
}

function storedKey(raw: unknown) {
  if (raw == null) return '';
  if (Array.isArray(raw)) return JSON.stringify(raw);
  return String(raw);
}

/** Distinct required field + copied value pairs that cannot be kept on the new records. */
export function legacyPasteIssues(
  shots: AnyRecord[],
  fields: EffectiveField[],
  existing: AnyRecord[],
  projectId: string | null,
): LegacyPasteIssue[] {
  const issues: LegacyPasteIssue[] = [];
  for (const field of fields) {
    if (!isRequiredField(field) || field.unique) continue;
    const counts = new Map<string, { raw: unknown; count: number }>();
    for (const shot of shots) {
      const raw = shot[field.api_name];
      if (requiredValueIsValid(field, raw, existing, projectId)) continue;
      const key = storedKey(raw);
      const current = counts.get(key);
      if (current) current.count += 1;
      else counts.set(key, { raw, count: 1 });
    }
    for (const [value, item] of counts) {
      issues.push({ field, value, label: legacyValueLabel(field, item.raw) || value, count: item.count });
    }
  }
  return issues;
}

/** Puts the chosen valid value on every pasted record that still holds this legacy value. */
export function applyLegacyReplacement(shots: AnyRecord[], issue: LegacyPasteIssue, replacement: string): AnyRecord[] {
  return shots.map((shot) => (storedKey(shot[issue.field.api_name]) === issue.value ? { ...shot, [issue.field.api_name]: replacement } : shot));
}

function replacementChoices(field: EffectiveField, projectId: string | null) {
  if (field.type === 'status' || field.type === 'list') {
    return choiceOptions(field).map((value) => ({ id: value.code, label: value.label }));
  }
  if (field.type === 'person') return people.map((person) => ({ id: person.id, label: person.name }));
  if (field.type === 'link') {
    const options: { id: string; label: string }[] = [];
    for (const table of field.linkTo ?? []) {
      for (const record of linkableRecords(table, projectId)) options.push({ id: record.id, label: recordName(table, record) });
    }
    return options;
  }
  return [];
}

/** Asks for a valid value to use in place of one retired required value, for every pasted record that holds it. */
export function LegacyPasteDialog({
  issue,
  projectId,
  onPick,
  onClose,
}: {
  issue: LegacyPasteIssue;
  projectId: string | null;
  onPick: (value: string) => void;
  onClose: () => void;
}) {
  const [choice, setChoice] = useState('');
  const choices = replacementChoices(issue.field, projectId);
  const verb = issue.count === 1 ? 'has' : 'have';
  const blocked = !choice ? `Pick a valid ${issue.field.label} to use in its place.` : choices.length === 0 ? `There is no valid ${issue.field.label} to pick.` : null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-canvas/60 pt-24" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-label="Legacy value"
        className="flex w-[32rem] flex-col gap-3 rounded-lg border border-line-strong bg-surface-raised p-4"
        style={{ boxShadow: 'var(--sgp-shadow-overlay)' }}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <p className="text-sm text-fg">
          {issue.count} of the records you are copying {verb} a legacy value in{' '}
          <em className="font-semibold">{issue.field.label}</em>: "{issue.label}" that is no longer valid. Please pick a valid value to be used in its place.
        </p>
        {choices.length > 0 ? (
          <select
            className="min-w-0 rounded-md border border-line-strong bg-surface-sunken px-2 text-sm text-fg outline-none focus:border-accent"
            style={rowHeight}
            value={choice}
            aria-label={issue.field.label}
            title={`Pick a valid ${issue.field.label}`}
            autoFocus
            onChange={(event) => setChoice(event.target.value)}
          >
            <option value=""></option>
            {choices.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </select>
        ) : (
          <input
            className="min-w-0 rounded-md border border-line-strong bg-surface-sunken px-2 text-sm text-fg outline-none focus:border-accent"
            style={rowHeight}
            value={choice}
            aria-label={issue.field.label}
            title={`Enter a valid ${issue.field.label}`}
            autoFocus
            onChange={(event) => setChoice(event.target.value)}
          />
        )}
        <div className="flex justify-end gap-2">
          <button className="rounded-md border border-line-strong px-3 text-sm hover:bg-row-hover" style={rowHeight} title="Cancel. No records are created." onClick={onClose}>
            Cancel
          </button>
          <button
            className="rounded-md bg-accent px-3 text-sm font-medium text-fg-inverse hover:bg-accent-hover disabled:cursor-default disabled:opacity-50"
            style={rowHeight}
            disabled={!!blocked}
            title={blocked ?? `Use this ${issue.field.label} on the copied records`}
            onClick={() => choice && onPick(choice)}
          >
            Use this value
          </button>
        </div>
      </div>
    </div>
  );
}

/** Right-click on a shot row acts on the whole selection; right-click on empty space can paste. */
export function onShotSurfaceContextMenu(
  event: ReactMouseEvent,
  allRecords: AnyRecord[],
  isSelected: (id: string) => boolean,
  actions: { onRecords: (event: ReactMouseEvent, shots: AnyRecord[]) => void; onBlank: (event: ReactMouseEvent) => void },
) {
  const target = event.target as HTMLElement;
  if (target.closest('[role=columnheader], [role=separator]')) return;
  event.preventDefault();
  event.stopPropagation();
  const row = target.closest<HTMLElement>('[data-shot-id]');
  if (!row) {
    if (target.closest('[data-block]')) return;
    actions.onBlank(event);
    return;
  }
  const shot = allRecords.find((s) => s.id === row.dataset.shotId);
  if (!shot) return;
  const selected = allRecords.filter((s) => isSelected(s.id));
  actions.onRecords(event, selected.some((s) => s.id === shot.id) ? selected : [shot]);
}

const rowHeight = { height: 'var(--sgp-row-compact)' };

function useDismiss(onClose: () => void) {
  useEffect(() => {
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent && event.key !== 'Escape') return;
      if (event instanceof MouseEvent && (event.target as HTMLElement).closest?.('[role=menu]')) return;
      onClose();
    };
    window.addEventListener('mousedown', close);
    window.addEventListener('keydown', close);
    return () => {
      window.removeEventListener('mousedown', close);
      window.removeEventListener('keydown', close);
    };
  }, [onClose]);
}

export function RecordActionMenu({
  x,
  y,
  mode,
  count,
  onCopy,
  onExport,
  onDelete,
  onPaste,
  onPeople,
  peopleDisabledReason,
  onArchive,
  onRestoreArchive,
  deleteDisabledReason,
  pasteDisabledReason,
  archiveDisabledReason,
  restoreArchiveDisabledReason,
  onClose,
}: {
  x: number;
  y: number;
  mode: 'records' | 'paste';
  count: number;
  onCopy?: () => void;
  onExport?: () => void;
  onDelete?: () => void;
  onPaste?: () => void;
  /** Opens the people on a project. */
  onPeople?: () => void;
  peopleDisabledReason?: string;
  onArchive?: () => void;
  onRestoreArchive?: () => void;
  /** When set, Delete stays visible and disabled, and the tooltip says why. */
  deleteDisabledReason?: string;
  /** The same, for Paste. */
  pasteDisabledReason?: string;
  archiveDisabledReason?: string;
  restoreArchiveDisabledReason?: string;
  onClose: () => void;
}) {
  useDismiss(onClose);
  const item = 'flex w-full items-center gap-2 rounded-sm px-2 text-left text-sm hover:bg-row-hover';
  const deleteLabel = `Delete ${count === 1 ? 'record' : `${count} records`}`;
  return (
    <div
      role="menu"
      aria-label={mode === 'paste' ? 'Paste records' : 'Record actions'}
      className="fixed z-50 flex w-52 flex-col rounded-md border border-line-strong bg-surface-raised p-1 text-fg"
      style={{ left: x, top: y, boxShadow: 'var(--sgp-shadow-overlay)' }}
    >
      {mode === 'records' ? (
        <>
          <button role="menuitem" className={item} style={rowHeight} title="Copy the selected records" onClick={onCopy}>
            <Icon name="copy" className="text-fg-subtle" /> Copy
          </button>
          <button role="menuitem" className={item} style={rowHeight} title="Export the selected records as a CSV" onClick={onExport}>
            <Icon name="download" className="text-fg-subtle" /> Export as .csv
          </button>
          {(onPeople || peopleDisabledReason) && (
            <button
              role="menuitem"
              className={`${item} disabled:cursor-default disabled:opacity-50`}
              style={rowHeight}
              title={peopleDisabledReason ?? "See and change who is on this project, and each person's permission"}
              disabled={!!peopleDisabledReason}
              onClick={onPeople}
            >
              <Icon name="users" className="text-fg-subtle" /> People and permissions
            </button>
          )}
          {onArchive && (
            <button
              role="menuitem"
              className={`${item} disabled:cursor-default disabled:opacity-50`}
              style={rowHeight}
              title={archiveDisabledReason ?? `Archive ${count === 1 ? 'project' : `${count} projects`}. Archived projects stay on Admin > Projects, leave the live Projects list, and appear in the Archived folder.`}
              disabled={!!archiveDisabledReason}
              onClick={archiveDisabledReason ? undefined : onArchive}
            >
              <Icon name="archive" className="text-fg-subtle" /> Archive
            </button>
          )}
          {onRestoreArchive && (
            <button
              role="menuitem"
              className={`${item} disabled:cursor-default disabled:opacity-50`}
              style={rowHeight}
              title={restoreArchiveDisabledReason ?? `Unarchive ${count === 1 ? 'project' : `${count} projects`}. The project returns to the live Projects list.`}
              disabled={!!restoreArchiveDisabledReason}
              onClick={restoreArchiveDisabledReason ? undefined : onRestoreArchive}
            >
              <Icon name="archive-restore" className="text-fg-subtle" /> Unarchive
            </button>
          )}
          <button
            role="menuitem"
            className={`${item} text-danger disabled:cursor-default disabled:opacity-50`}
            style={rowHeight}
            title={deleteDisabledReason ?? deleteLabel}
            disabled={!!deleteDisabledReason}
            onClick={deleteDisabledReason ? undefined : onDelete}
          >
            <Icon name="trash" /> {deleteLabel}
          </button>
        </>
      ) : (
        <button
          role="menuitem"
          className={`${item} disabled:cursor-default disabled:opacity-50`}
          style={rowHeight}
          title={pasteDisabledReason ?? `Paste ${count === 1 ? 'record' : `${count} records`}`}
          disabled={!!pasteDisabledReason}
          onClick={pasteDisabledReason ? undefined : onPaste}
        >
          <Icon name="clipboard-paste" className="text-fg-subtle" /> Paste {count === 1 ? 'record' : `${count} records`}
        </button>
      )}
    </div>
  );
}

export function DeleteRecordsDialog({
  count,
  noun,
  onConfirm,
  onClose,
}: {
  count: number;
  noun: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-canvas/60 pt-24" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-label="Delete records"
        className="flex w-[28rem] flex-col gap-3 rounded-lg border border-line-strong bg-surface-raised p-4"
        style={{ boxShadow: 'var(--sgp-shadow-overlay)' }}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <h2 className="text-lg font-semibold">Delete {count === 1 ? `this ${noun}` : `${count} ${noun}s`}?</h2>
        <p className="text-sm text-fg-muted">
          {count === 1 ? 'This record goes' : 'These records go'} to Recycle bin. Linked records, such as tasks, notes, and versions, stay. You can restore from Recycle bin, or empty Recycle bin to remove them for good.
        </p>
        <div className="flex justify-end gap-2">
          <button className="rounded-md border border-line-strong px-3 text-sm hover:bg-row-hover" style={rowHeight} title="Cancel. The records stay." onClick={onClose}>
            Cancel
          </button>
          <button className="rounded-md bg-danger px-3 text-sm font-medium text-fg-inverse" style={rowHeight} title="Delete. The records go to Recycle bin." onClick={onConfirm}>
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}

/** Asked before a link edit that ends connections: each one's record goes to Recycle bin. */
export function UnlinkConnectionsDialog({
  names,
  tables,
  onConfirm,
  onClose,
}: {
  /** The connection records that would go, for example "010_0010 / Pip". */
  names: string[];
  tables: string[];
  onConfirm: () => void;
  onClose: () => void;
}) {
  const one = names.length === 1;
  const shown = names.slice(0, 5);
  useEscape(onClose);
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-canvas/60 pt-24" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-label={one ? `Unlink ${names[0]}` : `Unlink ${names.length} connections`}
        className="flex w-[28rem] flex-col gap-3 rounded-lg border border-line-strong bg-surface-raised p-4"
        style={{ boxShadow: 'var(--sgp-shadow-overlay)' }}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <h2 className="text-lg font-semibold">{one ? `Unlink ${names[0]}?` : `Unlink ${names.length} connections?`}</h2>
        <p className="text-sm text-fg-muted">
          {one ? 'Unlinking sends this connection record' : `Unlinking sends these ${names.length} connection records`} in {tables.join(' and ')} to Recycle bin, with any data in{' '}
          {one ? 'its' : 'their'} custom fields. Link {one ? 'the pair' : 'a pair'} again, or restore from Recycle bin, to bring the record and its data back.
        </p>
        {!one && (
          <ul className="flex flex-col gap-0.5 text-sm">
            {shown.map((name) => (
              <li key={name} className="truncate">
                {name}
              </li>
            ))}
            {names.length > shown.length && <li className="text-fg-muted">and {names.length - shown.length} more</li>}
          </ul>
        )}
        <div className="flex justify-end gap-2">
          <button className="rounded-md border border-line-strong px-3 text-sm hover:bg-row-hover" style={rowHeight} title="Cancel. The link and its connection record stay." onClick={onClose}>
            Cancel
          </button>
          <button
            className="rounded-md bg-danger px-3 text-sm font-medium text-fg-inverse"
            style={rowHeight}
            title={`Unlink. ${one ? 'The connection record goes' : 'The connection records go'} to Recycle bin.`}
            onClick={onConfirm}
          >
            Unlink
          </button>
        </div>
      </div>
    </div>
  );
}

/** The stark warning before deleting a field that a connection table cannot work without. */
export function DeleteConnectionFieldDialog({
  label,
  tables,
  count,
  side,
  onConfirm,
  onClose,
}: {
  label: string;
  /** The connection tables that would stop working. */
  tables: string[];
  /** Records in all of them. */
  count: number;
  /** The field is one of the connection's own two links, rather than the field the table was made from. */
  side: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const one = tables.length === 1;
  const table = one ? tables[0]! : `${tables.slice(0, -1).join(', ')} and ${tables.at(-1)}`;
  const records = count === 1 ? '1 record' : `${count.toLocaleString('en-US')} records`;
  useEscape(onClose);
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-canvas/60 pt-16" onMouseDown={onClose}>
      <div
        role="alertdialog"
        aria-label={`Delete the ${label} field`}
        className="flex w-[36rem] flex-col gap-4 rounded-lg border border-danger bg-surface-raised p-5 break-words"
        style={{ boxShadow: 'var(--sgp-shadow-overlay)' }}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <h2 className="text-xl font-semibold text-danger">Delete the {label} field? This breaks {table}.</h2>
        <p className="text-md text-fg">
          {side
            ? `${label} is one of the two links that make every ${table} record. Without it, no record can say what it connects.`
            : `${table} ${one ? 'is' : 'are'} made from the links in ${label}. Without this field, there is nothing left to connect.`}
        </p>
        <p className="text-md font-semibold text-fg">
          {count === 0 ? `${table} will stop working.` : `${table} will stop working, and ${one ? 'its' : 'their'} ${records} will be gone, with all data in the custom fields.`}
        </p>
        <p className="text-sm text-fg-muted">
          {side ? 'The links themselves stay on the records they join. ' : `Every link in ${label} goes too. `}
          The records do not go to Recycle bin. Only Undo, right after deleting, brings them back.
        </p>
        <div className="flex justify-end gap-2">
          <button className="rounded-md border border-line-strong px-3 text-sm hover:bg-row-hover" style={rowHeight} title={`Keep ${label}. ${table} ${one ? 'stays as it is' : 'stay as they are'}.`} autoFocus onClick={onClose}>
            Keep field
          </button>
          <button
            className="rounded-md bg-danger px-3 text-sm font-medium text-fg-inverse"
            style={rowHeight}
            title={`Delete ${label}. ${table} ${one ? 'stops' : 'stop'} working.`}
            onClick={onConfirm}
          >
            {one ? `Delete field and break ${table}` : `Delete field and break ${tables.length} connection tables`}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Escape closes this dialog only, not one it opened over. */
function useEscape(onClose: () => void) {
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      close.current();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);
}

export function DeleteProjectsDialog({
  names,
  onConfirm,
  onClose,
}: {
  names: string[];
  onConfirm: () => void;
  onClose: () => void;
}) {
  const one = names.length === 1;
  const named = one ? names[0]! : `${names.length} projects`;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-canvas/60 pt-16" onMouseDown={onClose}>
      <div
        role="alertdialog"
        aria-label={one ? `Delete project ${named}` : `Delete ${named}`}
        className="flex w-[36rem] flex-col gap-4 rounded-lg border border-danger bg-surface-raised p-5"
        style={{ boxShadow: 'var(--sgp-shadow-overlay)' }}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <h2 className="text-xl font-semibold text-danger">{one ? `Delete project ${named}?` : `Delete ${named}?`}</h2>
        <p className="text-md text-fg">
          {one
            ? `Deleting project ${named} will also delete all of its records.`
            : 'Deleting these projects will also delete all of their records.'}
        </p>
        <p className="text-md font-semibold text-fg">
          {one
            ? `Are you sure you want to delete project ${named} and all of its records?`
            : 'Are you sure you want to delete these projects and all of their records?'}
        </p>
        <p className="text-sm text-fg-muted">The project and its records go to Recycle bin. You can restore them from there, or empty Recycle bin to remove them for good.</p>
        <div className="flex justify-end gap-2">
          <button
            className="rounded-md border border-line-strong px-3 text-sm hover:bg-row-hover"
            style={rowHeight}
            title={one ? `Cancel. ${named} and its records stay.` : 'Cancel. These projects and their records stay.'}
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            className="rounded-md bg-danger px-3 text-sm font-medium text-fg-inverse"
            style={rowHeight}
            title={one ? `Delete ${named} and all of its records. They go to Recycle bin.` : 'Delete these projects and all of their records. They go to Recycle bin.'}
            onClick={onConfirm}
          >
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}

export function PasteRecordsDialog({
  preview,
  noun,
  uniqueLabels,
  onConfirm,
  onClose,
}: {
  preview: PastePreview[];
  noun: string;
  /** Labels of fields set unique, in field order. */
  uniqueLabels: string[];
  onConfirm: () => void;
  onClose: () => void;
}) {
  const count = preview.length;
  const names = preview.map((p) => Object.values(p.renamed).join(', ')).filter(Boolean);
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-canvas/60 pt-24" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-label="Paste records"
        className="flex w-[32rem] flex-col gap-3 rounded-lg border border-line-strong bg-surface-raised p-4"
        style={{ boxShadow: 'var(--sgp-shadow-overlay)' }}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <h2 className="text-lg font-semibold">
          Create {count} new {count === 1 ? noun : `${noun}s`}?
        </h2>
        <p className="text-sm text-fg-muted">
          {count === 1 ? 'The new record keeps' : 'The new records keep'} the same values. Record IDs will be unique, and so will the other
          reserved fields: Date created, Created by, Date updated, and Updated by.
          {uniqueLabels.length > 0 && ` ${uniqueLabels.join(' and ')} must be unique within each project, so ${count === 1 ? 'the name will be' : 'the names will be'}:`}
        </p>
        {names.length > 0 && (
          <ul className="flex max-h-32 flex-col gap-0.5 overflow-auto rounded-md bg-surface-sunken px-3 py-2 font-mono text-xs">
            {names.slice(0, 8).map((name) => (
              <li key={name}>{name}</li>
            ))}
            {names.length > 8 && <li className="text-fg-subtle">and {names.length - 8} more</li>}
          </ul>
        )}
        <div className="flex justify-end gap-2">
          <button className="rounded-md border border-line-strong px-3 text-sm hover:bg-row-hover" style={rowHeight} onClick={onClose}>
            Cancel
          </button>
          <button className="rounded-md bg-accent px-3 text-sm font-medium text-fg-inverse hover:bg-accent-hover" style={rowHeight} onClick={onConfirm}>
            Create
          </button>
        </div>
      </div>
    </div>
  );
}
