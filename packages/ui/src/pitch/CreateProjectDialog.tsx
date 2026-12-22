import { people, projects, templates, type Project } from '@sgp/mock-data';
import { useMemo, useState } from 'react';
import { Icon } from './Icon';
import { nameTaken } from './nameRules';
import { recordsOf } from './records';
import { recycledProjectIds } from './recycleStore';
import {
  READ_ONLY_PROJECT_ROLE_ID,
  activeProjects,
  personName,
  type CompanyAssignment,
  type Membership,
  type RoleDraft,
} from './roles';
import { addSessionProject, restoreRoleStores, setMemberships, snapshotRoleStores } from './roleStore';

const height = { height: 'var(--sgp-row-compact)' };
const control =
  'min-w-0 rounded-md border border-line-strong bg-surface-sunken px-2 text-sm text-fg outline-none focus:border-accent';

export type AccessReason = 'creator' | 'copied' | 'grant' | 'added';

export interface PlannedAccess {
  personId: string;
  roleId: string;
  reason: AccessReason;
  companyPermissionName?: string;
}

function adminRoleId(projectRoles: RoleDraft[]) {
  return projectRoles.find((role) => role.id === 'role-admin')?.id ?? projectRoles[0]?.id ?? 'role-admin';
}

function readOnlyRoleId(projectRoles: RoleDraft[]) {
  return projectRoles.find((role) => role.id === READ_ONLY_PROJECT_ROLE_ID)?.id ?? READ_ONLY_PROJECT_ROLE_ID;
}

/** Who a new project starts with: the creator, copied people, then automatic read-only grants. */
export function planProjectAccess(opts: {
  creatorId: string;
  sourceProjectId: string | null;
  keepPeople: boolean;
  memberships: Membership[];
  companyRoles: RoleDraft[];
  companyAssignments: CompanyAssignment[];
  projectRoles: RoleDraft[];
}): PlannedAccess[] {
  const rows = new Map<string, PlannedAccess>();
  const adminId = adminRoleId(opts.projectRoles);
  rows.set(opts.creatorId, { personId: opts.creatorId, roleId: adminId, reason: 'creator' });

  if (opts.keepPeople && opts.sourceProjectId) {
    for (const item of opts.memberships.filter((row) => row.projectId === opts.sourceProjectId)) {
      if (rows.has(item.personId)) continue;
      rows.set(item.personId, { personId: item.personId, roleId: item.roleId, reason: 'copied' });
    }
  }

  const grantRoles = opts.companyRoles.filter((role) => role.grantReadOnlyOnNewProjects);
  const readOnlyId = readOnlyRoleId(opts.projectRoles);
  for (const assignment of opts.companyAssignments) {
    const grant = grantRoles.find((role) => role.id === assignment.roleId);
    if (!grant || rows.has(assignment.personId)) continue;
    rows.set(assignment.personId, {
      personId: assignment.personId,
      roleId: readOnlyId,
      reason: 'grant',
      companyPermissionName: grant.name,
    });
  }

  return [...rows.values()].sort((a, b) => personName(a.personId).localeCompare(personName(b.personId)));
}

function reasonLabel(row: PlannedAccess, sourceName: string | null) {
  if (row.reason === 'creator') return 'Creator';
  if (row.reason === 'copied') return sourceName ? `Copied from ${sourceName}` : 'Copied from the source project';
  if (row.reason === 'added') return 'Added';
  return `Automatic read-only access from the ${row.companyPermissionName ?? 'Company'} permission`;
}

export function CreateProjectDialog({
  creatorId,
  projectRoles,
  companyRoles,
  memberships,
  companyAssignments,
  onClose,
  onCreated,
  onAction,
}: {
  creatorId: string;
  projectRoles: RoleDraft[];
  companyRoles: RoleDraft[];
  memberships: Membership[];
  companyAssignments: CompanyAssignment[];
  onClose: () => void;
  onCreated: (project: Project) => void;
  /** Offer undo after the project is created. */
  onAction?: (label: string, undo: () => void) => void;
}) {
  const sources = [
    ...templates.map((template) => ({ id: template.id, label: template.name, kind: 'template' as const })),
    ...activeProjects().map((project) => ({ id: project.id, label: project.name, kind: 'project' as const })),
  ];
  const [name, setName] = useState('');
  const [sourceId, setSourceId] = useState(sources[0]?.id ?? '');
  const [keepPeople, setKeepPeople] = useState(true);
  const source = sources.find((item) => item.id === sourceId);
  const sourceProjectId = source?.kind === 'project' ? source.id : null;
  const planned = useMemo(
    () =>
      planProjectAccess({
        creatorId,
        sourceProjectId,
        keepPeople: !!sourceProjectId && keepPeople,
        memberships,
        companyRoles,
        companyAssignments,
        projectRoles,
      }),
    [creatorId, sourceProjectId, keepPeople, memberships, companyRoles, companyAssignments, projectRoles],
  );
  const [access, setAccess] = useState<PlannedAccess[] | null>(null);
  const rows = access ?? planned;
  const [adding, setAdding] = useState(false);
  const creatorHasRole = rows.some((row) => row.personId === creatorId);
  const deleted = new Set(recycledProjectIds());
  const liveProjects = recordsOf('Project').filter((project) => !deleted.has(String(project.id)));
  const nameProblem = !name.trim()
    ? 'Enter a project name.'
    : nameTaken(name, liveProjects.map((project) => String(project.name ?? '')))
      ? 'Project name already taken.'
      : null;
  const nameReady = !nameProblem;
  const createBlocked = nameProblem ?? undefined;
  const available = people.filter((person) => !rows.some((row) => row.personId === person.id));

  const resetAccess = () => setAccess(null);

  const create = () => {
    if (!nameReady) return;
    const id = `prj-${Date.now()}`;
    const template =
      source?.kind === 'template'
        ? templates.find((item) => item.id === source.id)
        : undefined;
    const sourceProject = source?.kind === 'project' ? projects.find((item) => item.id === source.id) : undefined;
    const started_from = template?.id ?? sourceProject?.id;
    const started_from_version = template?.current_version ?? sourceProject?.started_from_version;
    const project: Project = {
      id,
      name: name.trim(),
      logline: '',
      is_template: false,
      started_from,
      started_from_version,
      member_ids: rows.map((row) => row.personId),
      fps: sourceProject?.fps ?? 24,
      resolution: sourceProject?.resolution ?? { width: 1920, height: 1080 },
      start_date: new Date().toISOString().slice(0, 10),
      target_date: new Date().toISOString().slice(0, 10),
      created_by: creatorId,
      updated_by: creatorId,
    };
    const before = snapshotRoleStores();
    addSessionProject(project);
    setMemberships((list) => [
      ...list.filter((item) => item.projectId !== id),
      ...rows.map((row) => ({ personId: row.personId, projectId: id, roleId: row.roleId })),
    ]);
    onAction?.(`undo: create on ${project.name}`, () => restoreRoleStores(before));
    onCreated(project);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-canvas/70 p-4" role="presentation" onClick={onClose}>
      <div
        role="dialog"
        aria-label="Create project"
        className="flex max-h-[min(40rem,90vh)] w-full max-w-xl flex-col gap-3 overflow-hidden rounded-lg border border-line-strong bg-surface-raised p-4 text-fg shadow-lg"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 className="text-lg font-semibold">Create project</h2>
        <label className="flex flex-col gap-1">
          <span className="flex flex-wrap items-baseline gap-x-2 text-xs font-semibold uppercase tracking-wide text-fg-subtle">
            <span>Project name</span>
            {name.trim() && nameProblem ? <span className="font-normal normal-case tracking-normal text-danger">{nameProblem}</span> : null}
          </span>
          <input
            className={control}
            style={height}
            value={name}
            aria-label="Project name"
            aria-invalid={!!nameProblem && !!name.trim()}
            title={nameProblem ?? 'Project name'}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs font-semibold uppercase tracking-wide text-fg-subtle">Start from</span>
          <select
            className={control}
            style={height}
            aria-label="Start from"
            title="Start from a template or an existing project"
            value={sourceId}
            onChange={(event) => {
              setSourceId(event.target.value);
              resetAccess();
            }}
          >
            {sources.map((item) => (
              <option key={item.id} value={item.id}>
                {item.kind === 'template' ? `Template: ${item.label}` : item.label}
              </option>
            ))}
            <option value="">From scratch</option>
          </select>
        </label>
        {sourceProjectId && (
          <label className="flex items-start gap-2 text-sm" title="Copy the people and project permissions from the source project">
            <input
              type="checkbox"
              className="mt-0.5 size-3.5 accent-[var(--sgp-color-accent)]"
              checked={keepPeople}
              onChange={(event) => {
                setKeepPeople(event.target.checked);
                resetAccess();
              }}
            />
            <span>Keep the same people</span>
          </label>
        )}
        <section className="flex min-h-0 flex-1 flex-col gap-2 overflow-hidden">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-fg-subtle">People who will have access</h3>
            <button
              type="button"
              className="text-sm text-accent hover:underline"
              title="Add a person to this project before it is created"
              onClick={() => setAdding(true)}
            >
              + Add person
            </button>
          </div>
          <p className="text-sm text-fg-muted">
            This list shows everyone who will have access, including people who receive automatic read-only access. Change a
            permission or remove a person before you create the project.
          </p>
          {adding && (
            <select
              className={control}
              style={height}
              aria-label="Person to add"
              title="Person to add"
              defaultValue=""
              onChange={(event) => {
                const personId = event.target.value;
                if (!personId) return;
                setAccess([
                  ...rows,
                  {
                    personId,
                    roleId: projectRoles.find((role) => role.id === 'role-artist')?.id ?? adminRoleId(projectRoles),
                    reason: 'added',
                  },
                ]);
                setAdding(false);
              }}
            >
              <option value="">Pick a person…</option>
              {available.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.name}
                </option>
              ))}
            </select>
          )}
          <ul className="min-h-0 flex-1 overflow-auto rounded-md border border-line">
            {rows.map((row) => (
              <li key={row.personId} className="flex flex-wrap items-center gap-2 border-b border-line px-2 py-1.5 last:border-b-0">
                <span className="min-w-[8rem] flex-1 text-sm">{personName(row.personId)}</span>
                <select
                  className={control}
                  style={height}
                  aria-label={`Permission for ${personName(row.personId)}`}
                  title={`Permission for ${personName(row.personId)} on this project`}
                  value={row.roleId}
                  onChange={(event) =>
                    setAccess(rows.map((item) => (item.personId === row.personId ? { ...item, roleId: event.target.value } : item)))
                  }
                >
                  {projectRoles.map((role) => (
                    <option key={role.id} value={role.id}>
                      {role.name}
                    </option>
                  ))}
                </select>
                <span className="w-full text-xs text-fg-muted sm:w-auto sm:max-w-[14rem]">{reasonLabel(row, source?.kind === 'project' ? source.label : null)}</span>
                <button
                  type="button"
                  className="text-sm text-fg-muted hover:text-fg"
                  title={`Remove ${personName(row.personId)} from this project`}
                  onClick={() => setAccess(rows.filter((item) => item.personId !== row.personId))}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
          {!creatorHasRole && (
            <p className="text-sm text-fg">
              You have no role on this project. After you create it, you will not be able to open it.
            </p>
          )}
        </section>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            className="rounded-md border border-line-strong px-3 text-sm hover:bg-row-hover"
            style={height}
            title="Close without creating the project"
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            type="button"
            className="inline-flex items-center gap-1.5 rounded-md bg-accent px-3 text-sm font-medium text-fg-inverse hover:bg-accent-hover disabled:cursor-default disabled:opacity-50"
            style={height}
            disabled={!nameReady}
            title={createBlocked ?? 'Create the project with the people listed above'}
            onClick={create}
          >
            <Icon name="plus" size={14} />
            Create project
          </button>
        </div>
      </div>
    </div>
  );
}
