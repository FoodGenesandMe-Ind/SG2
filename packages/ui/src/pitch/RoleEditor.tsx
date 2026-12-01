import { people } from '@sgp/mock-data';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ApiJson } from './ApiJson';
import { Icon } from './Icon';
import { PaneResizeHandle, useThreePaneSplits } from './paneResize';
import { UserDetail, type PersonViewContext } from './UserDetail';
import {
  ACCESS_COLUMNS,
  COMPANY_ASSIGNMENTS,
  COMPANY_ROLES,
  MEMBERSHIPS,
  accessOf,
  accessesForConfig,
  accessesForTable,
  activeProjects,
  blankRole,
  columnState,
  conditionOf,
  configItemsFor,
  copyRole,
  fieldsOf,
  personName,
  projectName,
  roleTables,
  setConfigAccess,
  setConfigColumn,
  setFieldAccess,
  setTableColumn,
  permissionApiPayload,
  type AccessColumn,
  type FieldAccess,
  type HeaderState,
  type Membership,
  type CompanyAssignment,
  type RoleDraft,
  type RoleScope,
} from './roles';
import { AccessRow, MATRIX_COLS, MatrixLockHeader } from './accessMatrix';
import { useProjectRoles } from './roleStore';

const height = { height: 'var(--sgp-row-compact)' };
const control =
  'min-w-0 rounded-md border border-line-strong bg-surface-sunken px-2 text-sm text-fg outline-none focus:border-accent';

type TopTab = 'project' | 'company' | 'users';

/** Same file-folder tabs as Configure views: selected tab joins the panel outline. */
const fileTab = (selected: boolean) =>
  `relative z-10 -mb-px flex items-center gap-1.5 rounded-t-md border px-3 text-sm ${
    selected
      ? 'border-line-strong border-b-0 bg-surface-raised font-medium text-fg'
      : 'border-transparent text-fg-muted hover:text-fg'
  }`;

const filePanel = 'flex min-h-0 flex-1 flex-col overflow-hidden rounded-b-md rounded-tr-md border border-line-strong bg-surface-raised';

const TAB_HEIGHT = { height: 'calc(var(--sgp-row-compact) + 0.5rem)' };

function PersonLink({
  personId,
  onOpen,
  className = '',
}: {
  personId: string;
  onOpen: (personId: string) => void;
  className?: string;
}) {
  const name = personName(personId);
  return (
    <button
      type="button"
      className={`truncate text-left text-accent hover:underline ${className}`}
      title={`Open ${name}`}
      onClick={() => onOpen(personId)}
    >
      {name}
    </button>
  );
}

function TriState({
  state,
  label,
  title,
  onToggle,
  showLabel = false,
}: {
  state: HeaderState;
  label: string;
  title: string;
  onToggle: () => void;
  /** Labels live on the locked matrix header; section rows only show the tick. */
  showLabel?: boolean;
}) {
  const checked = state === 'all';
  const mixed = state === 'some';
  return (
    <button
      type="button"
      className={`flex items-center justify-center rounded-sm px-0.5 py-0.5 hover:bg-row-hover ${
        showLabel ? 'flex-col gap-0.5' : ''
      }`}
      aria-label={title}
      title={title}
      onClick={onToggle}
    >
      {showLabel && <span className="whitespace-nowrap text-[0.65rem] leading-none text-fg-muted">{label}</span>}
      <span
        className={`flex size-3.5 items-center justify-center rounded-sm border border-line-strong ${
          checked || mixed ? 'border-accent bg-accent text-fg-inverse' : 'bg-surface-sunken'
        }`}
        aria-hidden
      >
        {checked && <Icon name="check" size={10} />}
        {mixed && <span className="size-1.5 rounded-full bg-fg-inverse" />}
      </span>
    </button>
  );
}

function AccessSection({
  title,
  open,
  onToggle,
  onToggleAll,
  accesses,
  onSetColumn,
  children,
}: {
  title: string;
  open: boolean;
  onToggle: () => void;
  onToggleAll: () => void;
  accesses: FieldAccess[];
  onSetColumn: (column: AccessColumn) => void;
  children: ReactNode;
}) {
  const summary = () => {
    if (accesses.every((access) => access.kind === 'hidden')) return 'Hidden';
    if (accesses.every((access) => access.kind === 'read')) return 'Read only all';
    if (
      accesses.every(
        (access) => access.kind === 'write' && access.create && access.edit && access.delete,
      )
    ) {
      return 'Create + Edit + Delete';
    }
    return 'Mixed';
  };
  return (
    <div>
      <div
        className={`sticky z-10 grid ${MATRIX_COLS} items-center gap-1 border-b border-line bg-surface-raised px-2`}
        style={{ top: 'var(--sgp-row-compact)', ...height }}
      >
        <button
          type="button"
          className="flex min-w-0 items-center gap-2 text-left hover:text-fg"
          aria-expanded={open}
          title={
            open
              ? `Collapse ${title}. ⌘-click to collapse all sections.`
              : `Expand ${title}. ${summary()}. ⌘-click to expand all sections.`
          }
          onClick={(event) => {
            if (event.metaKey || event.ctrlKey) onToggleAll();
            else onToggle();
          }}
        >
          <Icon name={open ? 'chevron-down' : 'chevron-right'} />
          <span className="truncate text-sm font-medium">{title}</span>
          {!open && <span className="truncate text-xs text-fg-subtle">{summary()}</span>}
        </button>
        {ACCESS_COLUMNS.map((column) => {
          const state = columnState(accesses, column.column);
          return (
            <TriState
              key={column.column}
              state={state}
              label={column.short}
              title={
                state === 'all'
                  ? `All have ${column.label}. Click to clear.`
                  : state === 'some'
                    ? `Some have ${column.label}. Click to set all.`
                    : `None have ${column.label}. Click to set all.`
              }
              onToggle={() => onSetColumn(column.column)}
            />
          );
        })}
      </div>
      {open && <div className="pb-1 pt-0.5">{children}</div>}
    </div>
  );
}

function NewPermissionDialog({
  roles,
  onClose,
  onCreate,
}: {
  roles: RoleDraft[];
  onClose: () => void;
  onCreate: (role: RoleDraft) => void;
}) {
  const [mode, setMode] = useState<'copy' | 'scratch'>('copy');
  const [copyFrom, setCopyFrom] = useState(roles[0]?.id ?? '');
  const [name, setName] = useState('');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-canvas/70 p-4" role="presentation" onClick={onClose}>
      <div
        role="dialog"
        aria-label="New permission"
        className="flex w-full max-w-md flex-col gap-4 rounded-lg border border-line-strong bg-surface-raised p-4 text-fg shadow-lg"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 className="text-lg font-semibold">New permission</h2>
        <fieldset className="flex flex-col gap-2">
          <legend className="sr-only">How to create the permission</legend>
          <label className="flex items-start gap-2 rounded-md border border-line p-3 hover:bg-row-hover" title="Copy an existing permission and edit it">
            <input
              type="radio"
              className="mt-1 size-3.5 accent-[var(--sgp-color-accent)]"
              name="new-permission-mode"
              checked={mode === 'copy'}
              onChange={() => setMode('copy')}
            />
            <span className="flex min-w-0 flex-1 flex-col gap-2">
              <span className="text-sm font-medium">Copy from existing permission</span>
              <select
                className={control}
                style={height}
                disabled={mode !== 'copy'}
                aria-label="Permission to copy"
                title="Permission to copy"
                value={copyFrom}
                onChange={(event) => setCopyFrom(event.target.value)}
              >
                {roles.map((role) => (
                  <option key={role.id} value={role.id}>
                    {role.name}
                  </option>
                ))}
              </select>
            </span>
          </label>
          <label className="flex items-start gap-2 rounded-md border border-line p-3 hover:bg-row-hover" title="Start with no access and build the permission yourself">
            <input
              type="radio"
              className="mt-1 size-3.5 accent-[var(--sgp-color-accent)]"
              name="new-permission-mode"
              checked={mode === 'scratch'}
              onChange={() => setMode('scratch')}
            />
            <span className="text-sm font-medium">Create new permission from scratch</span>
          </label>
        </fieldset>
        <label className="flex flex-col gap-1">
          <span className="text-xs font-semibold uppercase tracking-wide text-fg-subtle">Permission name</span>
          <input
            className={control}
            style={height}
            value={name}
            placeholder={
              mode === 'copy'
                ? `${roles.find((role) => role.id === copyFrom)?.name ?? 'Permission'} copy`
                : 'New permission'
            }
            aria-label="New permission name"
            title="Name for the new permission"
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            className="rounded-md border border-line-strong px-3 text-sm hover:bg-row-hover"
            style={height}
            title="Cancel without creating a permission"
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            type="button"
            className="rounded-md bg-accent px-3 text-sm font-medium text-fg-inverse hover:bg-accent-hover"
            style={height}
            title="Create the permission"
            onClick={() => {
              if (mode === 'copy') {
                const source = roles.find((role) => role.id === copyFrom);
                if (!source) return;
                onCreate(copyRole(source, name.trim() || undefined));
              } else {
                const role = blankRole(roles[0]?.scope ?? 'project', name.trim() || 'New permission');
                onCreate(role);
              }
            }}
          >
            Create
          </button>
        </div>
      </div>
    </div>
  );
}

function ConfirmDialog({
  message,
  onConfirm,
  onCancel,
}: {
  message: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-canvas/70 p-4" role="presentation" onClick={onCancel}>
      <div
        role="alertdialog"
        aria-label="Confirm permission change"
        className="flex w-full max-w-sm flex-col gap-4 rounded-lg border border-line-strong bg-surface-raised p-4 text-fg"
        onClick={(event) => event.stopPropagation()}
      >
        <p className="text-sm">{message}</p>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            className="rounded-md border border-line-strong px-3 text-sm hover:bg-row-hover"
            style={height}
            title="Cancel and keep the current permission"
            onClick={onCancel}
          >
            Cancel
          </button>
          <button
            type="button"
            className="rounded-md bg-accent px-3 text-sm font-medium text-fg-inverse hover:bg-accent-hover"
            style={height}
            title="Change the permission for all users who have this permission"
            onClick={onConfirm}
          >
            Proceed
          </button>
        </div>
      </div>
    </div>
  );
}

function RoleDetail({
  role,
  onChange,
  confirmEdits,
}: {
  role: RoleDraft;
  onChange: (next: RoleDraft) => void;
  /** When true, changing the matrix asks before applying. */
  confirmEdits?: boolean;
}) {
  const [openPods, setOpenPods] = useState<Record<string, boolean>>({ configuration: false });
  const [pending, setPending] = useState<RoleDraft | null>(null);
  const tables = roleTables(role.scope);
  const podIds = ['configuration', ...tables.map((table) => table.code)];

  const apply = (next: RoleDraft) => {
    if (confirmEdits) setPending(next);
    else onChange(next);
  };

  const togglePod = (id: string) => setOpenPods((map) => ({ ...map, [id]: !map[id] }));
  const toggleAllPods = () => {
    const openAll = podIds.some((id) => !openPods[id]);
    setOpenPods(Object.fromEntries(podIds.map((id) => [id, openAll])));
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="min-h-0 flex-1 overflow-auto" aria-label={`${role.name} access`}>
        <MatrixLockHeader permissionName={role.name} />

        <AccessSection
          title={role.scope === 'company' ? 'Company access' : 'Configuration permissions'}
          open={!!openPods.configuration}
          onToggle={() => togglePod('configuration')}
          onToggleAll={toggleAllPods}
          accesses={accessesForConfig(role)}
          onSetColumn={(column) => apply(setConfigColumn(role, column))}
        >
          {configItemsFor(role.scope).map((item) => (
            <AccessRow
              key={item.id}
              rowLabel={item.label}
              access={role.config[item.id] ?? { kind: 'hidden' }}
              onToggle={(column) => apply(setConfigAccess(role, item.id, column))}
            />
          ))}
        </AccessSection>

        {tables.map((table) => (
          <AccessSection
            key={table.code}
            title={table.label}
            open={!!openPods[table.code]}
            onToggle={() => togglePod(table.code)}
            onToggleAll={toggleAllPods}
            accesses={accessesForTable(role, table.code, role.scope)}
            onSetColumn={(column) => apply(setTableColumn(role, table.code, column, role.scope))}
          >
            {fieldsOf(table.code, role.scope).map((field) => (
              <AccessRow
                key={field.code}
                rowLabel={field.label}
                access={accessOf(role, table.code, field.code)}
                condition={conditionOf(role, table.code, field.code)}
                onToggle={(column) => apply(setFieldAccess(role, table.code, field.code, column))}
              />
            ))}
          </AccessSection>
        ))}
      </div>

      {pending && (
        <ConfirmDialog
          message="This will change permissions for all users. Proceed?"
          onCancel={() => setPending(null)}
          onConfirm={() => {
            onChange(pending);
            setPending(null);
          }}
        />
      )}
    </div>
  );
}

function roleNameById(roles: RoleDraft[], roleId: string | undefined): string {
  if (!roleId) return '---';
  return roles.find((role) => role.id === roleId)?.name ?? '---';
}

function PersonAutocomplete({
  candidates,
  onPick,
  onCancel,
  label,
  companyPermissionOf,
  projectPermissionOf,
  showProjectPermission = true,
}: {
  candidates: Array<{ id: string; name: string }>;
  onPick: (personId: string) => void;
  onCancel: () => void;
  label: string;
  /** Current company permission label for a person, or ---. */
  companyPermissionOf: (personId: string) => string;
  /** Project permission for the selected project, or ---. Omitted when showProjectPermission is false. */
  projectPermissionOf?: (personId: string) => string;
  /** When false (Company permissions), hide the Project column. */
  showProjectPermission?: boolean;
}) {
  const [query, setQuery] = useState('');
  const [highlight, setHighlight] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const onCancelRef = useRef(onCancel);
  onCancelRef.current = onCancel;

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      onCancelRef.current();
    };
    const onPointer = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) onCancelRef.current();
    };
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('mousedown', onPointer);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('mousedown', onPointer);
    };
  }, []);

  const q = query.trim().toLowerCase();
  const matches = useMemo(() => {
    if (!q) return candidates.slice(0, 8);
    return candidates
      .filter((person) => {
        const words = person.name.toLowerCase().split(/\s+/);
        return person.name.toLowerCase().includes(q) || words.some((word) => word.startsWith(q));
      })
      .slice(0, 8);
  }, [candidates, q]);

  useEffect(() => {
    setHighlight(0);
  }, [q]);

  const rowGrid = showProjectPermission
    ? 'grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)]'
    : 'grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]';

  return (
    <div ref={rootRef} className="relative mb-2">
      <input
        ref={inputRef}
        className={`${control} w-full`}
        style={height}
        value={query}
        placeholder="Type a name…"
        aria-label={label}
        title={`${label}. Press Escape or click outside to cancel.`}
        aria-autocomplete="list"
        aria-expanded={matches.length > 0}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            onCancel();
            return;
          }
          if (event.key === 'ArrowDown') {
            event.preventDefault();
            setHighlight((index) => Math.min(index + 1, Math.max(matches.length - 1, 0)));
            return;
          }
          if (event.key === 'ArrowUp') {
            event.preventDefault();
            setHighlight((index) => Math.max(index - 1, 0));
            return;
          }
          if (event.key === 'Enter') {
            event.preventDefault();
            const pick = matches[highlight];
            if (pick) onPick(pick.id);
          }
        }}
      />
      {matches.length > 0 && (
        <ul
          className="absolute left-0 z-30 mt-1 max-h-56 min-w-full overflow-auto rounded-md border border-line-strong bg-surface-raised py-1 shadow-md"
          style={{ width: showProjectPermission ? 'max(100%, 22rem)' : 'max(100%, 16rem)' }}
          role="listbox"
          aria-label="Matching users"
        >
          <li
            className={`grid ${rowGrid} gap-2 border-b border-line px-2 py-1 text-[0.65rem] font-semibold uppercase tracking-wide text-fg-subtle`}
            aria-hidden
          >
            <span>User</span>
            <span title="Current company permission">Company</span>
            {showProjectPermission && (
              <span title="Permission on the selected project">Project</span>
            )}
          </li>
          {matches.map((person, index) => {
            const companyPerm = companyPermissionOf(person.id);
            const projectPerm = showProjectPermission ? (projectPermissionOf?.(person.id) ?? '---') : null;
            return (
              <li key={person.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={index === highlight}
                  className={`grid w-full ${rowGrid} gap-2 px-2 py-1.5 text-left text-sm ${
                    index === highlight ? 'bg-row-selected' : 'hover:bg-row-hover'
                  }`}
                  title={
                    showProjectPermission
                      ? `Add ${person.name}. Company: ${companyPerm}. Project: ${projectPerm}.`
                      : `Add ${person.name}. Company: ${companyPerm}.`
                  }
                  onMouseEnter={() => setHighlight(index)}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => onPick(person.id)}
                >
                  <span className="truncate font-medium text-fg">{person.name}</span>
                  <span className="truncate text-fg-muted" title={companyPerm}>
                    {companyPerm}
                  </span>
                  {showProjectPermission && projectPerm != null && (
                    <span className="truncate text-fg-muted" title={projectPerm}>
                      {projectPerm}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {q && matches.length === 0 && (
        <p className="mt-1 px-1 text-xs text-fg-muted">No matching users.</p>
      )}
    </div>
  );
}

function PermissionApiJson({ role }: { role: RoleDraft }) {
  return (
    <ApiJson
      className="shrink-0 border-t border-line p-3"
      value={permissionApiPayload(role)}
      label="Permission API JSON"
      toggleLabel="Permission (API)"
      hideTitle="Hide the API permission JSON"
      showTitle="Show the read-only API permission JSON"
    />
  );
}

/**
 * Peers for cycling from a permission: same order as the Users list for that permission.
 * Project permissions keep one entry per assignment (person × project), matching the
 * "Users by project" rows — not unique people — so Artist is 12 when the list shows 12.
 */
function peerIdsForPermission(
  role: RoleDraft,
  memberships: Membership[],
  companyAssignments: CompanyAssignment[],
): string[] {
  if (role.scope === 'company') {
    return companyAssignments.filter((item) => item.roleId === role.id).map((item) => item.personId);
  }
  const ordered: string[] = [];
  for (const project of activeProjects()) {
    for (const item of memberships) {
      if (item.roleId !== role.id || item.projectId !== project.id) continue;
      ordered.push(item.personId);
    }
  }
  return ordered;
}

function peerIndexForPermission(
  role: RoleDraft,
  memberships: Membership[],
  companyAssignments: CompanyAssignment[],
  personId: string,
  projectId?: string,
): number {
  if (role.scope === 'company') {
    return Math.max(
      0,
      companyAssignments.filter((item) => item.roleId === role.id).findIndex((item) => item.personId === personId),
    );
  }
  let index = 0;
  for (const project of activeProjects()) {
    for (const item of memberships) {
      if (item.roleId !== role.id || item.projectId !== project.id) continue;
      if (item.personId === personId && (!projectId || item.projectId === projectId)) return index;
      index += 1;
    }
  }
  return Math.max(0, peerIdsForPermission(role, memberships, companyAssignments).indexOf(personId));
}

/** Change link that opens a menu of other permissions (and optional remove). */
function ChangePermissionMenu({
  personLabel,
  options,
  disabled,
  onPick,
}: {
  personLabel: string;
  options: Array<{ id: string; label: string; danger?: boolean }>;
  disabled?: boolean;
  onPick: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', onPointer);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onPointer);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        type="button"
        className={`text-sm text-accent hover:underline ${disabled ? 'cursor-default opacity-40 no-underline' : ''}`}
        title={disabled ? 'Wait for the current change to finish' : `Change permission for ${personLabel}`}
        aria-expanded={open}
        aria-haspopup="menu"
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
      >
        Change
      </button>
      {open && !disabled && (
        <div
          role="menu"
          aria-label={`Change permission for ${personLabel}`}
          className="absolute top-full right-0 z-20 mt-1 min-w-[12rem] rounded-md border border-line-strong bg-surface-raised p-1"
          style={{ boxShadow: 'var(--sgp-shadow-overlay)' }}
        >
          {options.map((option) => (
            <button
              key={option.id}
              type="button"
              role="menuitem"
              className={`flex w-full items-center rounded-sm px-2 text-left text-sm hover:bg-row-hover ${
                option.danger ? 'text-danger' : 'text-fg'
              }`}
              style={height}
              title={option.label}
              onClick={() => {
                onPick(option.id);
                setOpen(false);
              }}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

type UserMotion =
  | { kind: 'leave'; key: string; personId: string; nextRoleId: string; projectId?: string }
  | { kind: 'remove'; key: string; personId: string; projectId: string };

function UsersWithRole({
  role,
  roles,
  companyRoles,
  projectRoles,
  memberships,
  setMemberships,
  companyAssignments,
  setCompanyAssignments,
  onOpenPerson,
  onUserMoved,
}: {
  role: RoleDraft;
  /** Other permissions in this scope (company or project) for the Change menu. */
  roles: RoleDraft[];
  companyRoles: RoleDraft[];
  projectRoles: RoleDraft[];
  memberships: Membership[];
  setMemberships: (next: Membership[] | ((prev: Membership[]) => Membership[])) => void;
  companyAssignments: CompanyAssignment[];
  setCompanyAssignments: (next: CompanyAssignment[] | ((prev: CompanyAssignment[]) => CompanyAssignment[])) => void;
  onOpenPerson: (view: PersonViewContext) => void;
  /** After a Change leave animation, ping +1 on the destination permission (stay on current). */
  onUserMoved?: (roleId: string) => void;
}) {
  const [addingFor, setAddingFor] = useState<string | null>(null);
  const [motion, setMotion] = useState<UserMotion | null>(null);
  const roleId = role.id;
  const scope = role.scope;
  const busy = !!motion;

  const companyPermissionOf = (personId: string) =>
    roleNameById(companyRoles, companyAssignments.find((row) => row.personId === personId)?.roleId);
  const projectPermissionOf = (personId: string, projectId: string | null) => {
    if (!projectId) return '---';
    return roleNameById(
      projectRoles,
      memberships.find((row) => row.personId === personId && row.projectId === projectId)?.roleId,
    );
  };

  const openFromPermission = (personId: string, projectId?: string) => {
    const peerIds = peerIdsForPermission(role, memberships, companyAssignments);
    onOpenPerson({
      personId,
      peerIds,
      peerIndex: peerIndexForPermission(role, memberships, companyAssignments, personId, projectId),
      tab: scope === 'company' ? 'company' : 'project',
      permissionId: role.id,
      permissionName: role.name,
    });
  };

  const rowClass = (key: string) => {
    if (motion?.key === key && motion.kind === 'leave') return 'sgp-perm-leave';
    if (motion?.key === key && motion.kind === 'remove') return 'sgp-perm-remove';
    return '';
  };

  const onRowAnimationEnd = (key: string) => {
    if (!motion || motion.key !== key) return;
    if (motion.kind === 'leave') {
      const { personId, nextRoleId, projectId } = motion;
      if (scope === 'company') {
        setCompanyAssignments((rows) =>
          rows.map((row) => (row.personId === personId ? { ...row, roleId: nextRoleId } : row)),
        );
        setMotion(null);
        onUserMoved?.(nextRoleId);
        return;
      }
      if (projectId) {
        setMemberships((rows) =>
          rows.map((row) =>
            row.personId === personId && row.projectId === projectId ? { ...row, roleId: nextRoleId } : row,
          ),
        );
        setMotion(null);
        onUserMoved?.(nextRoleId);
      }
      return;
    }
    if (motion.kind === 'remove') {
      const { personId, projectId } = motion;
      setMemberships((rows) =>
        rows.filter((row) => !(row.personId === personId && row.projectId === projectId)),
      );
      setMotion(null);
    }
  };

  if (scope === 'company') {
    const list = companyAssignments.filter((item) => item.roleId === roleId);
    const available = people.filter((person) => !list.some((item) => item.personId === person.id));
    const heading = `Users with ${role.name} permission`;
    const alternatives = roles.filter((item) => item.id !== roleId);
    return (
      <div className="flex h-full min-h-0 flex-col" aria-label={heading}>
        <div className="min-h-0 flex-1 overflow-auto p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-fg-subtle" title={heading}>
              {heading}
            </h3>
            <button
              type="button"
              className="shrink-0 text-sm text-accent hover:underline"
              title={`Add a user to ${role.name}`}
              onClick={() => setAddingFor('company')}
            >
              + Add user
            </button>
          </div>
          {addingFor === 'company' && (
            <PersonAutocomplete
              candidates={available}
              label="Find a user to add"
              companyPermissionOf={companyPermissionOf}
              showProjectPermission={false}
              onCancel={() => setAddingFor(null)}
              onPick={(personId) => {
                setCompanyAssignments((rows) => {
                  const rest = rows.filter((item) => item.personId !== personId);
                  return [...rest, { personId, roleId }];
                });
                setAddingFor(null);
              }}
            />
          )}
          {list.length === 0 ? (
            <p className="text-sm text-fg-muted">No users have this permission.</p>
          ) : (
            <ul className="flex flex-col gap-0.5">
              {list.map((item) => {
                const key = item.personId;
                return (
                  <li
                    key={key}
                    className={`flex items-center gap-2 rounded-md px-2 py-1.5 text-sm ${rowClass(key)}`}
                    onAnimationEnd={(event) => {
                      if (event.target !== event.currentTarget) return;
                      onRowAnimationEnd(key);
                    }}
                  >
                    <PersonLink personId={item.personId} onOpen={openFromPermission} className="min-w-0 flex-1" />
                    <ChangePermissionMenu
                      personLabel={personName(item.personId)}
                      disabled={busy}
                      options={alternatives.map((alt) => ({ id: alt.id, label: alt.name }))}
                      onPick={(nextRoleId) =>
                        setMotion({ kind: 'leave', key, personId: item.personId, nextRoleId })
                      }
                    />
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <PermissionApiJson role={role} />
      </div>
    );
  }

  const list = memberships.filter((item) => item.roleId === roleId);
  const byProject = activeProjects().map((project) => ({
    project,
    people: list.filter((item) => item.projectId === project.id),
  }));
  const heading = `Users with Project ${role.name} permission`;
  const alternatives = roles.filter((item) => item.id !== roleId);

  return (
    <div className="flex h-full min-h-0 flex-col" aria-label={heading}>
      <div className="min-h-0 flex-1 overflow-auto p-3">
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-fg-subtle" title={heading}>
          {heading}
        </h3>
        {byProject.map((group) => {
          const onProject = memberships.filter((item) => item.projectId === group.project.id);
          const available = people.filter(
            (person) => !onProject.some((item) => item.personId === person.id && item.roleId === roleId),
          );
          return (
            <div key={group.project.id} className="mb-3">
              <div className="mb-1 flex items-center justify-between gap-2 px-2">
                <h4 className="text-xs font-medium text-fg-muted">{group.project.name}</h4>
                <button
                  type="button"
                  className="text-sm text-accent hover:underline"
                  title={`Add a user to ${group.project.name} with this permission`}
                  onClick={() => setAddingFor(group.project.id)}
                >
                  + Add user
                </button>
              </div>
              {addingFor === group.project.id && (
                <div className="px-2">
                  <PersonAutocomplete
                    candidates={available}
                    label={`Find a user to add to ${group.project.name}`}
                    companyPermissionOf={companyPermissionOf}
                    projectPermissionOf={(personId) => projectPermissionOf(personId, group.project.id)}
                    onCancel={() => setAddingFor(null)}
                    onPick={(personId) => {
                      setMemberships((rows) => {
                        const rest = rows.filter(
                          (row) => !(row.personId === personId && row.projectId === group.project.id),
                        );
                        return [...rest, { personId, projectId: group.project.id, roleId }];
                      });
                      setAddingFor(null);
                    }}
                  />
                </div>
              )}
              {group.people.length === 0 ? (
                <p className="px-2 text-sm text-fg-muted">No users with this permission.</p>
              ) : (
                <ul className="flex flex-col gap-0.5">
                  {group.people.map((item) => {
                    const key = `${item.projectId}-${item.personId}`;
                    return (
                      <li
                        key={key}
                        className={`flex items-center gap-2 rounded-md px-2 py-1.5 text-sm ${rowClass(key)}`}
                        onAnimationEnd={(event) => {
                          if (event.target !== event.currentTarget) return;
                          onRowAnimationEnd(key);
                        }}
                      >
                        <PersonLink
                          personId={item.personId}
                          onOpen={(id) => openFromPermission(id, item.projectId)}
                          className="min-w-0 flex-1"
                        />
                        <ChangePermissionMenu
                          personLabel={personName(item.personId)}
                          disabled={busy}
                          options={[
                            {
                              id: '__remove__',
                              label: `Remove from ${group.project.name}`,
                              danger: true,
                            },
                            ...alternatives.map((alt) => ({ id: alt.id, label: alt.name })),
                          ]}
                          onPick={(next) => {
                            if (next === '__remove__') {
                              setMotion({
                                kind: 'remove',
                                key,
                                personId: item.personId,
                                projectId: item.projectId,
                              });
                              return;
                            }
                            setMotion({
                              kind: 'leave',
                              key,
                              personId: item.personId,
                              projectId: item.projectId,
                              nextRoleId: next,
                            });
                          }}
                        />
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </div>
      <PermissionApiJson role={role} />
    </div>
  );
}

function PermissionListItem({
  role,
  selected,
  onSelect,
  onRename,
  plusOneToken,
  onPlusOneDone,
}: {
  role: RoleDraft;
  selected: boolean;
  onSelect: () => void;
  onRename: (name: string) => void;
  /** When set, play a +1 arrival ping on this permission. */
  plusOneToken?: number | null;
  onPlusOneDone?: () => void;
}) {
  const [naming, setNaming] = useState(false);
  const [draft, setDraft] = useState(role.name);
  const [flash, setFlash] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setNaming(false);
    setDraft(role.name);
  }, [role.id, role.name]);

  useEffect(() => {
    if (naming) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [naming]);

  const commit = () => {
    const next = draft.trim() || role.name;
    const changed = next !== role.name;
    setDraft(next);
    setNaming(false);
    if (changed) {
      onRename(next);
      setFlash((n) => n + 1);
    }
  };

  return (
    <li>
      <div
        className={`flex items-center gap-2 rounded-md px-2 py-1.5 ${selected ? 'bg-row-selected' : 'hover:bg-row-hover'}`}
      >
        <div className="relative min-w-0 flex-1">
          {naming ? (
            <input
              ref={inputRef}
              className={`${control} w-full`}
              style={height}
              value={draft}
              aria-label="Permission name"
              title="Type the new permission name. Press Enter to keep it, or Escape to cancel."
              onChange={(event) => setDraft(event.target.value)}
              onBlur={commit}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  commit();
                }
                if (event.key === 'Escape') {
                  event.preventDefault();
                  setDraft(role.name);
                  setNaming(false);
                }
              }}
              onClick={(event) => event.stopPropagation()}
            />
          ) : (
            <button
              type="button"
              role="option"
              aria-selected={selected}
              title={role.name}
              className="w-full truncate text-left text-sm font-medium"
              onClick={onSelect}
            >
              {role.name}
            </button>
          )}
          {flash > 0 && (
            <span
              key={flash}
              aria-hidden
              className="sgp-cell-flash absolute inset-0 rounded-md"
              style={{ background: 'var(--sgp-color-success)' }}
            />
          )}
          {plusOneToken != null && (
            <span
              key={plusOneToken}
              aria-hidden
              className="sgp-perm-plus-one absolute right-1 top-0 text-sm"
              title={`Someone moved to ${role.name}`}
              onAnimationEnd={onPlusOneDone}
            >
              +1
            </span>
          )}
        </div>
        <button
          type="button"
          className="shrink-0 text-sm text-accent hover:underline"
          title={naming ? 'Keep this permission name' : `Edit the permission name (${role.name})`}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            if (naming) commit();
            else {
              onSelect();
              setDraft(role.name);
              setNaming(true);
            }
          }}
        >
          {naming ? 'Keep' : 'Edit Permission name'}
        </button>
      </div>
    </li>
  );
}

function RolesTab({
  scope,
  roles,
  setRoles,
  companyRoles,
  projectRoles,
  memberships,
  setMemberships,
  companyAssignments,
  setCompanyAssignments,
  onOpenPerson,
  initialSelectedId,
}: {
  scope: RoleScope;
  roles: RoleDraft[];
  setRoles: (next: RoleDraft[] | ((prev: RoleDraft[]) => RoleDraft[])) => void;
  companyRoles: RoleDraft[];
  projectRoles: RoleDraft[];
  memberships: Membership[];
  setMemberships: (next: Membership[] | ((prev: Membership[]) => Membership[])) => void;
  companyAssignments: CompanyAssignment[];
  setCompanyAssignments: (next: CompanyAssignment[] | ((prev: CompanyAssignment[]) => CompanyAssignment[])) => void;
  onOpenPerson: (view: PersonViewContext) => void;
  initialSelectedId?: string;
}) {
  const [selectedId, setSelectedId] = useState(initialSelectedId ?? roles[0]?.id ?? '');
  const [creating, setCreating] = useState(false);
  const [plusOne, setPlusOne] = useState<{ roleId: string; token: number } | null>(null);
  const selected = roles.find((role) => role.id === selectedId) ?? roles[0];
  const panes = useThreePaneSplits({ left: 0.2, mid: 0.55 });

  useEffect(() => {
    if (initialSelectedId && roles.some((role) => role.id === initialSelectedId)) {
      setSelectedId(initialSelectedId);
      setPlusOne(null);
    }
  }, [initialSelectedId, roles]);

  return (
    <div ref={panes.rowRef} className="grid min-h-0 flex-1 overflow-hidden" style={panes.gridStyle}>
      <aside className="relative min-h-0 border-r border-line" aria-label={`${scope} permissions`}>
        <div className="absolute inset-0 flex flex-col">
          <ul className="min-h-0 flex-1 overflow-auto p-2" role="listbox" aria-label="Permission list">
            {roles.map((role) => (
              <PermissionListItem
                key={role.id}
                role={role}
                selected={role.id === selected?.id}
                plusOneToken={plusOne?.roleId === role.id ? plusOne.token : null}
                onPlusOneDone={() => setPlusOne((current) => (current?.roleId === role.id ? null : current))}
                onSelect={() => {
                  setPlusOne(null);
                  setSelectedId(role.id);
                }}
                onRename={(name) => {
                  setRoles((list) => list.map((item) => (item.id === role.id ? { ...item, name } : item)));
                }}
              />
            ))}
          </ul>
          <div className="border-t border-line p-2">
            <button
              type="button"
              className="flex w-full items-center justify-center gap-1 rounded-md border border-line-strong text-sm hover:bg-row-hover"
              style={height}
              title="Create a new permission"
              onClick={() => setCreating(true)}
            >
              <Icon name="plus" />
              New permission
            </button>
          </div>
        </div>
        <PaneResizeHandle
          label="Resize the permission list"
          title="Drag to resize the permission list, double-click to reset"
          onPointerDown={(event) => panes.startResize('left', event)}
          onDoubleClick={() => panes.setSplits({ left: panes.defaults.left, mid: panes.splits.mid })}
        />
      </aside>
      <div className="relative min-h-0 border-r border-line" aria-label="Permission details">
        <div className="absolute inset-0 flex min-h-0 flex-col overflow-hidden">
          {selected ? (
            <RoleDetail
              role={selected}
              onChange={(next) => {
                setRoles((list) => list.map((role) => (role.id === next.id ? next : role)));
                setSelectedId(next.id);
              }}
            />
          ) : (
            <p className="p-4 text-sm text-fg-muted">Select a permission to edit it.</p>
          )}
        </div>
        <PaneResizeHandle
          label="Resize permission details"
          title="Drag to resize permission details, double-click to reset"
          onPointerDown={(event) => panes.startResize('mid', event)}
          onDoubleClick={() => panes.setSplits({ left: panes.splits.left, mid: panes.defaults.mid })}
        />
      </div>
      <aside className="relative min-h-0 min-w-0 overflow-hidden" aria-label="Users with this permission">
        <div className="absolute inset-0">
          {selected && (
            <UsersWithRole
              role={selected}
              roles={roles}
              companyRoles={companyRoles}
              projectRoles={projectRoles}
              memberships={memberships}
              setMemberships={setMemberships}
              companyAssignments={companyAssignments}
              setCompanyAssignments={setCompanyAssignments}
              onOpenPerson={onOpenPerson}
              onUserMoved={(roleId) => setPlusOne({ roleId, token: Date.now() })}
            />
          )}
        </div>
      </aside>
      {creating && (
        <NewPermissionDialog
          roles={roles}
          onClose={() => setCreating(false)}
          onCreate={(role) => {
            setRoles((list) => [...list, { ...role, scope }]);
            setSelectedId(role.id);
            setCreating(false);
          }}
        />
      )}
    </div>
  );
}

function UsersTab({
  projectRoles,
  companyRoles,
  memberships,
  setMemberships,
  companyAssignments,
  setCompanyAssignments,
  setProjectRoles,
  setCompanyRoles,
  onOpenPerson,
}: {
  projectRoles: RoleDraft[];
  companyRoles: RoleDraft[];
  memberships: typeof MEMBERSHIPS;
  setMemberships: (next: typeof MEMBERSHIPS | ((prev: typeof MEMBERSHIPS) => typeof MEMBERSHIPS)) => void;
  companyAssignments: typeof COMPANY_ASSIGNMENTS;
  setCompanyAssignments: (next: typeof COMPANY_ASSIGNMENTS | ((prev: typeof COMPANY_ASSIGNMENTS) => typeof COMPANY_ASSIGNMENTS)) => void;
  setProjectRoles: (next: RoleDraft[] | ((prev: RoleDraft[]) => RoleDraft[])) => void;
  setCompanyRoles: (next: RoleDraft[] | ((prev: RoleDraft[]) => RoleDraft[])) => void;
  onOpenPerson: (view: PersonViewContext) => void;
}) {
  const [query, setQuery] = useState('');
  const [selectedPersonId, setSelectedPersonId] = useState(people[0]?.id ?? '');
  const [inspectedRoleId, setInspectedRoleId] = useState<string | null>(null);

  const openFromUsers = (personId: string) => {
    const peerIds = people.map((person) => person.id);
    onOpenPerson({
      personId,
      peerIds,
      peerIndex: Math.max(0, peerIds.indexOf(personId)),
      tab: 'users',
    });
  };
  const panes = useThreePaneSplits({ left: 0.22, mid: 0.38 });

  const q = query.trim().toLowerCase();
  const groups = useMemo(() => {
    return activeProjects()
      .map((project) => {
        const members = project.memberIds
          .map((id) => people.find((person) => person.id === id))
          .filter((person): person is (typeof people)[number] => !!person)
          .filter((person) => !q || person.name.toLowerCase().includes(q) || person.email.toLowerCase().includes(q));
        return { project, members };
      })
      .filter((group) => group.members.length > 0);
  }, [q]);

  const person = people.find((item) => item.id === selectedPersonId);
  const personMemberships = memberships.filter((item) => item.personId === selectedPersonId);
  const companyRoleId = companyAssignments.find((item) => item.personId === selectedPersonId)?.roleId;
  const inspected =
    projectRoles.find((role) => role.id === inspectedRoleId) ??
    companyRoles.find((role) => role.id === inspectedRoleId) ??
    null;

  return (
    <div ref={panes.rowRef} className="grid min-h-0 flex-1 overflow-hidden" style={panes.gridStyle}>
      <aside className="relative min-h-0 border-r border-line" aria-label="Users">
        <div className="absolute inset-0 flex flex-col">
          <div className="border-b border-line p-2">
            <label className="block">
              <span className="sr-only">Search users</span>
              <input
                className={`${control} w-full`}
                style={height}
                value={query}
                placeholder="Search users…"
                aria-label="Search users"
                title="Search users by name or email"
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
          </div>
          <div className="min-h-0 flex-1 overflow-auto p-2">
            {groups.map((group) => (
              <div key={group.project.id} className="mb-3">
                <h4 className="mb-1 px-2 text-xs font-medium text-fg-muted">{group.project.name}</h4>
                <ul className="flex flex-col gap-0.5">
                  {group.members.map((member) => {
                    const on = member.id === selectedPersonId;
                    return (
                      <li key={`${group.project.id}-${member.id}`}>
                        <div
                          className={`flex items-center rounded-md px-2 py-1.5 text-sm ${on ? 'bg-row-selected' : 'hover:bg-row-hover'}`}
                        >
                          <PersonLink
                            personId={member.id}
                            className="min-w-0 flex-1 text-sm font-normal"
                            onOpen={(id) => {
                              setSelectedPersonId(id);
                              setInspectedRoleId(null);
                              openFromUsers(id);
                            }}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </div>
        <PaneResizeHandle
          label="Resize the user list"
          title="Drag to resize the user list, double-click to reset"
          onPointerDown={(event) => panes.startResize('left', event)}
          onDoubleClick={() => panes.setSplits({ left: panes.defaults.left, mid: panes.splits.mid })}
        />
      </aside>

      <div className="relative min-h-0 border-r border-line" aria-label="User permissions">
        <div className="absolute inset-0 flex min-h-0 flex-col gap-4 overflow-auto p-4">
          {person ? (
            <>
              <div>
                <h3 className="text-lg font-semibold">
                  <PersonLink personId={person.id} onOpen={openFromUsers} className="text-lg font-semibold" />
                </h3>
                <p className="text-sm text-fg-muted">{person.email}</p>
              </div>

              <section className="flex flex-col gap-2">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-fg-subtle">Company permission</h4>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    className={control}
                    style={height}
                    aria-label="Company permission"
                    title="This person’s one company permission"
                    value={companyRoleId ?? ''}
                    onChange={(event) => {
                      const roleId = event.target.value;
                      setCompanyAssignments((list) => {
                        const rest = list.filter((item) => item.personId !== person.id);
                        return [...rest, { personId: person.id, roleId }];
                      });
                    }}
                  >
                    {companyRoles.map((role) => (
                      <option key={role.id} value={role.id}>
                        {role.name}
                      </option>
                    ))}
                  </select>
                  {companyRoleId && (
                    <button
                      type="button"
                      className="rounded-md border border-line-strong px-2 text-sm hover:bg-row-hover"
                      style={height}
                      title="Show this company permission in the right pane"
                      onClick={() => setInspectedRoleId(companyRoleId)}
                    >
                      View permission
                    </button>
                  )}
                </div>
              </section>

              <section className="flex flex-col gap-2">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-fg-subtle">Project permissions</h4>
                {personMemberships.length === 0 ? (
                  <p className="text-sm text-fg-muted">No project permissions.</p>
                ) : (
                  personMemberships.map((item) => (
                    <div
                      key={`${item.projectId}-${item.personId}`}
                      className="flex flex-wrap items-center gap-2 rounded-md border border-line px-2 py-2"
                    >
                      <span className="min-w-[8rem] flex-1 text-sm">{projectName(item.projectId)}</span>
                      <select
                        className={control}
                        style={height}
                        aria-label={`Permission on ${projectName(item.projectId)}`}
                        title={`Permission on ${projectName(item.projectId)}. One permission per project.`}
                        value={item.roleId}
                        onChange={(event) => {
                          const roleId = event.target.value;
                          setMemberships((list) =>
                            list.map((row) =>
                              row.personId === item.personId && row.projectId === item.projectId
                                ? { ...row, roleId }
                                : row,
                            ),
                          );
                        }}
                      >
                        {projectRoles.map((role) => (
                          <option key={role.id} value={role.id}>
                            {role.name}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="rounded-md border border-line-strong px-2 text-sm hover:bg-row-hover"
                        style={height}
                        title="Show this project permission in the right pane"
                        onClick={() => setInspectedRoleId(item.roleId)}
                      >
                        View permission
                      </button>
                    </div>
                  ))
                )}
              </section>
            </>
          ) : (
            <p className="text-sm text-fg-muted">Select a user.</p>
          )}
        </div>
        <PaneResizeHandle
          label="Resize user permissions"
          title="Drag to resize user permissions, double-click to reset"
          onPointerDown={(event) => panes.startResize('mid', event)}
          onDoubleClick={() => panes.setSplits({ left: panes.splits.left, mid: panes.defaults.mid })}
        />
      </div>

      <div className="relative min-h-0 min-w-0 overflow-hidden" aria-label="Permission details">
        <div className="absolute inset-0 overflow-auto">
          {inspected ? (
            <RoleDetail
              role={inspected}
              confirmEdits
              onChange={(next) => {
                if (next.scope === 'project') {
                  setProjectRoles((list) => list.map((role) => (role.id === next.id ? next : role)));
                } else {
                  setCompanyRoles((list) => list.map((role) => (role.id === next.id ? next : role)));
                }
              }}
            />
          ) : (
            <p className="p-4 text-sm text-fg-muted">
              Select View permission to see and edit it here. Changes affect every user with that permission.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

/** Permissions admin: Project permissions, Company permissions, and Users. */
export function RoleEditor() {
  const [tab, setTab] = useState<TopTab>('project');
  const [projectRoles, setProjectRoles] = useProjectRoles();
  const [companyRoles, setCompanyRoles] = useState(() => structuredClone(COMPANY_ROLES));
  const [memberships, setMemberships] = useState(() => [...MEMBERSHIPS]);
  const [companyAssignments, setCompanyAssignments] = useState(() => [...COMPANY_ASSIGNMENTS]);
  const [viewing, setViewing] = useState<PersonViewContext | null>(null);
  const [resumeRoleId, setResumeRoleId] = useState<string | undefined>();

  const closePerson = () => setViewing(null);

  if (viewing) {
    const person = people.find((item) => item.id === viewing.personId);
    const tabLabel =
      viewing.tab === 'project' ? 'Project permissions' : viewing.tab === 'company' ? 'Company permissions' : 'Users';
    const breadcrumbs = [
      {
        label: 'Permissions',
        title: 'Back to Permissions',
        onClick: () => {
          setResumeRoleId(undefined);
          closePerson();
        },
      },
      {
        label: tabLabel,
        title: `Back to ${tabLabel}`,
        onClick: () => {
          setTab(viewing.tab);
          setResumeRoleId(viewing.permissionId);
          closePerson();
        },
      },
      ...(viewing.permissionName
        ? [
            {
              label: viewing.permissionName,
              title: `Back to ${viewing.permissionName}`,
              onClick: () => {
                setTab(viewing.tab);
                setResumeRoleId(viewing.permissionId);
                closePerson();
              },
            },
          ]
        : []),
      { label: person?.name ?? viewing.personId, title: person?.name },
    ];

    return (
      <div
        className="flex h-[40rem] flex-col overflow-hidden rounded-lg border border-line-strong bg-surface-raised text-fg"
        role="region"
        aria-label="Permissions"
      >
        <UserDetail
          personId={viewing.personId}
          breadcrumbs={breadcrumbs}
          peerIds={viewing.peerIds}
          peerIndex={viewing.peerIndex}
          onBack={closePerson}
          onNavigate={(personId, peerIndex) => setViewing({ ...viewing, personId, peerIndex })}
          memberships={memberships}
          companyAssignments={companyAssignments}
          projectRoles={projectRoles}
          companyRoles={companyRoles}
        />
      </div>
    );
  }

  return (
    <div
      className="flex h-[40rem] flex-col overflow-hidden rounded-lg border border-line-strong bg-surface-raised text-fg"
      role="region"
      aria-label="Permissions"
    >
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-3 pb-3 pt-3">
        <div role="tablist" aria-label="Permissions" className="flex shrink-0 gap-1">
          {(
            [
              [
                'project',
                'Project permissions',
                'shield',
                'Permissions that apply inside a project. One permission per person per project.',
              ],
              [
                'company',
                'Company permissions',
                'building-2',
                'Permissions that apply at company level. One company permission per person.',
              ],
              ['users', 'Users', 'users', 'Users and the permissions they hold. Search and switch permissions here.'],
            ] as const
          ).map(([id, label, icon, about]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              className={fileTab(tab === id)}
              style={TAB_HEIGHT}
              title={`${label}${tab === id ? ' (open)' : ''}: ${about}`}
              onClick={() => setTab(id)}
            >
              <Icon name={icon} size={14} className={tab === id ? 'text-accent' : 'text-fg-subtle'} />
              {label}
            </button>
          ))}
        </div>
        <div
          className={filePanel}
          role="tabpanel"
          aria-label={
            tab === 'project' ? 'Project permissions' : tab === 'company' ? 'Company permissions' : 'Users'
          }
        >
          {tab === 'project' && (
            <RolesTab
              scope="project"
              roles={projectRoles}
              setRoles={setProjectRoles}
              companyRoles={companyRoles}
              projectRoles={projectRoles}
              memberships={memberships}
              setMemberships={setMemberships}
              companyAssignments={companyAssignments}
              setCompanyAssignments={setCompanyAssignments}
              onOpenPerson={setViewing}
              initialSelectedId={resumeRoleId}
            />
          )}
          {tab === 'company' && (
            <RolesTab
              scope="company"
              roles={companyRoles}
              setRoles={setCompanyRoles}
              companyRoles={companyRoles}
              projectRoles={projectRoles}
              memberships={memberships}
              setMemberships={setMemberships}
              companyAssignments={companyAssignments}
              setCompanyAssignments={setCompanyAssignments}
              onOpenPerson={setViewing}
              initialSelectedId={resumeRoleId}
            />
          )}
          {tab === 'users' && (
            <UsersTab
              projectRoles={projectRoles}
              companyRoles={companyRoles}
              memberships={memberships}
              setMemberships={setMemberships}
              companyAssignments={companyAssignments}
              setCompanyAssignments={setCompanyAssignments}
              setProjectRoles={setProjectRoles}
              setCompanyRoles={setCompanyRoles}
              onOpenPerson={setViewing}
            />
          )}
        </div>
      </div>
    </div>
  );
}
