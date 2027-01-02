import { people } from '@sgp/mock-data';
import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icon';
import { blankName, nameTaken } from './nameRules';
import { ThemedPortal } from './Popover';

export interface FolderOption {
  id: string;
  label: string;
}

type SaveAs = { kind: 'shared' } | { kind: 'personal' };

const height = { height: 'var(--sgp-row-compact)' };

function SavePageDialog({
  mode,
  defaultName,
  folders,
  defaultFolderId,
  takenNames,
  space,
  onSave,
  onClose,
}: {
  mode: SaveAs;
  defaultName: string;
  folders: FolderOption[];
  defaultFolderId: string;
  takenNames: string[];
  space: 'project' | 'company';
  onSave: (name: string, folderId: string) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(defaultName);
  const [folderId, setFolderId] = useState(defaultFolderId);
  const personal = mode.kind === 'personal';
  const nameProblem = blankName(name)
    ? 'Enter a page name.'
    : nameTaken(name, takenNames)
      ? space === 'project'
        ? 'Page name already taken in this project.'
        : 'Page name already taken in Company pages.'
      : null;
  const submit = () => !nameProblem && onSave(name.trim(), folderId);
  const field = 'flex items-center gap-3 text-sm';
  const input =
    'min-w-0 flex-1 rounded-md border border-line-strong bg-surface-sunken px-2 text-sm text-fg outline-none focus:border-accent';
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-canvas/60 pt-24" onMouseDown={onClose}>
      <form
        role="dialog"
        aria-label={personal ? 'Save into My Pages' : 'Save as new page'}
        className="flex w-[28rem] flex-col gap-3 rounded-lg border border-line-strong bg-surface-raised p-4"
        style={{ boxShadow: 'var(--sgp-shadow-overlay)' }}
        onMouseDown={(event) => event.stopPropagation()}
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <div className="flex items-center">
          <h2 className="text-lg font-semibold">{personal ? 'Save into My Pages' : 'Save as new page'}</h2>
          <button type="button" className="ml-auto text-fg-subtle hover:text-fg" aria-label="Close" onClick={onClose}>
            <Icon name="x" />
          </button>
        </div>
        <p className="text-sm text-fg-muted">
          {personal
            ? 'A personal copy with your changes. Only you can see it; the original page stays as it was.'
            : 'A new shared page with your changes. The original page stays as it was.'}
        </p>
        <label className="flex flex-col gap-1 text-sm">
          <span className="flex flex-wrap items-baseline gap-x-2 text-fg-subtle">
            <span>Name</span>
            {nameProblem ? <span className="text-xs text-danger">{nameProblem}</span> : null}
          </span>
          <input autoFocus aria-label="Page name" aria-invalid={!!nameProblem} value={name} onChange={(e) => setName(e.target.value)} className={input} style={height} title={nameProblem ?? 'Page name'} />
        </label>
        <label className={field}>
          <span className="w-16 text-fg-subtle">Folder</span>
          {personal ? (
            <span className="flex items-center gap-1.5 text-fg">
              <Icon name="user" className="text-fg-subtle" /> My Pages
            </span>
          ) : (
            <select aria-label="Folder" value={folderId} onChange={(e) => setFolderId(e.target.value)} className={input} style={height}>
              {folders.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
          )}
        </label>
        <div className="mt-1 flex justify-end gap-2">
          <button type="button" className="rounded-md border border-line-strong px-3 text-sm hover:bg-row-hover" style={height} onClick={onClose}>
            Cancel
          </button>
          <button
            type="submit"
            disabled={!!nameProblem}
            title={nameProblem ?? 'Save this page'}
            className="rounded-md bg-accent px-3 text-sm font-medium text-fg-inverse hover:bg-accent-hover disabled:opacity-50"
            style={height}
          >
            Save
          </button>
        </div>
      </form>
    </div>
  );
}

/**
 * The Page menu at the top right of a page. A page is a left-nav destination; its views (table, cards, and so on) are
 * switched beside it. It turns dirty as soon as the user changes the layout
 * (columns, widths, view, sizes, display options). The save actions follow the viewer's permissions. Configure has its
 * own button to the left: its Database changes save at once, and its Display changes make the page dirty.
 */
export function PageMenu({
  pageName,
  shared,
  viewerId,
  changes,
  levelLabel,
  folders,
  defaultFolderId,
  onRevert,
  onSave,
  onSaveAs,
  onSaveToMyPages,
  onConfigure,
  takenPageNames = [],
  personalPageNames = [],
  pageSpace = 'company',
  noun = 'Page',
  canSave,
  canShare,
  permissionName,
  configureBlocked,
  saveBlocked,
  onShare,
  shareBlocked,
  onLinks,
  linksBlocked,
  onDelete,
  deleteBlocked,
}: {
  pageName: string;
  shared: boolean;
  viewerId: string;
  /** Whether the viewer may save over this page or tab: their own, or a shared one their permission lets them configure. */
  canSave: boolean;
  /** Whether the viewer may add a shared page here. */
  canShare: boolean;
  /** The permission these options follow, named at the foot of the menu. */
  permissionName: string;
  changes: string[];
  levelLabel: string;
  folders: FolderOption[];
  defaultFolderId: string;
  onRevert: () => void;
  onSave: () => void;
  onSaveAs: (name: string, folderId: string) => void;
  onSaveToMyPages: (name: string) => void;
  /** Opens Configure: the query and fields, and every display option of this page's views. */
  onConfigure?: () => void;
  /** Detail-page tabs use the same menu, labeled Tab. */
  noun?: 'Page' | 'Tab';
  /** Other shared page names in this project, or in Company pages. */
  takenPageNames?: string[];
  /** Other page names in Company pages, including My Pages. */
  personalPageNames?: string[];
  pageSpace?: 'project' | 'company';
  /** Why Configure is greyed out. */
  configureBlocked?: string;
  /** Why Save is greyed out, besides having nothing to save. */
  saveBlocked?: string;
  /** Opens the list of people this page is shared with by name. */
  onShare?: () => void;
  shareBlocked?: string;
  /** Opens the view-only links of this page's project, or of Company pages. */
  onLinks?: () => void;
  linksBlocked?: string;
  /** Asks before deleting this page or tab. The records it shows are never deleted. */
  onDelete?: () => void;
  deleteBlocked?: string;
}) {
  const [open, setOpen] = useState(false);
  const [dialog, setDialog] = useState<SaveAs | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const dirty = changes.length > 0;
  const viewer = people.find((p) => p.id === viewerId);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent && event.key !== 'Escape') return;
      if (event instanceof MouseEvent && ref.current?.contains(event.target as Node)) return;
      setOpen(false);
    };
    window.addEventListener('mousedown', close);
    window.addEventListener('keydown', close);
    return () => {
      window.removeEventListener('mousedown', close);
      window.removeEventListener('keydown', close);
    };
  }, [open]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 2500);
    return () => clearTimeout(timer);
  }, [notice]);

  const act = (run: () => void, message: string) => {
    run();
    setOpen(false);
    setNotice(message);
  };

  const item =
    'flex w-full items-start gap-2 rounded-sm px-2 py-1.5 text-left text-sm hover:bg-row-hover disabled:opacity-40 disabled:hover:bg-transparent';

  return (
    <div ref={ref} className="relative flex items-center gap-2">
      {notice && (
        <span role="status" className="flex items-center gap-1 text-xs text-success">
          <Icon name="check" size={12} /> {notice}
        </span>
      )}
      {(onConfigure || configureBlocked) && (
        <button
          type="button"
          disabled={!!configureBlocked}
          title={configureBlocked ?? `Configure this ${noun.toLowerCase()}. Database changes save at once. Display changes wait for ${noun} > Save.`}
          onClick={() => {
            setOpen(false);
            onConfigure?.();
          }}
          className="flex items-center gap-1.5 rounded-md border border-line-strong px-2 text-sm text-fg-muted enabled:hover:bg-row-hover enabled:hover:text-fg disabled:opacity-40"
          style={height}
        >
          <Icon name="settings" size={14} />
          Configure
        </button>
      )}
      <button
        aria-label={dirty ? `${noun} has unsaved changes` : `${noun} saved`}
        aria-haspopup="menu"
        aria-expanded={open}
        title={
          dirty
            ? `${noun} has unsaved changes. Click to save or revert this ${noun.toLowerCase()} and its views.`
            : `${noun} is saved. Click to save a copy.`
        }
        onClick={() => setOpen(!open)}
        className={`relative flex items-center gap-1.5 rounded-md border px-2 text-sm ${
          dirty ? 'border-warning text-fg' : 'border-line-strong text-fg-muted hover:text-fg'
        } ${open ? 'bg-row-hover' : 'hover:bg-row-hover'}`}
        style={height}
      >
        <Icon name={dirty ? 'file-pen-line' : 'file-check'} size={14} className={dirty ? 'text-warning' : ''} />
        {noun}
        <span className={`size-1.5 shrink-0 rounded-full ${dirty ? 'bg-warning' : 'invisible'}`} aria-hidden />
      </button>

      {open && (
        <div
          role="menu"
          aria-label={`${noun} options`}
          className="absolute top-full right-0 z-40 mt-1 flex w-72 flex-col rounded-md border border-line-strong bg-surface-raised p-1 text-fg"
          style={{ boxShadow: 'var(--sgp-shadow-overlay)' }}
        >
          <div className="px-2 pt-1.5 pb-2">
            <div className="flex items-center gap-1.5 text-sm font-semibold">
              <Icon name={shared ? 'file' : 'user'} size={13} className="text-fg-subtle" />
              {pageName}
              <span className="text-xs font-normal text-fg-subtle">{shared ? `Shared ${noun.toLowerCase()}` : `Personal ${noun.toLowerCase()}`}</span>
            </div>
            {dirty ? (
              <ul className="mt-1 flex flex-col gap-0.5 text-xs text-fg-muted" aria-label="Unsaved changes">
                <li className="text-warning">Unsaved changes</li>
                {changes.map((c) => (
                  <li key={c} className="truncate">
                    {c}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-xs text-fg-subtle">No unsaved changes</p>
            )}
          </div>
          <div className="border-t border-line pt-1" />
          <button
            role="menuitem"
            className={item}
            disabled={!dirty}
            title={dirty ? `Go back to the saved ${noun.toLowerCase()}` : 'There are no changes to revert.'}
            onClick={() => {
              onRevert();
              setOpen(false);
            }}
          >
            <Icon name="undo-2" className="mt-0.5 shrink-0 text-fg-subtle" />
            <span className="flex flex-col">
              Revert
              <span className="text-xs text-fg-subtle">Go back to how you saved the {noun}</span>
            </span>
          </button>
          {canSave && (
            <button role="menuitem" className={item} disabled={!dirty || !!saveBlocked} title={saveBlocked ?? (dirty ? `Save this ${noun.toLowerCase()}` : 'There are no changes to save.')} onClick={() => act(onSave, 'Saved')}>
              <Icon name="save" className="mt-0.5 shrink-0 text-fg-subtle" />
              <span className="flex flex-col">
                Save
                <span className="text-xs text-fg-subtle">{shared ? `Update this ${noun.toLowerCase()} for everyone who uses it` : `Update your ${noun.toLowerCase()}`}</span>
              </span>
            </button>
          )}
          {canShare && (
            <button
              role="menuitem"
              className={item}
              onClick={() => {
                setOpen(false);
                setDialog({ kind: 'shared' });
              }}
            >
              <Icon name="file-plus" className="mt-0.5 shrink-0 text-fg-subtle" />
              <span className="flex flex-col">
                Save as new page
                <span className="text-xs text-fg-subtle">A new shared page in {levelLabel}</span>
              </span>
            </button>
          )}
          <button
            role="menuitem"
            className={item}
            onClick={() => {
              setOpen(false);
              setDialog({ kind: 'personal' });
            }}
          >
            <Icon name="user" className="mt-0.5 shrink-0 text-fg-subtle" />
            <span className="flex flex-col">
              Save into My Pages
              <span className="text-xs text-fg-subtle">A personal copy only you can see</span>
            </span>
          </button>
          {(onShare || shareBlocked) && (
            <button
              role="menuitem"
              className={item}
              disabled={!!shareBlocked}
              title={shareBlocked ?? 'Choose the people who get this page in their My Pages'}
              onClick={() => {
                setOpen(false);
                onShare?.();
              }}
            >
              <Icon name="users" className="mt-0.5 shrink-0 text-fg-subtle" />
              <span className="flex flex-col">
                Share with people
                <span className="text-xs text-fg-subtle">In their My Pages. It gives no access to records</span>
              </span>
            </button>
          )}
          {(onLinks || linksBlocked) && (
            <button
              role="menuitem"
              className={item}
              disabled={!!linksBlocked}
              title={linksBlocked ?? 'Create a view-only link to this page, and see or revoke the links that exist'}
              onClick={() => {
                setOpen(false);
                onLinks?.();
              }}
            >
              <Icon name="link" className="mt-0.5 shrink-0 text-fg-subtle" />
              <span className="flex flex-col">
                View-only links
                <span className="text-xs text-fg-subtle">For anyone with the link, without signing in</span>
              </span>
            </button>
          )}
          {(onDelete || deleteBlocked) && (
            <>
              <div className="my-1 border-t border-line" />
              <button
                role="menuitem"
                className={`${item} text-danger`}
                disabled={!!deleteBlocked}
                title={deleteBlocked ?? `Delete the ${pageName} ${noun.toLowerCase()}. You are asked first, and no records are deleted.`}
                onClick={() => {
                  setOpen(false);
                  onDelete?.();
                }}
              >
                <Icon name="trash" className="mt-0.5 shrink-0" />
                <span className="flex flex-col">
                  Delete {noun.toLowerCase()}
                  <span className="text-xs text-fg-subtle">Only the {noun.toLowerCase()} goes. Its records stay.</span>
                </span>
              </button>
            </>
          )}
          <p className="mt-1 border-t border-line px-2 pt-1.5 pb-1 text-xs text-fg-subtle">
            Options follow your permissions ({permissionName}). Viewing as {viewer?.name ?? viewerId}.
          </p>
        </div>
      )}

      {dialog && (
        <ThemedPortal>
        <SavePageDialog
          mode={dialog}
          defaultName={dialog.kind === 'personal' ? `My ${pageName.toLowerCase()}` : `${pageName} copy`}
          folders={folders}
          defaultFolderId={defaultFolderId}
          takenNames={dialog.kind === 'personal' ? personalPageNames : takenPageNames}
          space={dialog.kind === 'personal' ? 'company' : pageSpace}
          onClose={() => setDialog(null)}
          onSave={(name, folderId) => {
            setDialog(null);
            if (dialog.kind === 'personal') {
              onSaveToMyPages(name);
              setNotice(`Saved "${name}" into My Pages`);
            } else {
              onSaveAs(name, folderId);
              setNotice(`Saved "${name}"`);
            }
          }}
        />
        </ThemedPortal>
      )}
    </div>
  );
}
