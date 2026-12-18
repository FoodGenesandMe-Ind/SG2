import type { StatusDisplay } from '@sgp/mock-data';
import { useEffect, useState, type MouseEvent as ReactMouseEvent } from 'react';
import { Icon } from './Icon';
import { cellText, uniqueCopy, type TablePageModel } from './tablePage';
import type { AnyRecord } from './records';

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

export function shotClip(page: TablePageModel, shots: AnyRecord[], statusDisplay: StatusDisplay): ShotClip {
  const columns = page.columns.filter((c) => c.type !== 'media');
  return {
    fileStem: page.kind.label.toLowerCase().replace(/\s+/g, '-'),
    columns: columns.map((c) => ({ api_name: c.api_name, label: c.label })),
    rows: shots.map((shot) => ({ id: shot.id, cells: columns.map((c) => cellText(c, shot, statusDisplay)) })),
    records: shots,
  };
}

export function copyShots(page: TablePageModel, shots: AnyRecord[], statusDisplay: StatusDisplay) {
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
export function planPaste(records: AnyRecord[], existing: AnyRecord[], page: TablePageModel, viewerId: string): { shots: AnyRecord[]; preview: PastePreview[] } {
  const taken: Record<string, Set<string>> = {};
  for (const field of page.fields) {
    if (!field.unique) continue;
    taken[field.api_name] = new Set(existing.map((s) => String(s[field.api_name] ?? '')));
  }
  const now = new Date().toISOString();
  const preview: PastePreview[] = [];
  const shots = records.map((source, i) => {
    const renamed: Record<string, string> = {};
    const shot: AnyRecord = {
      ...source,
      id: `sh-paste-${now.slice(11, 19).replace(/:/g, '')}-${i}`,
      created_at: now,
      created_by: viewerId,
      updated_at: now,
      updated_by: viewerId,
    };
    for (const code of Object.keys(taken)) {
      const next = uniqueCopy(String(source[code] ?? ''), taken[code]);
      renamed[code] = next;
      (shot as unknown as Record<string, unknown>)[code] = next;
    }
    preview.push({ source, renamed });
    return shot;
  });
  return { shots, preview };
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
  onArchive,
  onRestoreArchive,
  deleteDisabledReason,
  archiveDisabledReason,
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
  onArchive?: () => void;
  onRestoreArchive?: () => void;
  /** When set, Delete stays visible and disabled, and the tooltip says why. */
  deleteDisabledReason?: string;
  archiveDisabledReason?: string;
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
          {onArchive && (
            <button
              role="menuitem"
              className={`${item} disabled:cursor-default disabled:opacity-50`}
              style={rowHeight}
              title={archiveDisabledReason ?? `Archive ${count === 1 ? 'project' : `${count} projects`}. Archived projects leave the live Projects list and appear in the Archived folder.`}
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
              title={`Unarchive ${count === 1 ? 'project' : `${count} projects`}. The project returns to the live Projects list.`}
              onClick={onRestoreArchive}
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
        <button role="menuitem" className={item} style={rowHeight} title={`Paste ${count === 1 ? 'record' : `${count} records`}`} onClick={onPaste}>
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
