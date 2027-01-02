import { type Folder, type Page, type PageScope } from '@sgp/mock-data';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Icon } from './Icon';
import { useMenuFrame } from './menuFrame';
import { blankName, nameTaken } from './nameRules';
import { folderInside, foldersOfSpace } from './navStore';
import { ThemedPortal } from './Popover';

const rowHeight = { height: 'var(--sgp-row-compact)' };
const item = 'flex w-full shrink-0 items-center gap-2 rounded-sm px-2 text-left text-sm hover:bg-row-hover disabled:cursor-default disabled:opacity-50 disabled:hover:bg-transparent';
const input = 'min-w-0 rounded-md border border-line-strong bg-surface-sunken px-2 text-sm text-fg outline-none focus:border-accent';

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

export interface MenuAction {
  icon: string;
  label: string;
  /** What it does, for the tooltip. */
  title: string;
  /** Why it is greyed out. */
  blocked?: string;
  danger?: boolean;
  onClick: () => void;
}

export function MenuItem({ action }: { action: MenuAction }) {
  return (
    <button
      type="button"
      role="menuitem"
      className={`${item} ${action.danger ? 'text-danger' : ''}`}
      style={rowHeight}
      title={action.blocked ?? action.title}
      disabled={!!action.blocked}
      onClick={action.onClick}
    >
      <Icon name={action.icon} className={`shrink-0 ${action.danger ? '' : 'text-fg-subtle'}`} />
      <span className="truncate">{action.label}</span>
    </button>
  );
}

function MenuFrame({ x, y, label, children }: { x: number; y: number; label: string; children: ReactNode }) {
  const { ref, frame } = useMenuFrame(x, y);
  return (
    <div
      ref={ref}
      role="menu"
      aria-label={label}
      className="fixed z-50 flex w-56 flex-col overflow-y-auto rounded-md border border-line-strong bg-surface-raised p-1 text-fg"
      style={{ ...frame, boxShadow: 'var(--sgp-shadow-overlay)' }}
      onMouseDown={(event) => event.stopPropagation()}
    >
      {children}
    </div>
  );
}

/** A right-click menu, drawn above everything. Clicking elsewhere or Escape closes it. */
export function ContextMenu({ x, y, label, onClose, children }: { x: number; y: number; label: string; onClose: () => void; children: ReactNode }) {
  useEscape(onClose);
  return (
    <ThemedPortal>
      <div
        className="fixed inset-0 z-50"
        onMouseDown={onClose}
        onContextMenu={(event) => {
          event.preventDefault();
          event.stopPropagation();
        }}
      >
        <MenuFrame x={x} y={y} label={label}>
          {children}
        </MenuFrame>
      </div>
    </ThemedPortal>
  );
}

export const MenuDivider = () => <div className="my-1 shrink-0 border-t border-line" />;

export function Dialog({ label, alert, onClose, children }: { label: string; alert?: boolean; onClose: () => void; children: ReactNode }) {
  useEscape(onClose);
  return (
    <ThemedPortal>
      <div className="fixed inset-0 z-50 flex items-start justify-center bg-canvas/60 pt-24 text-fg" onMouseDown={onClose} onContextMenu={(event) => event.stopPropagation()}>
        <div
          role={alert ? 'alertdialog' : 'dialog'}
          aria-label={label}
          className="flex w-[28rem] flex-col gap-3 rounded-lg border border-line-strong bg-surface-raised p-4"
          style={{ boxShadow: 'var(--sgp-shadow-overlay)' }}
          onMouseDown={(event) => event.stopPropagation()}
        >
          {children}
        </div>
      </div>
    </ThemedPortal>
  );
}

const cancelButton = 'rounded-md border border-line-strong px-3 text-sm hover:bg-row-hover';

/** Asked before a page, tab, or folder is deleted. None of them hold records, and the warning says so. */
export function DeletePlaceDialog({ noun, name, detail, onConfirm, onClose }: { noun: 'page' | 'tab' | 'folder'; name: string; detail: string; onConfirm: () => void; onClose: () => void }) {
  return (
    <Dialog alert label={`Delete the ${name} ${noun}`} onClose={onClose}>
      <h2 className="text-lg font-semibold">
        Delete the {name} {noun}?
      </h2>
      <p className="text-sm text-fg-muted">{detail}</p>
      <p className="text-sm font-medium text-fg">No records are deleted.</p>
      <div className="flex justify-end gap-2">
        <button type="button" autoFocus className={cancelButton} style={rowHeight} title={`Cancel. The ${noun} stays.`} onClick={onClose}>
          Cancel
        </button>
        <button type="button" className="rounded-md bg-danger px-3 text-sm font-medium text-fg-inverse" style={rowHeight} title={`Delete the ${noun}. Its records stay.`} onClick={onConfirm}>
          Delete {noun}
        </button>
      </div>
    </Dialog>
  );
}

export interface CreateChoice {
  value: string;
  label: string;
  /** What starting with this choice gives you. */
  note?: string;
}

/** Name a new page, tab, or folder, and pick the table it shows and the folder it goes in. */
export function CreatePlaceDialog({
  noun,
  about,
  taken,
  takenNote,
  tables,
  places,
  initialPlace = '',
  onCreate,
  onClose,
}: {
  noun: 'page' | 'tab' | 'folder';
  about: string;
  /** Names in use where this will go. A function when the folder picked decides. */
  taken: string[] | ((place: string) => string[]);
  takenNote: string;
  tables?: CreateChoice[];
  places?: CreateChoice[];
  initialPlace?: string;
  onCreate: (made: { name: string; table: string; place: string }) => void;
  onClose: () => void;
}) {
  const [typed, setTyped] = useState<string | null>(null);
  const [table, setTable] = useState('');
  const [place, setPlace] = useState(initialPlace);
  const used = typeof taken === 'function' ? taken(place) : taken;
  const picked = tables?.find((choice) => choice.value === table);
  // The table's name is a good first name, until the person types one or it is in use.
  const name = typed ?? (picked && !nameTaken(picked.label, used) ? picked.label : '');
  const problem = tables && !table ? 'Choose what it shows.' : blankName(name) ? `Enter a ${noun} name.` : nameTaken(name, used) ? takenNote : null;
  const shownProblem = blankName(name) && typed === null ? null : problem;
  return (
    <Dialog label={`Create new ${noun}`} onClose={onClose}>
      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (!problem) onCreate({ name: name.trim(), table, place });
        }}
      >
        <div className="flex items-center">
          <h2 className="text-lg font-semibold">Create new {noun}</h2>
          <button type="button" className="ml-auto text-fg-subtle hover:text-fg" aria-label="Close" title={`Close. No ${noun} is created.`} onClick={onClose}>
            <Icon name="x" />
          </button>
        </div>
        <p className="text-sm text-fg-muted">{about}</p>
        {tables && (
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-fg-subtle">Shows</span>
            <select autoFocus aria-label="Shows" title="The table whose records it shows" value={table} onChange={(event) => setTable(event.target.value)} className={input} style={rowHeight}>
              <option value="" disabled>
                Choose a table
              </option>
              {tables.map((choice) => (
                <option key={choice.value} value={choice.value}>
                  {choice.label}
                </option>
              ))}
            </select>
            {picked?.note && <span className="text-xs text-fg-subtle">{picked.note}</span>}
          </label>
        )}
        <label className="flex flex-col gap-1 text-sm">
          <span className="flex flex-wrap items-baseline gap-x-2 text-fg-subtle">
            Name
            {shownProblem && <span className="text-xs text-danger">{shownProblem}</span>}
          </span>
          <input
            autoFocus={!tables}
            aria-label={`${noun.charAt(0).toUpperCase()}${noun.slice(1)} name`}
            aria-invalid={!!shownProblem}
            title={shownProblem ?? `The ${noun}'s name`}
            value={name}
            onChange={(event) => setTyped(event.target.value)}
            className={input}
            style={rowHeight}
          />
        </label>
        {places && (
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-fg-subtle">{noun === 'folder' ? 'Inside' : 'Folder'}</span>
            <select aria-label={noun === 'folder' ? 'Inside' : 'Folder'} title={`Where the ${noun} goes in the left nav`} value={place} onChange={(event) => setPlace(event.target.value)} className={input} style={rowHeight}>
              {places.map((choice) => (
                <option key={choice.value} value={choice.value}>
                  {choice.label}
                </option>
              ))}
            </select>
          </label>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" className={cancelButton} style={rowHeight} title={`Cancel. No ${noun} is created.`} onClick={onClose}>
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-md bg-accent px-3 text-sm font-medium text-fg-inverse hover:bg-accent-hover disabled:opacity-50"
            style={rowHeight}
            disabled={!!problem}
            title={problem ?? `Create the ${noun}`}
          >
            Create
          </button>
        </div>
      </form>
    </Dialog>
  );
}

/** Something right-clicked in the left nav, and where a new page or folder made from it goes. */
export interface NavTarget {
  label: string;
  scope: PageScope;
  /** "The Last Lamplighter", or the company's name. */
  spaceLabel: string;
  /** The folder new items go in; null is the top level. */
  folderId: string | null;
  page?: Page;
  folder?: Folder;
  /** My Pages, and the pages in it. */
  personal?: boolean;
  /** A page somebody else shared with the viewer: it can only leave their own list. */
  sharedWithMe?: boolean;
  /** The project's own row, rather than something in it. */
  projectId?: string;
  /** Why this cannot be moved or deleted: it is part of the platform. */
  fixed?: string;
  /** Why nothing here can change. */
  readOnly?: string;
}

/** The left nav's right-click menu: create here, and move or delete what was clicked. */
export function NavContextMenu({
  target,
  x,
  y,
  canAddPage,
  canManage,
  onPeople,
  peopleBlocked,
  onUnshare,
  onCreatePage,
  onCreateFolder,
  onMove,
  onDelete,
  onClose,
}: {
  target: NavTarget;
  x: number;
  y: number;
  /** May create shared pages here. */
  canAddPage: boolean;
  /** May create folders, and move and delete what was clicked. */
  canManage: boolean;
  /** Opens the people on a project. */
  onPeople: () => void;
  peopleBlocked?: string;
  /** Takes a page shared with the viewer out of their list. */
  onUnshare: () => void;
  onCreatePage: () => void;
  onCreateFolder: () => void;
  onMove: (folderId: string | null) => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const [moving, setMoving] = useState(false);
  const { page, folder } = target;
  const noun = folder || (target.personal && target.fixed) ? 'folder' : 'page';
  const open = !!target.personal;
  const createBlocked = target.readOnly ?? (open || canAddPage ? undefined : 'Your permission does not include creating shared pages here.');
  const manageBlocked = target.readOnly ?? (open || canManage ? undefined : 'Your permission does not include changing shared pages and folders. You can change the pages you own.');
  const changeBlocked = target.fixed ?? manageBlocked;
  const run = (action: () => void) => () => {
    onClose();
    action();
  };
  const where = target.personal ? 'My Pages' : folder && !target.fixed ? `the ${folder.name} folder` : target.spaceLabel;

  if (target.sharedWithMe) {
    return (
      <ContextMenu x={x} y={y} label={`${target.label} actions`} onClose={onClose}>
        <MenuItem action={{ icon: 'x', label: 'Remove from my list', title: `Take ${target.label} out of Shared with Me. The page stays for its owner and everyone else.`, onClick: run(onUnshare) }} />
      </ContextMenu>
    );
  }

  if (moving) {
    const places = foldersOfSpace(target.scope).filter((place) => !folder || !folderInside(place.id, folder.id));
    const now = folder ? (folder.parentId ?? null) : target.folderId;
    const choices = [{ id: null, name: `${target.spaceLabel} (top level)`, depth: 0, path: target.spaceLabel }, ...places.map((place) => ({ ...place, depth: place.depth + 1 }))];
    return (
      <ContextMenu x={x} y={y} label={`Move ${target.label} to`} onClose={onClose}>
        <button type="button" className={`${item} text-fg-muted`} style={rowHeight} title="Go back to the menu" onClick={() => setMoving(false)}>
          <Icon name="chevron-left" className="shrink-0 text-fg-subtle" />
          <span className="truncate">Move {target.label} to</span>
        </button>
        <MenuDivider />
        {choices.map((place) => (
          <button
            key={place.id ?? 'top'}
            type="button"
            role="menuitem"
            className={item}
            style={{ ...rowHeight, paddingLeft: `${0.5 + place.depth * 0.875}rem` }}
            disabled={place.id === now}
            title={place.id === now ? `${target.label} is already here.` : `Move ${target.label} to ${place.path}`}
            onClick={run(() => onMove(place.id))}
          >
            <Icon name={place.id !== null ? 'folder' : target.scope.level === 'company' ? 'building' : 'clapperboard'} className="shrink-0 text-fg-subtle" />
            <span className="truncate">{place.name}</span>
            {place.id === now && <Icon name="check" size={12} className="ml-auto shrink-0" />}
          </button>
        ))}
      </ContextMenu>
    );
  }

  return (
    <ContextMenu x={x} y={y} label={`${target.label} actions`} onClose={onClose}>
      <MenuItem action={{ icon: 'file-plus', label: 'Create new page', title: `Create a page in ${where}`, blocked: createBlocked, onClick: run(onCreatePage) }} />
      <MenuItem
        action={{
          icon: 'folder-plus',
          label: 'Create new folder',
          title: `Create a folder in ${where}`,
          blocked: target.personal ? 'My Pages holds only your pages, not folders.' : manageBlocked,
          onClick: run(onCreateFolder),
        }}
      />
      {target.projectId && (
        <>
          <MenuDivider />
          <MenuItem action={{ icon: 'users', label: 'People and permissions', title: `See and change who is on ${target.label}, and each person's permission`, blocked: target.readOnly ?? peopleBlocked, onClick: run(onPeople) }} />
        </>
      )}
      {(page || folder || target.fixed) && (
        <>
          <MenuDivider />
          <button
            type="button"
            role="menuitem"
            aria-haspopup="menu"
            className={item}
            style={rowHeight}
            disabled={!!changeBlocked || !!target.personal}
            title={changeBlocked ?? (target.personal ? 'Personal pages stay in My Pages.' : `Move this ${noun} to another folder, or to the top level of ${target.spaceLabel}`)}
            onClick={() => setMoving(true)}
          >
            <Icon name="folder-input" className="shrink-0 text-fg-subtle" /> Move to
            <Icon name="chevron-right" size={12} className="ml-auto shrink-0 text-fg-subtle" />
          </button>
          <MenuItem
            action={{
              icon: 'trash',
              label: `Delete ${noun}`,
              title: `Delete ${target.label}. You are asked first, and no records are deleted.`,
              blocked: changeBlocked,
              danger: true,
              onClick: run(onDelete),
            }}
          />
        </>
      )}
    </ContextMenu>
  );
}
