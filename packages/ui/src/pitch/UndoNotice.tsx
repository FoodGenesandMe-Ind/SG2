/** The last record action, centered in the top bar until the next action, a refresh, or dismiss. */
export function UndoNotice({
  label,
  onUndo,
  onDismiss,
}: {
  label: string;
  onUndo: () => void;
  onDismiss: () => void;
}) {
  return (
    <div className="absolute left-1/2 top-1/2 z-20 flex -translate-x-1/2 -translate-y-1/2 items-center gap-2">
      <button
        type="button"
        className="rounded-md border border-line-strong bg-surface-raised px-2 text-sm text-fg hover:bg-row-hover"
        style={{ height: 'var(--sgp-row-compact)' }}
        title={`Undo ${label.replace(/^undo: /, '')}.`}
        onClick={onUndo}
      >
        {label}
      </button>
      <button
        type="button"
        className="text-sm text-chrome-fg underline"
        title="Dismiss this undo. The change stays."
        onClick={onDismiss}
      >
        dismiss
      </button>
    </div>
  );
}

export function undoLabel(verb: 'edit' | 'create' | 'paste' | 'delete' | 'lock' | 'unlock', count: number, singular: string, plural: string) {
  if (count === 1) return `undo: ${verb} on ${singular}`;
  const many = verb === 'edit' ? 'edits' : verb === 'create' ? 'creates' : verb === 'paste' ? 'pastes' : verb === 'delete' ? 'deletes' : verb === 'lock' ? 'locks' : 'unlocks';
  return `undo: ${many} on ${count} ${plural}`;
}
