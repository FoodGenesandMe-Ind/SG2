import {
  events,
  noteAddressesPerson,
  notes,
  people,
  projects,
  tasks,
  type GroupLevel,
  type Note,
  type StatusDisplay,
  type Task,
} from '@sgp/mock-data';
import { useContext, useState, type ReactNode } from 'react';
import { ProjectFieldsContext } from './projectFields';
import { Breadcrumbs, type Breadcrumb } from './Breadcrumbs';
import { directions, type Direction } from './directions';
import { Icon } from './Icon';
import { Avatar } from './people';
import { RecordPage, type DetailTabMenu, type RecordSpec } from './RecordPage';
import { activitySpec, noteSpec, taskSpec } from './recordSpecs';
import {
  projectName,
  type CompanyAssignment,
  type Membership,
  type RoleDraft,
} from './roles';
import { getCompanyAssignments, getCompanyRoles, getMemberships, getProjectRoles, getSessionProjects } from './roleStore';
import { formatDate, viewsFor } from './tablePage';
import { DetailTabs, HeaderButton } from './detailParts';

const defaultDirection = directions[1]!;

export type UserTab = 'activity' | 'tasks' | 'notes' | 'timecards';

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

interface TimecardRow {
  id: string;
  date: string;
  projectId: string;
  taskName: string;
  hours: number;
  status: 'draft' | 'submitted' | 'approved';
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-xs text-fg-subtle">{label}</dt>
      <dd className="flex min-w-0 flex-wrap items-center gap-1.5 text-md">{children}</dd>
    </div>
  );
}

function userData(personId: string) {
  const personTasks = tasks.filter((task) => task.assigned_to === personId);
  const taskIds = new Set(personTasks.map((task) => task.id));
  const personNotes = notes.filter((note) => note.author === personId || noteAddressesPerson(note, personId));
  const threads = personNotes.filter((note) => !note.reply_to).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const activity = events.filter((event) => event.who === personId).sort((a, b) => b.id - a.id);
  const timecards: TimecardRow[] = personTasks
    .filter((task) => task.logged_days > 0)
    .map((task) => ({
      id: `tc-${task.id}`,
      date: task.due_date,
      projectId: task.project,
      taskName: task.name,
      hours: Math.round(task.logged_days * 8 * 10) / 10,
      status: task.status === 'apr' ? 'approved' : task.status === 'ip' ? 'submitted' : 'draft',
    }));
  return { personTasks, threads, activity, timecards, taskIds };
}

function timecardSpec(rows: TimecardRow[]): RecordSpec<TimecardRow> {
  return {
    icon: 'clock',
    noun: 'timecard',
    plural: 'timecards',
    rows,
    rowId: (row) => row.id,
    views: viewsFor('Task', 'prj01'),
    defaultView: 'table',
    addLabel: 'Timecard',
    columns: [
      { key: 'date', label: 'Date', width: '7rem', render: (row) => formatDate(row.date), sortValue: (row) => row.date },
      {
        key: 'project',
        label: 'Project',
        width: 'minmax(10rem, 1fr)',
        render: (row) => projectName(row.projectId),
        sortValue: (row) => projectName(row.projectId),
      },
      { key: 'task', label: 'Task', width: 'minmax(12rem, 1.2fr)', render: (row) => <span className="truncate">{row.taskName}</span> },
      {
        key: 'hours',
        label: 'Hours',
        width: '5rem',
        align: 'end',
        render: (row) => <span className="font-mono text-xs tabular-nums">{row.hours}</span>,
        sortValue: (row) => row.hours,
        sum: (row) => row.hours,
        sumFormat: (n) => `${n}h`,
      },
      {
        key: 'status',
        label: 'Status',
        width: '7rem',
        render: (row) => <span className="capitalize text-fg-muted">{row.status}</span>,
      },
    ],
    card: {
      columns: 2,
      title: (row) => row.taskName,
      fields: [
        { label: 'Project', render: (row) => projectName(row.projectId) },
        { label: 'Hours', render: (row) => `${row.hours}h` },
        { label: 'Status', render: (row) => row.status },
      ],
    },
    thumb: {
      media: (row) => `${row.hours}h`,
      caption: (row) => <span className="truncate text-xs">{row.taskName}</span>,
      badge: (row) => row.status,
    },
    group: {
      fields: [
        { api_name: 'project', label: 'Project' },
        { api_name: 'status', label: 'Status' },
        { api_name: 'date', label: 'Date' },
      ],
      value: (row, field) => {
        if (field === 'project') {
          const name = projectName(row.projectId);
          return { key: row.projectId, label: name, detail: '', sort: name };
        }
        if (field === 'status') return { key: row.status, label: row.status, detail: '', sort: row.status };
        return { key: row.date, label: formatDate(row.date), detail: '', sort: row.date };
      },
    },
  };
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
  tabMenu,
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
  tabMenu?: Omit<DetailTabMenu, 'name' | 'projectId'>;
}) {
  const person = people.find((item) => item.id === personId);
  const data = userData(personId);
  const { companyPermission, projectPermissions } = resolveUserPermissions(personId, {
    memberships,
    companyAssignments,
    projectRoles,
    companyRoles,
  });
  const [tab, setTab] = useState<UserTab>(home ? 'notes' : 'activity');
  const [groupings, setGroupings] = useState<Partial<Record<UserTab, GroupLevel[]>>>({});
  const groupingFor = (id: UserTab) => groupings[id] ?? [];
  const setGroupingFor = (id: UserTab) => (levels: GroupLevel[]) => setGroupings((all) => ({ ...all, [id]: levels }));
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

  const tabs: Array<{ id: UserTab; label: string; count?: number }> = home
    ? [
        { id: 'notes', label: 'Notes', count: data.threads.length },
        { id: 'tasks', label: 'Tasks', count: data.personTasks.filter((task) => !task.parent_task).length },
        { id: 'timecards', label: 'Timecards', count: data.timecards.length },
        { id: 'activity', label: 'Events', count: data.activity.length },
      ]
    : [
        { id: 'activity', label: 'Events', count: data.activity.length },
        { id: 'tasks', label: 'Tasks', count: data.personTasks.filter((task) => !task.parent_task).length },
        { id: 'notes', label: 'Notes', count: data.threads.length },
        { id: 'timecards', label: 'Timecards', count: data.timecards.length },
      ];

  if (!person) {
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
      <div className="flex shrink-0 flex-col gap-3 border-b border-line px-4 pt-3">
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
            <div className="text-sm text-fg-muted">{person.email}</div>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3 lg:grid-cols-4">
              <Field label="Day rate">
                {person.day_rate != null ? (
                  <span className="font-mono text-sm tabular-nums">${person.day_rate}</span>
                ) : (
                  <span className="text-fg-subtle">—</span>
                )}
              </Field>
              <Field label="Company permission">
                <span className="rounded-md border border-line bg-surface-raised px-1.5 text-sm" title="One company permission per person">
                  {companyPermission}
                </span>
              </Field>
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
            </dl>
          </div>
        </div>

        <DetailTabs tabs={tabs} tab={tab} onTab={setTab} />
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-auto">
        {tab === 'activity' && (
          <RecordPage
            spec={activitySpec(data.activity)}
            direction={direction}
            grouping={groupingFor('activity')}
            onGrouping={setGroupingFor('activity')}
            groupNote="Events for this user. Grouping stays as you switch this tab's views."
            tabMenu={tabMenu ? { ...tabMenu, name: 'Events' } : undefined}
          />
        )}
        {tab === 'tasks' && (
          <RecordPage
            spec={{ ...taskSpec(data.personTasks as Task[], ctx, { showLink: true }), defaultView: 'table' }}
            direction={direction}
            grouping={groupingFor('tasks')}
            onGrouping={setGroupingFor('tasks')}
            groupNote="Tasks assigned to this user. Grouping stays when you switch views."
            tabMenu={tabMenu ? { ...tabMenu, name: 'Tasks' } : undefined}
          />
        )}
        {tab === 'notes' && (
          <RecordPage
            spec={noteSpec(data.threads as Note[], ctx)}
            direction={direction}
            grouping={groupingFor('notes')}
            onGrouping={setGroupingFor('notes')}
            groupNote="Notes from or to this user. Grouping stays as you switch this tab's views."
            tabMenu={tabMenu ? { ...tabMenu, name: 'Notes' } : undefined}
          />
        )}
        {tab === 'timecards' && (
          <RecordPage
            spec={timecardSpec(data.timecards)}
            direction={direction}
            grouping={groupingFor('timecards')}
            onGrouping={setGroupingFor('timecards')}
            groupNote="Timecard rows inferred from time logged on this user's tasks (pitch)."
            tabMenu={tabMenu ? { ...tabMenu, name: 'Timecards' } : undefined}
          />
        )}
      </div>
    </div>
  );
}
