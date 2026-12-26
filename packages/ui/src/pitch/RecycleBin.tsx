import { useState } from 'react';
import { relinkPlan } from './connections';
import { restoreLockReason, writeLockReason } from './recordLocks';
import { Icon } from './Icon';
import { emptyRecycleBin, restoreRecycled, restoreRecycleBin, snapshotRecycleBin, useRecycled, type RecycleSnapshot } from './recycleStore';
import { applyLinkWrites } from './reverseLinks';

const height = { height: 'var(--sgp-row-compact)' };

export function RecycleBinPage({ onAction }: { onAction?: (label: string, undo: () => void) => void }) {
  const items = useRecycled();
  const [confirmEmpty, setConfirmEmpty] = useState(false);

  const act = (label: string, run: () => void) => {
    const before: RecycleSnapshot = snapshotRecycleBin();
    run();
    onAction?.(label, () => restoreRecycleBin(before));
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-surface-raised text-fg" role="region" aria-label="Recycle bin">
      <div className="flex shrink-0 items-center gap-2 border-b border-line px-3 py-2">
        <h1 className="min-w-0 flex-1 text-md font-semibold">Recycle bin</h1>
        <button
          type="button"
          className="rounded-md border border-line-strong px-3 text-sm hover:bg-row-hover disabled:cursor-default disabled:opacity-50"
          style={height}
          title={items.length ? 'Empty Recycle bin. Deleted records leave for good.' : 'Recycle bin is empty. There is nothing to empty.'}
          disabled={!items.length}
          onClick={() => setConfirmEmpty(true)}
        >
          Empty Recycle bin
        </button>
      </div>
      {items.length === 0 ? (
        <p className="px-3 py-4 text-sm text-fg-muted">Recycle bin is empty. Deleted records appear here so you can restore them.</p>
      ) : (
        <div className="min-h-0 flex-1 overflow-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line text-left text-fg-muted">
                <th className="px-3 py-2 font-medium">Name</th>
                <th className="px-3 py-2 font-medium">Table</th>
                <th className="px-3 py-2 font-medium">Deleted</th>
                <th className="px-3 py-2 font-medium"> </th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => {
                const relink = relinkPlan(item);
                const blocked = relink ? ('reason' in relink ? relink.reason : writeLockReason(relink.writes)) : restoreLockReason(item);
                return (
                <tr key={`${item.table}:${item.id}`} className="border-b border-line">
                  <td className="px-3 py-2">{item.name}</td>
                  <td className="px-3 py-2 text-fg-muted">{item.tableLabel}</td>
                  <td className="px-3 py-2 text-fg-muted">{item.deletedAt.slice(0, 10)}</td>
                  <td className="px-3 py-2 text-right">
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 rounded-md px-2 text-sm hover:bg-row-hover disabled:cursor-default disabled:opacity-50"
                      style={height}
                      disabled={!!blocked}
                      title={
                        blocked ??
                        (relink
                          ? `Restore ${item.name} to ${item.tableLabel}. This links the pair again.`
                          : item.table === 'Project'
                          ? `Restore ${item.name} and the records deleted with it.`
                          : item.deletedWithProject
                            ? `Restore the project and the records deleted with it.`
                            : `Restore ${item.name} to ${item.tableLabel}.`)
                      }
                      onClick={() =>
                        // A connection comes back by linking its pair, and that edit offers its own undo.
                        relink && 'writes' in relink ? applyLinkWrites(relink.writes) : act(`undo: restore on ${item.name}`, () => restoreRecycled(item.table, item.id))
                      }
                    >
                      <Icon name="rotate-ccw" />
                      Restore
                    </button>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {confirmEmpty && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-canvas/60 pt-24" onMouseDown={() => setConfirmEmpty(false)}>
          <div
            role="dialog"
            aria-label="Empty Recycle bin"
            className="flex w-[28rem] flex-col gap-3 rounded-lg border border-line-strong bg-surface-raised p-4"
            style={{ boxShadow: 'var(--sgp-shadow-overlay)' }}
            onMouseDown={(event) => event.stopPropagation()}
          >
            <h2 className="text-lg font-semibold">Empty Recycle bin?</h2>
            <p className="text-sm text-fg-muted">
              This removes {items.length === 1 ? 'the deleted record' : `all ${items.length} deleted records`} for good. Restore is no longer available.
            </p>
            <div className="flex justify-end gap-2">
              <button className="rounded-md border border-line-strong px-3 text-sm hover:bg-row-hover" style={height} onClick={() => setConfirmEmpty(false)}>
                Cancel
              </button>
              <button
                className="rounded-md bg-danger px-3 text-sm font-medium text-fg-inverse"
                style={height}
                onClick={() => {
                  act('undo: empty recycle bin', emptyRecycleBin);
                  setConfirmEmpty(false);
                }}
              >
                Empty Recycle bin
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
