import {
  choiceLabel,
  choiceOptions,
  notes,
  tasks as allTasks,
  teams,
  versions,
  type Asset,
  type Note,
  type PipelineEvent,
  type StatusDisplay,
  type Task,
  type Version,
} from '@sgp/mock-data';
import { taskGroupFields, type GroupBucket } from './grouping';
import { placeholderThumb } from './color';
import type { Direction } from './directions';
import { Icon } from './Icon';
import { FrameGrab, formatDateTime, NoteCard } from './notes';
import { Avatar, PersonLink, personName } from './people';
import type { RecordSpec } from './RecordPage';
import { ChoicePill } from './StatusPill';
import { useRecordNav } from './recordNav';
import { savedFields, statusFieldIn, type ChoiceFieldDef, type FieldsOf } from './projectFields';
import { formatDate, viewsFor } from './tablePage';
import { linkName, taskBucket, TasksGantt, TodoSummary } from './TasksPage';

function addressLabel(id: string) {
  return teams.find((team) => team.id === id)?.name ?? personName(id);
}

const PROJECT_ID = 'prj01';

interface Ctx {
  direction: Direction;
  statusDisplay: StatusDisplay;
  /** Fields per table and project, with the session's schema edits. Absent: the saved configuration. */
  fieldsOf?: FieldsOf;
}

/** Statuses belong to each project, so a record's status reads through its own project's Status field. */
const statusOf = (ctx: Ctx, table: string, projectId: string | null) => statusFieldIn(ctx.fieldsOf ?? savedFields, table, projectId ?? PROJECT_ID);

function textBucket(key: string, label: string, sort: number | string = label): GroupBucket {
  return { key: key || 'none', label: label || 'None', detail: '', sort: label ? sort : '\uffff' };
}

function statusBucket(field: ChoiceFieldDef, code: string): GroupBucket {
  const order = choiceOptions(field).findIndex((item) => item.code === code);
  return { key: code || 'none', label: choiceLabel(field, code) || 'None', detail: '', sort: order < 0 ? 999 : order };
}

const pill = (ctx: Ctx, table: string, record: { status: string; project: string | null }) => (
  <ChoicePill field={statusOf(ctx, table, record.project)} code={record.status} pillStyle={ctx.direction.pillStyle} display={ctx.statusDisplay} />
);

function dependencyText(task: Task) {
  return (task.depends_on ?? [])
    .map((d) => {
      const pred = allTasks.find((t) => t.id === d.predecessor);
      return `${pred?.name ?? '?'} ${d.type}`;
    })
    .join(', ');
}

/** Top-level tasks, each followed by its sub-tasks. */
export function orderedTasks(list: Task[]) {
  return list.filter((t) => !t.parent_task).flatMap((t) => [t, ...list.filter((s) => s.parent_task === t.id)]);
}

/** A task's name, as a link to its detail page wherever links lead somewhere. */
function TaskNameLink({ task }: { task: Task }) {
  const nav = useRecordNav();
  if (!nav) return <span className="truncate">{task.name}</span>;
  return (
    <button
      type="button"
      className="min-w-0 truncate text-left text-accent hover:underline"
      title={`Open ${task.name}`}
      onClick={(event) => {
        event.stopPropagation();
        nav.openRecord('Task', task.id);
      }}
      onDoubleClick={(event) => event.stopPropagation()}
    >
      {task.name}
    </button>
  );
}

export function taskSpec(list: Task[], ctx: Ctx, opts: { showLink?: boolean } = {}): RecordSpec<Task> {
  const rows = orderedTasks(list);
  const name = (t: Task) => (
    <span className={`flex min-w-0 items-center gap-1.5 ${t.parent_task ? 'pl-4 text-fg-muted' : ''}`}>
      {t.parent_task && <Icon name="corner-down-right" size={12} className="shrink-0 text-fg-subtle" />}
      <TaskNameLink task={t} />
    </span>
  );
  return {
    icon: 'square-check',
    table: 'Task',
    noun: 'task',
    plural: 'tasks',
    rows,
    rowId: (t) => t.id,
    views: viewsFor('Task', PROJECT_ID),
    defaultView: 'table',
    addLabel: 'Task',
    columns: [
      { key: 'name', label: 'Task', width: 'minmax(12rem, 1.4fr)', render: name },
      ...(opts.showLink
        ? [{ key: 'link', label: 'Link', width: '7rem', render: (t: Task) => <span className="font-medium text-accent">{linkName(t)}</span>, sortValue: (t: Task) => linkName(t) }]
        : []),
      { key: 'assignee', label: 'Assigned to', width: '10rem', render: (t) => <PersonLink personId={t.assigned_to} />, sortValue: (t) => personName(t.assigned_to) },
      { key: 'status', label: 'Status', width: ctx.statusDisplay === 'long' ? '8.5rem' : '5rem', render: (t) => pill(ctx, 'Task', t) },
      { key: 'start', label: 'Start', width: '7rem', render: (t) => formatDate(t.start_date), sortValue: (t) => t.start_date },
      { key: 'due', label: 'Due', width: '7rem', render: (t) => formatDate(t.due_date), sortValue: (t) => t.due_date },
      { key: 'deps', label: 'Depends on', width: '7rem', render: (t) => <span className="text-xs text-fg-muted">{dependencyText(t) || '-'}</span>, sortValue: (t) => dependencyText(t) },
      {
        key: 'bid',
        label: 'Bid',
        width: '5rem',
        align: 'end',
        render: (t) => <span className="font-mono text-xs tabular-nums">{t.bid_days}d</span>,
        sortValue: (t) => t.bid_days,
        sum: (t) => (t.parent_task ? 0 : t.bid_days),
        sumFormat: (n) => `${n}d`,
      },
      {
        key: 'logged',
        label: 'Time logged',
        width: '6rem',
        align: 'end',
        render: (t) => <span className="font-mono text-xs tabular-nums">{t.logged_days}d</span>,
        sortValue: (t) => t.logged_days,
        sum: (t) => (t.parent_task ? 0 : t.logged_days),
        sumFormat: (n) => `${n}d`,
      },
      { key: 'todos', label: 'To do', width: '8rem', render: (t) => <TodoSummary task={t} />, sortValue: (t) => t.todos.filter((todo) => !todo.done).length },
    ],
    card: {
      columns: 3,
      media: (t) => linkName(t),
      title: (t) => (
        <span className="flex min-w-0 items-center gap-1.5">
          {t.parent_task && <Icon name="corner-down-right" size={12} className="shrink-0 text-fg-subtle" />}
          <span className="text-accent">{linkName(t)}</span> <span className="truncate">{t.name}</span>
        </span>
      ),
      status: (t) => pill(ctx, 'Task', t),
      fields: [
        { label: 'Assigned to', render: (t) => <PersonLink personId={t.assigned_to} /> },
        { label: 'Start', render: (t) => formatDate(t.start_date) },
        { label: 'Due', render: (t) => formatDate(t.due_date) },
        { label: 'Depends on', render: (t) => dependencyText(t) || '-' },
        { label: 'To do', render: (t) => <TodoSummary task={t} /> },
      ],
    },
    thumb: {
      media: (t) => linkName(t),
      caption: (t) => (
        <>
          <span className="truncate">
            <span className="text-accent">{linkName(t)}</span> {t.name}
          </span>
          <span className="ml-auto shrink-0">{pill({ ...ctx, statusDisplay: 'icon' }, 'Task', t)}</span>
        </>
      ),
      badge: (t) => `${t.bid_days}d`,
    },
    group: {
      statusField: statusOf(ctx, 'Task', list[0]?.project ?? null),
      fields: taskGroupFields('Link', PROJECT_ID).filter((field) => opts.showLink || field.api_name !== 'link'),
      value: (task, field) => taskBucket(task, field, ctx.statusDisplay, (ctx.fieldsOf ?? savedFields)('Task', task.project)),
    },
    gantt: {
      zoom: 19,
      render: (zoom, grouping, onColumnContextMenu) => (
        <TasksGantt
          direction={ctx.direction}
          statusDisplay={ctx.statusDisplay}
          zoom={zoom}
          taskList={list}
          levels={grouping}
          onColumnContextMenu={
            onColumnContextMenu
              ? (event, column) => onColumnContextMenu(event, { key: column.api_name, label: column.label })
              : undefined
          }
        />
      ),
    },
  };
}

export function versionSpec(list: Version[], ctx: Ctx): RecordSpec<Version> {
  const taskName = (v: Version) => allTasks.find((t) => t.id === v.task)?.name ?? '';
  return {
    icon: 'square-play',
    table: 'Version',
    noun: 'version',
    plural: 'versions',
    rows: list,
    rowId: (v) => v.id,
    views: viewsFor('Version', PROJECT_ID),
    defaultView: 'thumb',
    addLabel: 'Version',
    columns: [
      { key: 'name', label: 'Version', width: 'minmax(13rem, 1fr)', render: (v) => <span className="font-mono text-xs text-accent">{v.name}</span> },
      { key: 'task', label: 'Task', width: '7rem', render: taskName, sortValue: taskName },
      { key: 'created_by', label: 'Created by', width: '10rem', render: (v) => <PersonLink personId={v.created_by} />, sortValue: (v) => personName(v.created_by) },
      { key: 'status', label: 'Status', width: ctx.statusDisplay === 'long' ? '8.5rem' : '5rem', render: (v) => pill(ctx, 'Version', v) },
      { key: 'submitted', label: 'Submitted', width: '8.5rem', render: (v) => formatDateTime(v.submitted_at), sortValue: (v) => v.submitted_at },
      { key: 'desc', label: 'Description', width: 'minmax(12rem, 1fr)', render: (v) => <span className="truncate text-fg-muted">{v.description}</span>, sortValue: (v) => v.description },
    ],
    card: {
      columns: 3,
      media: (v) => v.name,
      title: (v) => <span className="font-mono text-xs text-accent">{v.name}</span>,
      status: (v) => pill(ctx, 'Version', v),
      fields: [
        { label: 'Task', render: taskName },
        { label: 'Created by', render: (v) => <PersonLink personId={v.created_by} /> },
        { label: 'Submitted', render: (v) => formatDateTime(v.submitted_at) },
        { label: 'Description', render: (v) => <span className="truncate">{v.description}</span> },
      ],
    },
    thumb: {
      media: (v) => v.name,
      caption: (v) => (
        <>
          <span className="truncate font-mono text-xs text-accent">{v.name}</span>
          <span className="ml-auto shrink-0">{pill({ ...ctx, statusDisplay: 'icon' }, 'Version', v)}</span>
        </>
      ),
      badge: (v) => `${v.frame_out - v.frame_in + 1}f`,
    },
    group: {
      statusField: statusOf(ctx, 'Version', list[0]?.project ?? null),
      fields: [
        { api_name: 'status', label: 'Status' },
        { api_name: 'task', label: 'Task' },
        { api_name: 'created_by', label: 'Created by' },
        { api_name: 'submitted_at', label: 'Submitted' },
      ],
      value: (version, field) => {
        if (field === 'status') return statusBucket(statusOf(ctx, 'Version', version.project), version.status);
        if (field === 'task') return textBucket(version.task, taskName(version));
        if (field === 'created_by') return textBucket(version.created_by, personName(version.created_by));
        return textBucket(version.submitted_at.slice(0, 10), formatDateTime(version.submitted_at), version.submitted_at);
      },
    },
  };
}

export function noteSpec(
  threads: Note[],
  ctx: Ctx,
  opts: { onAdd?: () => void; onOpen?: (note: Note) => void } = {},
): RecordSpec<Note> {
  const repliesOf = (n: Note) => notes.filter((r) => r.reply_to === n.id);
  const versionCode = (n: Note) => versions.find((v) => v.id === n.version)?.name ?? '';
  return {
    icon: 'message-square',
    table: 'Note',
    noun: 'note',
    plural: 'notes',
    rows: threads,
    rowId: (n) => n.id,
    views: viewsFor('Note', PROJECT_ID),
    defaultView: 'card',
    addLabel: 'Note',
    onAdd: opts.onAdd,
    onOpen: opts.onOpen,
    columns: [
      {
        key: 'name',
        label: 'Note',
        width: 'minmax(16rem, 1.5fr)',
        render: (n) =>
          opts.onOpen ? (
            <button className="truncate text-left text-accent hover:underline" onClick={() => opts.onOpen!(n)}>
              {n.name}
            </button>
          ) : (
            <span className="truncate">{n.name}</span>
          ),
      },
      { key: 'regarding', label: 'Regarding', width: '11rem', render: (n) => <span className="truncate font-mono text-xs text-accent">{versionCode(n)}</span>, sortValue: (n) => versionCode(n) },
      { key: 'from', label: 'From', width: '9rem', render: (n) => <PersonLink personId={n.author} />, sortValue: (n) => personName(n.author) },
      { key: 'to', label: 'To', width: '9rem', render: (n) => <span className="truncate">{n.to.map(addressLabel).join(', ')}</span>, sortValue: (n) => n.to.map(addressLabel).join(', ') },
      { key: 'status', label: 'Status', width: '6rem', render: (n) => pill(ctx, 'Note', n) },
      { key: 'created', label: 'Created', width: '8.5rem', render: (n) => formatDateTime(n.created_at), sortValue: (n) => n.created_at },
      { key: 'frame', label: 'Frame', width: '4.5rem', align: 'end', render: (n) => <span className="font-mono text-xs tabular-nums">{n.frame ?? '-'}</span> },
      { key: 'replies', label: 'Replies', width: '4.5rem', align: 'end', render: (n) => repliesOf(n).length, sum: (n) => repliesOf(n).length, sortValue: (n) => repliesOf(n).length },
    ],
    card: {
      columns: 1,
      render: (n) => (
        <NoteCard note={n} replies={repliesOf(n)} direction={ctx.direction} onOpen={opts.onOpen ? () => opts.onOpen!(n) : undefined} />
      ),
    },
    thumb: {
      media: (n) => versionCode(n),
      caption: (n) => (
        <>
          <span className="truncate text-sm">{personName(n.author)}</span>
          <span className="ml-auto shrink-0">{pill({ ...ctx, statusDisplay: 'icon' }, 'Note', n)}</span>
        </>
      ),
      badge: (n) => (n.frame !== undefined ? `Frame ${n.frame}` : 'Note'),
    },
    group: {
      statusField: statusOf(ctx, 'Note', threads[0]?.project ?? null),
      fields: [
        { api_name: 'status', label: 'Status' },
        { api_name: 'author', label: 'From' },
        { api_name: 'to', label: 'To' },
        { api_name: 'created_at', label: 'Created' },
      ],
      value: (note, field) => {
        if (field === 'status') return statusBucket(statusOf(ctx, 'Note', note.project), note.status);
        if (field === 'author') return textBucket(note.author, personName(note.author));
        if (field === 'to') {
          const label = note.to.map(addressLabel).join(', ');
          return textBucket(note.to.join(','), label);
        }
        return textBucket(note.created_at.slice(0, 10), formatDateTime(note.created_at), note.created_at);
      },
    },
  };
}

const KIND_ICON: Record<string, string> = { create: 'plus', update: 'pencil', delete: 'trash', config: 'settings', login: 'log-in' };

function ActivityItem({ event }: { event: PipelineEvent }) {
  const version = event.table === 'Version' ? versions.find((v) => v.id === event.record) : undefined;
  const note = event.table === 'Note' ? notes.find((n) => n.id === event.record) : undefined;
  const noteVersion = note ? versions.find((v) => v.id === note.version) : undefined;
  return (
    <article className="flex gap-3">
      <Avatar personId={event.who} size="md" />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <header className="flex items-center gap-2 text-sm">
          <Icon name={KIND_ICON[event.kind] ?? 'activity'} size={12} className="shrink-0 text-fg-subtle" />
          <span className="truncate">{event.name}</span>
          <span className="ml-auto shrink-0 text-xs text-fg-subtle">{formatDateTime(event.at)}</span>
        </header>
        {version && event.kind === 'create' && (
          <div className="flex items-center gap-3 rounded-lg border border-line bg-surface p-2">
            <span
              className="flex aspect-video w-32 shrink-0 items-center justify-center rounded-sm"
              style={{ background: placeholderThumb(version.name) }}
            >
              <Icon name="play" size={16} className="text-on-media/80" />
            </span>
            <span className="flex min-w-0 flex-col gap-1 text-sm">
              <span className="font-mono text-xs text-accent">{version.name}</span>
              <span className="text-fg-muted">{version.description}</span>
            </span>
          </div>
        )}
        {note && noteVersion && (
          <div className="flex items-center gap-3 rounded-lg border border-line bg-surface-raised p-2 text-md">
            {note.frame !== undefined && <FrameGrab seed={noteVersion.name} markup={note.has_markup} />}
            <span className="min-w-0">{note.name}</span>
          </div>
        )}
      </div>
    </article>
  );
}

/** Activity: a page on the Event table, filtered to one record and everything linked to it. */
export function activitySpec(list: PipelineEvent[]): RecordSpec<PipelineEvent> {
  return {
    icon: 'activity',
    table: 'Event',
    noun: 'event',
    plural: 'events',
    rows: list,
    rowId: (e) => String(e.id),
    views: viewsFor('Event', null),
    defaultView: 'table',
    columns: [
      { key: 'at', label: 'When', width: '13.5rem', render: (e) => <span className="tabular-nums">{formatDateTime(e.at)}</span> },
      { key: 'who', label: 'Who', width: '10rem', render: (e) => <PersonLink personId={e.who} />, sortValue: (e) => personName(e.who) },
      { key: 'kind', label: 'Kind', width: '5.5rem', render: (e) => <span className="capitalize text-fg-muted">{e.kind}</span> },
      { key: 'what', label: 'What happened', width: 'minmax(20rem, 1fr)', render: (e) => <span className="truncate">{e.name}</span>, sortValue: (e) => e.name },
      { key: 'id', label: 'Event', width: '5.5rem', align: 'end', render: (e) => <span className="font-mono text-xs text-fg-subtle">#{e.id}</span> },
    ],
    card: { columns: 1, render: (e) => <ActivityItem event={e} /> },
    thumb: {
      media: (e) => e.record,
      caption: (e) => <span className="truncate text-xs">{e.name}</span>,
      badge: (e) => e.table,
    },
    group: {
      fields: [
        { api_name: 'kind', label: 'Kind' },
        { api_name: 'who', label: 'Who' },
        { api_name: 'table', label: 'Table' },
      ],
      value: (event, field) => {
        if (field === 'kind') return textBucket(event.kind, event.kind);
        if (field === 'who') return textBucket(event.who, personName(event.who));
        return textBucket(event.table, event.table);
      },
    },
  };
}

export function assetSpec(list: Asset[], ctx: Ctx): RecordSpec<Asset> {
  return {
    icon: 'box',
    table: 'Asset',
    noun: 'asset',
    plural: 'assets',
    rows: list,
    rowId: (a) => a.id,
    views: viewsFor('Asset', PROJECT_ID),
    defaultView: 'card',
    addLabel: 'Asset',
    columns: [
      { key: 'name', label: 'Asset', width: 'minmax(12rem, 1fr)', render: (a) => <span className="font-medium">{a.name}</span> },
      { key: 'code', label: 'Code', width: '9rem', render: (a) => <span className="font-mono text-xs">{a.code}</span> },
      { key: 'type', label: 'Type', width: '6rem', render: (a) => <span className="capitalize">{a.type}</span> },
      { key: 'status', label: 'Status', width: '8.5rem', render: (a) => pill(ctx, 'Asset', a) },
    ],
    card: {
      columns: 3,
      media: (a) => a.code,
      title: (a) => a.name,
      status: (a) => pill(ctx, 'Asset', a),
      fields: [
        { label: 'Code', render: (a) => <span className="font-mono text-xs">{a.code}</span> },
        { label: 'Type', render: (a) => <span className="capitalize">{a.type}</span> },
      ],
    },
    thumb: {
      media: (a) => a.code,
      caption: (a) => (
        <>
          <span className="truncate">{a.name}</span>
          <span className="ml-auto shrink-0">{pill({ ...ctx, statusDisplay: 'icon' }, 'Asset', a)}</span>
        </>
      ),
    },
    group: {
      statusField: statusOf(ctx, 'Asset', list[0]?.project ?? null),
      fields: [
        { api_name: 'type', label: 'Type' },
        { api_name: 'status', label: 'Status' },
      ],
      value: (asset, field) => {
        if (field === 'status') return statusBucket(statusOf(ctx, 'Asset', asset.project), asset.status);
        return textBucket(asset.type, asset.type);
      },
    },
    gantt: {
      separate: true,
      zoom: 30,
      taskFields: taskGroupFields('Asset', PROJECT_ID),
      render: (zoom, grouping, onColumnContextMenu) => (
        <TasksGantt
          direction={ctx.direction}
          statusDisplay={ctx.statusDisplay}
          zoom={zoom}
          taskList={allTasks.filter((task) => task.link_table === 'Asset' && list.some((asset) => asset.id === task.link))}
          levels={grouping}
          onColumnContextMenu={
            onColumnContextMenu
              ? (event, column) => onColumnContextMenu(event, { key: column.api_name, label: column.label })
              : undefined
          }
        />
      ),
    },
  };
}

export function publishSpec(): RecordSpec<never> {
  return {
    icon: 'package',
    noun: 'publish',
    plural: 'publishes',
    rows: [],
    rowId: () => '',
    views: ['table', 'card', 'thumb', 'kanban'],
    defaultView: 'table',
    emptyMessage: 'No publishes yet. Files appear here when artists submit work from their sandbox into the pipeline.',
    columns: [],
    card: {},
    thumb: { media: () => '', caption: () => null },
  };
}
