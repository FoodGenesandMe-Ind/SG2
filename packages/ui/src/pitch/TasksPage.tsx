import {
  assets,
  flattenFilters,
  pages,
  projects,
  shots,
  choiceLabel,
  choiceOf,
  choiceOptions,
  tasks,
  resolveTableConfig,
  type EffectiveField,
  type GroupLevel,
  type StatusDisplay,
  type TablePage,
  type Task,
} from '@sgp/mock-data';
import { useContext, useRef, useState, type MouseEvent } from 'react';
import { groupByLevels, idsAtDepth, type DataGroup, type GroupBucket } from './grouping';
import { nextSort } from './columns';
import type { Direction } from './directions';
import { Gantt, type GanttColumn, type GanttLabelOption, type GanttLayout, type GanttRow } from './Gantt';
import { Icon } from './Icon';
import { Avatar, personName } from './people';
import { relatedField, withRelatedValues } from './relatedFields';
import type { AnyRecord } from './records';
import { EditableCell, RecordCell, RecordNameLink, useInlineEdit } from './TableGrid';
import { useRecordNav } from './recordNav';
import { ChoicePill } from './StatusPill';
import { ProjectFieldsContext } from './projectFields';
import { cellText, formatDate } from './tablePage';
import { calculateField } from './formulaValue';

export const TASKS_PAGE_ID = 'pg-lmp-tasks';

export function getTasksPage() {
  const page = pages.find((p): p is TablePage => p.id === TASKS_PAGE_ID && p.type === 'table')!;
  const projectId = flattenFilters(page.query).find((f) => f.field === 'projectId')!.value as string;
  return { page, projectTasks: tasks.filter((t) => t.projectId === projectId) };
}

export function entityCode(task: Task) {
  return task.entityType === 'Shot'
    ? shots.find((s) => s.id === task.entityId)?.code ?? task.entityId
    : assets.find((a) => a.id === task.entityId)?.code ?? task.entityId;
}

export function openTodos(task: Task) {
  return task.todos.filter((t) => !t.done).length;
}

export function TodoSummary({ task }: { task: Task }) {
  if (task.todos.length === 0) return <span className="text-fg-subtle">-</span>;
  const open = openTodos(task);
  return (
    <span
      className={`flex items-center gap-1 text-xs tabular-nums ${open === 0 ? 'text-fg-subtle' : 'text-fg'}`}
      title={task.todos.map((t) => `${t.done ? '[x]' : '[ ]'} ${t.text}`).join('\n')}
    >
      <Icon name={open === 0 ? 'circle-check' : 'list-todo'} size={13} />
      {open === 0 ? 'All done' : `${open} of ${task.todos.length} open`}
    </span>
  );
}

interface TaskGroup {
  id: string;
  label: string;
  detail: string;
  depth: number;
  tasks: Task[];
}

function span(list: Task[]) {
  const starts = list.map((t) => t.startDate).sort();
  const ends = list.map((t) => t.dueDate).sort();
  return { start: starts[0], end: ends[ends.length - 1] };
}

function GroupLabel({
  group,
  expanded,
  onToggle,
}: {
  group: TaskGroup;
  expanded: boolean;
  onToggle: (event: MouseEvent) => void;
}) {
  const topLevel = group.tasks.filter((t) => !t.parentTaskId).length;
  return (
    <span className="flex min-w-0 items-center gap-2" style={{ paddingLeft: `${group.depth * 0.875}rem` }}>
      <button
        className="flex size-5 shrink-0 items-center justify-center rounded-sm text-fg-subtle hover:bg-row-hover hover:text-fg"
        aria-label={expanded ? `Collapse ${group.label}` : `Expand ${group.label}`}
        aria-expanded={expanded}
        title="Collapse or expand. Cmd+click to collapse or expand every group at this level."
        onClick={onToggle}
      >
        <Icon name={expanded ? 'chevron-down' : 'chevron-right'} size={12} />
      </button>
      <span className={`${group.depth === 0 ? 'font-semibold' : 'font-medium'}`}>
        {group.label}
      </span>
      <span className="truncate text-xs text-fg-subtle">
        {group.depth === 0 && group.detail ? group.detail : `${topLevel} tasks`}
      </span>
    </span>
  );
}

function useCollapsed(initial: string[]) {
  const [collapsed, setCollapsed] = useState(() => new Set(initial));
  const toggle = (id: string, event?: { metaKey: boolean; ctrlKey: boolean }, allIds?: string[]) => {
    if (event && (event.metaKey || event.ctrlKey) && allIds) {
      setCollapsed((prev) => {
        const allOpen = allIds.every((item) => !prev.has(item));
        const next = new Set(prev);
        allIds.forEach((item) => (allOpen ? next.add(item) : next.delete(item)));
        return next;
      });
      return;
    }
    setCollapsed((prev) => {
      const nextSet = new Set(prev);
      if (nextSet.has(id)) nextSet.delete(id);
      else nextSet.add(id);
      return nextSet;
    });
  };
  return [collapsed, toggle] as const;
}

/** Tasks in display order: each top-level task followed by its sub-tasks. */
/** Tasks with each one's sub-tasks under it. A sort orders the tasks, and the sub-tasks within each task. */
function ordered(list: Task[], sort: GroupLevel[] = [], fields?: EffectiveField[]) {
  const sorted = sort.length ? [...list].sort((a, b) => compareTasks(a, b, sort, fields)) : list;
  return sorted
    .filter((t) => !t.parentTaskId)
    .flatMap((t) => [t, ...sorted.filter((s) => s.parentTaskId === t.id)]);
}

function taskSortKey(task: Task, field: string, fields?: EffectiveField[]): string | number {
  if (field === 'todos') return openTodos(task);
  if (field === 'bidDays' || field === 'loggedDays') return task[field] ?? 0;
  if (field === 'name') return task.name.toLowerCase();
  return taskBucket(task, field, 'long', fields).sort;
}

function compareTasks(a: Task, b: Task, sort: GroupLevel[], fields?: EffectiveField[]) {
  for (const level of sort) {
    const x = taskSortKey(a, level.field, fields);
    const y = taskSortKey(b, level.field, fields);
    const order = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true });
    if (order !== 0) return level.direction === 'desc' ? -order : order;
  }
  return 0;
}

export const TASK_LABEL_OPTIONS: GanttLabelOption[] = [
  { key: 'name', label: 'Task' },
  { key: 'assignee', label: 'Assigned to' },
  { key: 'status', label: 'Status' },
  { key: 'dates', label: 'Dates' },
  { key: 'bid', label: 'Bid' },
];

/** Every gantt in SGPipeline is a gantt of tasks; only the grouping changes. `fields`: the Task fields of the task's project, when the caller has them. */
export function taskBucket(task: Task, field: string, statusDisplay: StatusDisplay, fields?: EffectiveField[]): GroupBucket {
  if (field === 'entityId') {
    const label = entityCode(task);
    return { key: task.entityId || 'none', label, detail: '', sort: label };
  }
  if (field === 'assigneeId') {
    const label = personName(task.assigneeId);
    return { key: task.assigneeId || 'none', label, detail: '', sort: label };
  }
  const all = fields ?? resolveTableConfig('Task', task.projectId)?.fields;
  const def = all?.find((item) => item.code === field);
  // A calculated field has no stored value; its formula gives it one.
  const raw = def?.type === 'calculated' ? calculateField(def, task as unknown as Record<string, unknown>, all) : task[field as keyof Task];
  if (raw == null || raw === '') return { key: 'none', label: 'None', detail: '', sort: '\uffff' };
  if (def?.type === 'list' || def?.type === 'status') {
    const order = choiceOptions(def).findIndex((value) => value.code === String(raw));
    return { key: String(raw), label: choiceLabel(def, String(raw), statusDisplay === 'long' ? 'long' : 'short'), detail: '', sort: order < 0 ? 999 : order };
  }
  if (typeof raw === 'number') return { key: String(raw), label: String(raw), detail: '', sort: raw };
  if (typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}/.test(raw)) {
    return { key: raw.slice(0, 10), label: formatDate(raw.slice(0, 10)), detail: '', sort: raw.slice(0, 10) };
  }
  return { key: String(raw), label: String(raw), detail: '', sort: String(raw).toLowerCase() };
}

/** Task columns to the left of the chart when a page has not chosen its own. */
export const DEFAULT_GANTT_COLUMNS = ['name', 'assigneeId', 'status', 'todos'];

const GANTT_WIDTH: Record<string, string> = { name: '12rem', assigneeId: '4.5rem', todos: '7rem', startDate: '6.5rem', dueDate: '6.5rem', bidDays: '4rem', loggedDays: '4.5rem' };
const GANTT_LABEL: Record<string, string> = { assigneeId: 'Assigned' };

/** Any Task field as plain text, for a gantt column. */
function taskFieldText(task: Task, code: string, statusDisplay: StatusDisplay, fields: EffectiveField[]): string {
  const def = fields.find((field) => field.code === code);
  if (def?.type === 'calculated') return cellText(def, task as unknown as AnyRecord, statusDisplay, fields);
  const raw = task[code as keyof Task];
  if (code === 'bidDays' || code === 'loggedDays') return typeof raw === 'number' ? `${raw}d` : '';
  if (code === 'parentTaskId') return tasks.find((item) => item.id === task.parentTaskId)?.name ?? '';
  if (code === 'dependencies') return (task.dependencies ?? []).map((dep) => tasks.find((item) => item.id === dep.predecessorId)?.name ?? dep.predecessorId).join(', ');
  if (code === 'projectId') return projects.find((project) => project.id === task.projectId)?.name ?? '';
  if (raw == null || raw === '') return '';
  return taskBucket(task, code, statusDisplay, fields).label;
}

export function TasksGantt({
  direction,
  statusDisplay,
  zoom,
  taskList,
  levels = [],
  layout,
  onLayout,
  onColumnContextMenu,
  onAddFields,
  fields,
  onEditTask,
}: {
  direction: Direction;
  statusDisplay: StatusDisplay;
  zoom: number;
  taskList?: Task[];
  /** The page's task grouping. Empty: no groups. */
  levels?: GroupLevel[];
  layout?: GanttLayout;
  onLayout?: (layout: GanttLayout) => void;
  onColumnContextMenu?: (event: MouseEvent, column: { code: string; label: string }) => void;
  /** The eye after the last task column: opens Page > Configure > Display for the Gantt view. */
  onAddFields?: () => void;
  /** The Task fields of this project, with the session's schema edits. Absent: read from the project's fields. */
  fields?: EffectiveField[];
  /** Saves one task's edited values. Absent for viewers who can only read tasks. */
  onEditTask?: (taskId: string, patch: Partial<AnyRecord>) => void;
}) {
  const source = taskList ?? getTasksPage().projectTasks;
  const [collapsed, toggle] = useCollapsed([]);
  const rootRef = useRef<HTMLDivElement>(null);
  const fieldsOf = useContext(ProjectFieldsContext);
  const nav = useRecordNav();

  const projectId = source[0]?.projectId ?? null;
  const taskFields = fields ?? fieldsOf('Task', projectId);
  const statusField = taskFields.find((field) => field.code === 'status') ?? { type: 'status' as const };
  const shownCodes = layout?.shown ?? DEFAULT_GANTT_COLUMNS;
  const hopFields = shownCodes.map((code) => relatedField(code, taskFields, projectId)).filter((field): field is EffectiveField => !!field);
  const rowsSource = source.map((task) => withRelatedValues(task, hopFields));
  const edit = useInlineEdit({ rootRef, shots: rowsSource as unknown as AnyRecord[], nameField: 'name', onEditRecord: onEditTask });
  const columns: GanttColumn[] = shownCodes
    .map((code) => taskFields.find((field) => field.code === code) ?? hopFields.find((field) => field.code === code))
    .filter((field): field is NonNullable<typeof field> => !!field)
    .map((field) => ({
      key: field.code,
      label: GANTT_LABEL[field.code] ?? field.label,
      width: field.code === 'status' ? (statusDisplay === 'long' ? '8rem' : '4.5rem') : field.type === 'status' ? (statusDisplay === 'long' ? '8rem' : '4.5rem') : GANTT_WIDTH[field.code] ?? '8rem',
    }));

  const itemRow = (task: Task): GanttRow => {
    const sub = !!task.parentTaskId;
    return {
      id: task.id,
      kind: 'item',
      icon: 'square-check',
      start: task.startDate,
      end: task.dueDate,
      color: choiceOf(statusField, task.status)?.color,
      fields: {
        name: task.name,
        assignee: personName(task.assigneeId),
        status: choiceLabel(statusField, task.status),
        dates: `${formatDate(task.startDate)} to ${formatDate(task.dueDate)}`,
        bid: `${task.bidDays}d`,
      },
      dependsOn: task.dependencies?.map((d) => ({ rowId: d.predecessorId, type: d.type })),
      notice: edit.lockedNotice(task.id, true),
      cells: columns.map((column) => {
        const record = task as unknown as AnyRecord;
        const hop = hopFields.find((field) => field.code === column.key);
        if (hop) return <RecordCell key={column.key} field={hop} shot={record} nameField="name" direction={direction} statusDisplay={statusDisplay} />;
        const def = taskFields.find((field) => field.code === column.key)!;
        let value;
        if (column.key === 'name') {
          value = (
            <span className={`flex min-w-0 items-center gap-1.5 ${sub ? 'pl-5 text-fg-muted' : ''}`}>
              {sub && <Icon name="corner-down-right" size={12} className="shrink-0 text-fg-subtle" />}
              {nav ? (
                <RecordNameLink code={task.name} title={`Open ${task.name}`} onOpen={() => nav.openRecord('Task', task.id)} />
              ) : (
                <span className="truncate">{task.name}</span>
              )}
            </span>
          );
        } else if (column.key === 'assigneeId') value = <Avatar personId={task.assigneeId} />;
        else if (column.key === 'todos') value = <TodoSummary task={task} />;
        else if (def.type === 'list' || def.type === 'status') {
          value = <ChoicePill field={def} code={String(task[column.key as keyof Task] ?? '')} pillStyle={direction.pillStyle} display={statusDisplay} />;
        } else value = <span className="truncate tabular-nums">{taskFieldText(task, column.key, statusDisplay, taskFields)}</span>;
        return (
          <EditableCell key={column.key} field={def} shot={record} direction={direction} statusDisplay={statusDisplay} {...edit.cellProps(record, def)}>
            {value}
          </EditableCell>
        );
      }),
    };
  };

  const rows: GanttRow[] = [];
  if (levels.length === 0) {
    rows.push(...ordered(rowsSource, layout?.sort, taskFields).map(itemRow));
  } else {
    const tree = groupByLevels(rowsSource, levels, (task, field) => taskBucket(task, field, statusDisplay, taskFields));
    const walk = (list: DataGroup<Task>[]) => {
      for (const group of list) {
        rows.push({
          id: group.id,
          kind: 'group',
          ...span(group.rows),
          cells: [
            <GroupLabel
              key="g"
              group={{ id: group.id, label: group.label, detail: group.detail, depth: group.depth, tasks: group.rows }}
              expanded={!collapsed.has(group.id)}
              onToggle={(event) => toggle(group.id, event, idsAtDepth(tree, group.depth))}
            />,
          ],
        });
        if (collapsed.has(group.id)) continue;
        if (group.children.length) walk(group.children);
        else rows.push(...ordered(group.rows, layout?.sort, taskFields).map(itemRow));
      }
    };
    walk(tree);
  }

  return (
    <div ref={rootRef} className="contents">
      <Gantt
      columns={columns}
      rows={rows}
      zoom={zoom}
      zebra={direction.zebra}
      labelOptions={TASK_LABEL_OPTIONS}
      layout={layout}
      onLayout={onLayout}
      sort={layout?.sort}
      onSortColumn={onLayout ? (code) => onLayout({ ...layout, sort: nextSort(layout?.sort, code) }) : undefined}
      onAddFields={onAddFields}
      onColumnContextMenu={
        onColumnContextMenu
          ? (event, column) => onColumnContextMenu(event, { code: column.key, label: column.label })
          : undefined
      }
      />
      {edit.toast}
    </div>
  );
}
