import { isRestricted, leavesOut, shownRecord } from './hiddenFields';
import { people, projects, type StatusDisplay } from '@sgp/mock-data';
import { useContext, useState, type ReactNode } from 'react';
import { ProjectFieldsContext } from './projectFields';
import { Breadcrumbs, type Breadcrumb } from './Breadcrumbs';
import { directions, type Direction } from './directions';
import { Icon } from './Icon';
import { Avatar } from './people';
import { DetailFrame } from './DetailFrame';
import { RecordInfo } from './RecordDetail';
import { useTabHost } from './tabHost';
import {
  type CompanyAssignment,
  type Membership,
  type RoleDraft,
} from './roles';
import { getCompanyAssignments, getCompanyRoles, getMemberships, getProjectRoles, getSessionProjects } from './roleStore';
import { HeaderButton } from './detailParts';

const defaultDirection = directions[1]!;

export interface UserProjectPermission {
  projectId: string;
  projectName: string;
  permissionName: string;
}

/** How the user was opened from Permissions — drives breadcrumbs and prev/next peers. */
export interface PersonViewContext {
  personId: string;
  /**
   * Ordered peers to cycle; wrap when more than one.
   * For a project permission this is every assignment row under that permission
   * (same order as People by project), so the same person can appear more than once.
   */
  peerIds: string[];
  /** Index into peerIds for the open slot (needed when the same person appears twice). */
  peerIndex: number;
  tab: 'project' | 'company' | 'people' | 'apiUsers';
  permissionId?: string;
  permissionName?: string;
}

export type UserBreadcrumb = Breadcrumb;

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-xs text-fg-subtle">{label}</dt>
      <dd className="flex min-w-0 flex-wrap items-center gap-1.5 text-md">{children}</dd>
    </div>
  );
}

export function resolveUserPermissions(
  personId: string,
  opts?: {
    memberships?: Membership[];
    companyAssignments?: CompanyAssignment[];
    projectRoles?: RoleDraft[];
    companyRoles?: RoleDraft[];
  },
): { companyPermission: string; projectPermissions: UserProjectPermission[] } {
  const memberships = opts?.memberships ?? getMemberships();
  const companyAssignments = opts?.companyAssignments ?? getCompanyAssignments();
  const projectRoles = opts?.projectRoles ?? getProjectRoles();
  const companyRoles = opts?.companyRoles ?? getCompanyRoles();
  const companyRoleId = companyAssignments.find((item) => item.personId === personId)?.roleId;
  const companyPermission = companyRoles.find((role) => role.id === companyRoleId)?.name ?? 'Default';
  const projectPermissions = memberships
    .filter((item) => item.personId === personId)
    .map((item) => ({
      projectId: item.projectId,
      projectName:
        [...projects, ...getSessionProjects()].find((project) => project.id === item.projectId)?.name ?? item.projectId,
      permissionName: projectRoles.find((role) => role.id === item.roleId)?.name ?? item.roleId,
    }));
  return { companyPermission, projectPermissions };
}

export function PersonDetail({
  personId,
  breadcrumbs,
  peerIds,
  peerIndex: peerIndexProp,
  onBack,
  onNavigate,
  direction = defaultDirection,
  statusDisplay = 'long',
  memberships,
  companyAssignments,
  projectRoles,
  companyRoles,
  /** Home is the current person's page from the left nav (no peer cycling). */
  home = false,
}: {
  personId: string;
  breadcrumbs: UserBreadcrumb[];
  /** Peers in the current selection (e.g. every Artist assignment). */
  peerIds: string[];
  /** Which slot in peerIds is open (same person may appear more than once). */
  peerIndex: number;
  onBack?: () => void;
  onNavigate?: (personId: string, peerIndex: number) => void;
  direction?: Direction;
  statusDisplay?: StatusDisplay;
  memberships?: Membership[];
  companyAssignments?: CompanyAssignment[];
  projectRoles?: RoleDraft[];
  companyRoles?: RoleDraft[];
  home?: boolean;
}) {
  const person = people.find((item) => item.id === personId);
  const { companyPermission, projectPermissions } = resolveUserPermissions(personId, {
    memberships,
    companyAssignments,
    projectRoles,
    companyRoles,
  });
  const host = useTabHost();
  // Home and a person's page open on their first tab.
  const [tab, setTab] = useState<string | undefined>(undefined);
  const peers = peerIds.length ? peerIds : [personId];
  const peerCount = peers.length;
  const peerIndex = Math.min(Math.max(0, peerIndexProp), Math.max(0, peerCount - 1));
  const canCycle = !home && peerCount > 1;
  const cycle = (delta: number) => {
    if (!canCycle || !onNavigate) return;
    const next = (peerIndex + delta + peerCount) % peerCount;
    onNavigate(peers[next]!, next);
  };
  const ctx = { direction, statusDisplay, fieldsOf: useContext(ProjectFieldsContext) };

  const found = host.recordsOf('Person').find((item) => item.id === personId);
  // The Company permission decides which of a person's fields show. The ones it hides are left out.
  const record = found && shownRecord('Person', found);
  const shows = (code: string) => !!record && !isRestricted(record, code);

  if (!person || !record) {
    return (
      <div className="flex flex-1 flex-col gap-3 p-4">
        <p className="text-sm text-fg-muted">{home ? 'Home is unavailable.' : 'User not found.'}</p>
        {onBack && (
          <button
            type="button"
            className="text-sm text-accent hover:underline"
            title={home ? 'Go back' : 'Back to Permissions'}
            onClick={onBack}
          >
            {home ? 'Go back' : 'Back to Permissions'}
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      className="relative flex min-h-0 min-w-0 flex-1 flex-col bg-surface"
      role="region"
      aria-label={home ? 'Home' : `${person.name} detail`}
    >
      <DetailFrame
        home={home ? personId : undefined}
        table="Person"
        record={record}
        projectId={null}
        direction={direction}
        tab={tab}
        onTab={setTab}
        info={(item, menu, onSaveHidden) => (
          <RecordInfo
            key={item.id}
            table="Person"
            record={record}
            fields={host.fieldsOf('Person', null).filter((field) => !leavesOut('Person', null, field))}
            ctx={ctx}
            name={person.name}
            edit={null}
            menu={menu}
            savedHidden={!!item.showHidden}
            onSaveHidden={onSaveHidden}
          />
        )}
        card={
          <>
        <Breadcrumbs crumbs={breadcrumbs} />

        <div className="flex gap-4">
          <div className="flex size-24 shrink-0 items-center justify-center rounded-md border border-line bg-accent-subtle">
            <Avatar personId={person.id} size="md" />
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <div className="flex items-center gap-3">
              {!home && (
                <button
                  type="button"
                  className="flex size-7 items-center justify-center rounded-md text-fg-muted hover:bg-row-hover hover:text-fg disabled:opacity-40"
                  aria-label="Previous user in this selection"
                  title={
                    canCycle
                      ? `Previous user in this selection (${peerIndex + 1} of ${peerCount}). Continues from the end.`
                      : 'Previous user is unavailable: this selection has only one user.'
                  }
                  disabled={!canCycle}
                  onClick={() => cycle(-1)}
                >
                  <Icon name="chevron-left" />
                </button>
              )}
              <h1 className="text-2xl font-semibold">{person.name}</h1>
              {!home && (
                <>
                  <button
                    type="button"
                    className="flex size-7 items-center justify-center rounded-md text-fg-muted hover:bg-row-hover hover:text-fg disabled:opacity-40"
                    aria-label="Next user in this selection"
                    title={
                      canCycle
                        ? `Next user in this selection (${peerIndex + 1} of ${peerCount}). Continues from the start.`
                        : 'Next user is unavailable: this selection has only one user.'
                    }
                    disabled={!canCycle}
                    onClick={() => cycle(1)}
                  >
                    <Icon name="chevron-right" />
                  </button>
                  <span
                    className="text-sm text-fg-muted tabular-nums"
                    title={`${peerIndex + 1} of ${peerCount} in this selection`}
                  >
                    {peerIndex + 1} of {peerCount}
                  </span>
                </>
              )}
              <span className="ml-auto flex items-center gap-2">
                <HeaderButton icon="mail">Email</HeaderButton>
                <HeaderButton icon="bell">Follow</HeaderButton>
              </span>
            </div>
            {shows('email') && <div className="text-sm text-fg-muted">{person.email}</div>}
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3 lg:grid-cols-4">
              {shows('day_rate') && (
                <Field label="Day rate">
                  {person.day_rate != null ? (
                    <span className="font-mono text-sm tabular-nums">${person.day_rate}</span>
                  ) : (
                    <span className="text-fg-subtle">—</span>
                  )}
                </Field>
              )}
              {shows('company_permission') && (
                <Field label="Company permission">
                  <span className="rounded-md border border-line bg-surface-raised px-1.5 text-sm" title="One company permission per person">
                    {companyPermission}
                  </span>
                </Field>
              )}
              {shows('project_permissions') && (
                <Field label="Project permissions">
                  {projectPermissions.length === 0 ? (
                    <span className="text-fg-subtle">None</span>
                  ) : (
                    projectPermissions.map((item) => (
                      <span
                        key={item.projectId}
                        className="rounded-md border border-line bg-surface-raised px-1.5 text-sm"
                        title={`${item.permissionName} on ${item.projectName}`}
                      >
                        {item.projectName}: {item.permissionName}
                      </span>
                    ))
                  )}
                </Field>
              )}
            </dl>
          </div>
        </div>

          </>
        }
      />
    </div>
  );
}
