import { people } from '@sgp/mock-data';
import { useState, type ReactNode } from 'react';
import { formatDate, formatDateTime } from './dates';
import { Icon } from './Icon';
import { createLink, LINK_KINDS, revokeLink, useShareLinks, type ShareLink, type SharedRows } from './linkStore';
import { Dialog } from './pageActions';
import { ThemedPortal } from './Popover';
import { personName, READ_ONLY_PROJECT_ROLE_ID, type RoleDraft } from './roles';
import { setMemberships, useMemberships } from './roleStore';

const height = { height: 'var(--sgp-row-compact)' };
const control = 'min-w-0 rounded-md border border-line-strong bg-surface-sunken px-2 text-sm text-fg outline-none focus:border-accent';
const plainButton = 'rounded-md border border-line-strong px-3 text-sm enabled:hover:bg-row-hover disabled:opacity-40';
const mainButton = 'rounded-md bg-accent px-3 text-sm font-medium text-fg-inverse enabled:hover:bg-accent-hover disabled:opacity-50';
const linkButton = 'text-sm text-accent enabled:hover:underline disabled:opacity-40';
const heading = 'text-xs font-semibold uppercase tracking-wide text-fg-subtle';
const list = 'max-h-72 min-h-0 overflow-auto rounded-md border border-line';
const row = 'relative flex flex-wrap items-center gap-2 border-b border-line px-2 py-1.5 last:border-b-0';

const byName = (a: string, b: string) => personName(a).localeCompare(personName(b));

function Flash({ n }: { n: number }) {
  return n > 0 ? <span key={n} aria-hidden className="sgp-cell-flash absolute inset-0 rounded-sm" style={{ background: 'var(--sgp-color-success)' }} /> : null;
}

function DialogTitle({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  return (
    <div className="flex items-center gap-2">
      <h2 className="min-w-0 truncate text-lg font-semibold">{children}</h2>
      <button type="button" className="ml-auto text-fg-subtle hover:text-fg" aria-label="Close" title="Close. Changes are already saved." onClick={onClose}>
        <Icon name="x" />
      </button>
    </div>
  );
}

/** "+ Add person", then a pick list, the same as in Create project. */
function AddPerson({ title, taken, withApiUsers, onPick }: { title: string; taken: string[]; withApiUsers?: boolean; onPick: (personId: string) => void }) {
  const [adding, setAdding] = useState(false);
  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <h3 className={heading}>{title}</h3>
        <button type="button" className={linkButton} title="Add a person. It is saved as soon as you pick one." onClick={() => setAdding(true)}>
          + Add person
        </button>
      </div>
      {adding && (
        <select
          autoFocus
          className={control}
          style={height}
          aria-label="Person to add"
          title="Person to add"
          value=""
          onChange={(event) => {
            onPick(event.target.value);
            setAdding(false);
          }}
        >
          <option value="">Pick a person…</option>
          {people
            .filter((person) => !taken.includes(person.id) && (withApiUsers || person.person_type !== 'api_user'))
            .map((person) => (
              <option key={person.id} value={person.id}>
                {person.name}
              </option>
            ))}
        </select>
      )}
    </>
  );
}

/** Everyone on one project and the permission each has there. Changes save at once, and each one is written to Events. */
export function ProjectPeopleDialog({
  projectId,
  projectName,
  projectRoles,
  viewerId,
  onAction,
  onClose,
}: {
  projectId: string;
  projectName: string;
  projectRoles: RoleDraft[];
  viewerId: string;
  onAction: (label: string, undo: () => void) => void;
  onClose: () => void;
}) {
  const [memberships] = useMemberships();
  const [flash, setFlash] = useState({ personId: '', n: 0 });
  const rows = memberships.filter((item) => item.projectId === projectId).sort((a, b) => byName(a.personId, b.personId));
  const change = (personId: string, roleId: string | null) => {
    const held = memberships.find((item) => item.projectId === projectId && item.personId === personId);
    const put = (role: string | null) =>
      setMemberships((all) => [...all.filter((item) => item.projectId !== projectId || item.personId !== personId), ...(role ? [{ personId, projectId, roleId: role }] : [])]);
    put(roleId);
    setFlash((last) => ({ personId, n: last.n + 1 }));
    onAction(`undo: ${!held ? 'add' : roleId ? 'permission change for' : 'remove'} ${personName(personId)}`, () => put(held?.roleId ?? null));
  };
  return (
    <Dialog label={`People on ${projectName}`} onClose={onClose}>
      <DialogTitle onClose={onClose}>People on {projectName}</DialogTitle>
      <p className="text-sm text-fg-muted">Only these people can open this project and its records. A Company permission gives nobody access to it.</p>
      <AddPerson withApiUsers title="People and permissions" taken={rows.map((item) => item.personId)} onPick={(personId) => change(personId, READ_ONLY_PROJECT_ROLE_ID)} />
      {rows.length === 0 ? (
        <p className="text-sm text-fg-muted">Nobody is on this project.</p>
      ) : (
        <ul className={list}>
          {rows.map(({ personId, roleId }) => (
            <li key={personId} className={row}>
              {flash.personId === personId && <Flash n={flash.n} />}
              <span className="min-w-[8rem] flex-1 truncate text-sm">{personName(personId)}</span>
              <select
                className={control}
                style={height}
                aria-label={`Permission for ${personName(personId)}`}
                title={`Permission for ${personName(personId)} on ${projectName}. A change is saved at once.`}
                value={roleId}
                onChange={(event) => change(personId, event.target.value)}
              >
                {projectRoles.map((role) => (
                  <option key={role.id} value={role.id}>
                    {role.name}
                  </option>
                ))}
              </select>
              <button type="button" className="text-sm text-fg-muted hover:text-fg" title={`Remove ${personName(personId)} from ${projectName}. Their work stays.`} onClick={() => change(personId, null)}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
      {!rows.some((item) => item.personId === viewerId) && <p className="text-sm text-fg">You have no permission on this project, so you cannot open it.</p>}
    </Dialog>
  );
}

/** Who a page is shared with. It shows in their My Pages, under Shared with Me, and never widens what they can see. */
export function SharePageDialog({
  pageName,
  ownerId,
  projectId,
  projectName,
  sharedWith,
  onChange,
  onClose,
}: {
  pageName: string;
  ownerId: string;
  projectId: string | null;
  projectName: string;
  sharedWith: string[];
  onChange: (personIds: string[], describe: string) => void;
  onClose: () => void;
}) {
  const [memberships] = useMemberships();
  const [flash, setFlash] = useState({ personId: '', n: 0 });
  const shutOut = projectId ? sharedWith.filter((id) => !memberships.some((item) => item.personId === id && item.projectId === projectId)) : [];
  return (
    <Dialog label={`Share the ${pageName} page`} onClose={onClose}>
      <DialogTitle onClose={onClose}>Share the {pageName} page</DialogTitle>
      <p className="text-sm text-fg-muted">The page appears in each person's My Pages, under Shared with Me. They see only the records their own permission allows, and only you or people who can configure it can change it.</p>
      <AddPerson
        title="Shared with"
        taken={[ownerId, ...sharedWith]}
        onPick={(personId) => {
          onChange([...sharedWith, personId], `shared ${pageName} with ${personName(personId)}`);
          setFlash((last) => ({ personId, n: last.n + 1 }));
        }}
      />
      {sharedWith.length === 0 ? (
        <p className="text-sm text-fg-muted">Not shared with anyone yet.</p>
      ) : (
        <ul className={list}>
          {[...sharedWith].sort(byName).map((personId) => (
            <li key={personId} className={row}>
              {flash.personId === personId && <Flash n={flash.n} />}
              <span className="min-w-[8rem] flex-1 truncate text-sm">{personName(personId)}</span>
              <button
                type="button"
                className="text-sm text-fg-muted hover:text-fg"
                title={`Stop sharing with ${personName(personId)}. The page stays.`}
                onClick={() => onChange(sharedWith.filter((id) => id !== personId), `stopped sharing ${pageName} with ${personName(personId)}`)}
              >
                Remove
              </button>
              {shutOut.includes(personId) && (
                <span className="w-full text-xs text-warning">
                  {personName(personId)} has no permission on {projectName} and will not see its records.
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  );
}

const ABOUT_KIND: Record<ShareLink['kind'], string> = {
  data: "A copy of the page's records as they are now. It never updates.",
  live: 'Always shows the records as they are when somebody opens it.',
};

/** Makes a view-only link to this page, and lists every link of its project (or of Company pages) with Revoke. */
export function PageLinksDialog({
  page,
  spaceName,
  rows,
  leftOut,
  blocked,
  stoppedReason,
  onOpen,
  onClose,
}: {
  page: { id: string; name: string; table: string; projectId: string | null };
  spaceName: string;
  /** What the page shows now, as the viewer sees it. */
  rows: () => SharedRows;
  /** Records on the page from projects where the viewer may not share by link. */
  leftOut: number;
  /** Why no link can be made right now. */
  blocked?: string;
  /** Why a live link no longer works. */
  stoppedReason: (link: ShareLink) => string | undefined;
  onOpen: (link: ShareLink) => void;
  onClose: () => void;
}) {
  const links = useShareLinks().filter((link) => link.projectId === page.projectId);
  const [kind, setKind] = useState<ShareLink['kind']>('data');
  const [copied, setCopied] = useState('');
  const [asking, setAsking] = useState('');
  const create = () => {
    createLink({ pageId: page.id, pageName: page.name, table: page.table, projectId: page.projectId, kind, ...(kind === 'data' ? { snapshot: rows() } : {}) });
  };
  const copy = (link: ShareLink) => {
    navigator.clipboard?.writeText(link.address).catch(() => undefined);
    setCopied(link.id);
  };
  return (
    <Dialog label={`View-only links in ${spaceName}`} onClose={onClose}>
      <DialogTitle onClose={onClose}>View-only links</DialogTitle>
      <fieldset className="flex flex-col gap-2">
        <legend className={`mb-2 ${heading}`}>New link to the {page.name} page</legend>
        {(['data', 'live'] as const).map((value) => (
          <label key={value} className="flex items-start gap-2 text-sm" title={ABOUT_KIND[value]}>
            <input type="radio" name="link-kind" className="mt-0.5 size-3.5 accent-[var(--sgp-color-accent)]" checked={kind === value} onChange={() => setKind(value)} />
            <span className="flex flex-col">
              {value === 'data' ? `Data only, as of ${formatDate(new Date().toISOString())}` : LINK_KINDS.live}
              <span className="text-xs text-fg-subtle">{ABOUT_KIND[value]}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <p className="text-sm text-warning">Anyone with the link can see every row and column you see on this page, without signing in. They cannot open records or change anything.</p>
      {leftOut > 0 && (
        <p className="text-sm text-fg-muted">
          The link leaves out {leftOut} {leftOut === 1 ? 'record' : 'records'} from projects where your permission does not include Share by link.
        </p>
      )}
      <div className="flex justify-end">
        <button type="button" className={mainButton} style={height} disabled={!!blocked} title={blocked ?? 'Create the link. It works until somebody revokes it.'} onClick={create}>
          Create link
        </button>
      </div>
      <h3 className={heading}>Active links in {spaceName}</h3>
      {links.length === 0 ? (
        <p className="text-sm text-fg-muted">No active links.</p>
      ) : (
        <ul className={list}>
          {links.map((link) => {
            const stopped = stoppedReason(link);
            return (
              <li key={link.id} className={row}>
                <span className="flex min-w-[10rem] flex-1 flex-col text-sm">
                  <span className="truncate">{link.pageName}</span>
                  <span className="text-xs text-fg-subtle">
                    {link.kind === 'data' ? `Data only, as of ${formatDate(link.createdAt)}` : LINK_KINDS.live}. Created by {personName(link.createdBy)}.
                  </span>
                </span>
                {asking === link.id ? (
                  <>
                    <button type="button" autoFocus className={plainButton} style={height} title="Cancel. The link keeps working." onClick={() => setAsking('')}>
                      Cancel
                    </button>
                    <button type="button" className="rounded-md bg-danger px-3 text-sm font-medium text-fg-inverse" style={height} title="End this link for good" onClick={() => revokeLink(link.id)}>
                      Revoke
                    </button>
                    <span className="w-full text-xs text-warning">The link stops working for everyone who has it, and it cannot be turned back on.</span>
                  </>
                ) : (
                  <>
                    <button type="button" className={linkButton} disabled={!!stopped} title={stopped ?? `Copy ${link.address}`} onClick={() => copy(link)}>
                      {copied === link.id ? 'Copied' : 'Copy'}
                    </button>
                    <button type="button" className={linkButton} disabled={!!stopped} title={stopped ?? 'See what people with the link see'} onClick={() => onOpen(link)}>
                      Open
                    </button>
                    <button type="button" className="text-sm text-danger hover:underline" title="Stop this link from working. You are asked first." onClick={() => setAsking(link.id)}>
                      Revoke
                    </button>
                    {stopped && <span className="w-full text-xs text-warning">{stopped}</span>}
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Dialog>
  );
}

/** What somebody with a view-only link sees: the page's name and its rows, with nothing to click. */
export function SharedPageView({ link, companyName, spaceName, rows, onClose }: { link: ShareLink; companyName: string; spaceName: string; rows: SharedRows; onClose: () => void }) {
  return (
    <ThemedPortal>
      <div role="dialog" aria-label={`View-only ${link.pageName} page`} className="fixed inset-0 z-50 flex flex-col bg-canvas text-fg">
        <header className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line-strong bg-surface px-4 py-3">
          <span className="text-sm text-fg-muted">{spaceName === companyName ? companyName : `${companyName} / ${spaceName}`}</span>
          <h1 className="text-lg font-semibold">{link.pageName}</h1>
          <span className="text-sm text-fg-muted">
            {link.kind === 'data' ? `Data only, as of ${formatDateTime(link.createdAt)}` : 'Dynamic page'}. {rows.rows.length} {rows.rows.length === 1 ? 'record' : 'records'}, view only.
          </span>
          <button type="button" autoFocus className={`ml-auto ${plainButton}`} style={height} title="Close this preview and go back to SGPipeline. People with the link do not see this button." onClick={onClose}>
            Close preview
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-auto">
          <table className="w-full border-collapse text-sm">
            <thead className="sticky top-0 bg-surface-raised text-left">
              <tr>
                {rows.columns.map((column) => (
                  <th key={column.api_name} scope="col" className="border-b border-line-strong px-3 py-1.5 font-medium whitespace-nowrap">
                    {column.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.rows.map((item) => (
                <tr key={item.id} className="border-b border-line">
                  {item.cells.map((cell, index) => (
                    <td key={rows.columns[index]!.api_name} className="max-w-80 truncate px-3 py-1" title={cell || undefined}>
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </ThemedPortal>
  );
}
