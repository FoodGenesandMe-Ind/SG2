import {
  assets,
  departments,
  flattenFilters,
  pages,
  pipelineSteps,
  projects,
  shots,
  statusValues,
  tasks,
  resolveTableConfig,
  type ConditionalFormat,
  type GroupLevel,
  type StatusDisplay,
  type TablePage,
  type Task,
} from '@sgp/mock-data';
import { useState, type CSSProperties, type MouseEvent } from 'react';
import { formatClass, formatsFor, styleCss } from './conditionalFormat';
import { groupByLevels, idsAtDepth, isDepartmentThenStep, type DataGroup, type GroupBucket } from './grouping';
import { nextSort } from './columns';
import type { Direction } from './directions';
import { Gantt, type GanttColumn, type GanttLabelOption, type GanttLayout, type GanttRow } from './Gantt';
import { Icon } from './Icon';
import { Avatar, personName } from './people';
import { StatusPill } from './StatusPill';
import { formatDate } from './tablePage';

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

const statusColor = (code: string) => statusValues.find((s) => s.code === code)?.color;

interface TaskGroup {
  id: string;
  label: string;
  detail: string;
  depth: number;
  tasks: Task[];
}

/** Department, then pipeline step, then tasks with their sub-tasks. */
function groupTasks(projectTasks: Task[]) {
  const groups: Array<{ department: TaskGroup; steps: TaskGroup[] }> = [];
  for (const dep of departments) {
    const steps = pipelineSteps
      .filter((s) => s.departmentId === dep.id)
      .map((step) => ({
        id: step.id,
        label: step.name,
        detail: step.code,
        depth: 1,
        tasks: projectTasks.filter((t) => t.stepId === step.id),
      }))
      .filter((g) => g.tasks.length > 0);
    if (steps.length === 0) continue;
    const all = steps.flatMap((s) => s.tasks);
    groups.push({
      department: {
        id: dep.id,
        label: dep.name,
        detail: `${steps.length} ${steps.length === 1 ? 'step' : 'steps'}`,
        depth: 0,
        tasks: all,
      },
      steps,
    });
  }
  return groups;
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
  labelClass,
  labelStyle,
  detailClass,
  detailStyle,
}: {
  group: TaskGroup;
  expanded: boolean;
  onToggle: (event: MouseEvent) => void;
  labelClass?: string;
  labelStyle?: CSSProperties;
  detailClass?: string;
  detailStyle?: CSSProperties;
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
      <span className={`${group.depth === 0 ? 'font-semibold' : 'font-medium'} ${labelClass ?? ''}`} style={labelStyle}>
        {group.label}
      </span>
      <span className={`truncate text-xs text-fg-subtle ${detailClass ?? ''}`} style={detailStyle}>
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

function taskGroupIds(projectTasks: Task[]) {
  const groups = groupTasks(projectTasks);
  return {
    departments: groups.map(({ department }) => department.id),
    steps: groups.flatMap(({ steps }) => steps.map((step) => step.id)),
  };
}

/** Tasks in display order: each top-level task followed by its sub-tasks. */
/** Tasks with each one's sub-tasks under it. A sort orders the tasks, and the sub-tasks within each task. */
function ordered(list: Task[], sort: GroupLevel[] = []) {
  const sorted = sort.length ? [...list].sort((a, b) => compareTasks(a, b, sort)) : list;
  return sorted
    .filter((t) => !t.parentTaskId)
    .flatMap((t) => [t, ...sorted.filter((s) => s.parentTaskId === t.id)]);
}

function taskSortKey(task: Task, field: string): string | number {
  if (field === 'todos') return openTodos(task);
  if (field === 'bidDays' || field === 'loggedDays') return task[field] ?? 0;
  if (field === 'name') return task.name.toLowerCase();
  return taskBucket(task, field, 'long').sort;
}

function compareTasks(a: Task, b: Task, sort: GroupLevel[]) {
  for (const level of sort) {
    const x = taskSortKey(a, level.field);
    const y = taskSortKey(b, level.field);
    const order = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true });
    if (order !== 0) return level.direction === 'desc' ? -order : order;
  }
  return 0;
}

export type TaskGrouping = 'department' | 'shot' | 'none';

export const TASK_LABEL_OPTIONS: GanttLabelOption[] = [
  { key: 'name', label: 'Task' },
  { key: 'assignee', label: 'Assigned to' },
  { key: 'status', label: 'Status' },
  { key: 'dates', label: 'Dates' },
  { key: 'bid', label: 'Bid' },
];

/** Every gantt in SGPipeline is a gantt of tasks; only the grouping changes. */
export function taskBucket(task: Task, field: string, statusDisplay: StatusDisplay): GroupBucket {
  if (field === 'departmentId') {
    const depId = pipelineSteps.find((step) => step.id === task.stepId)?.departmentId ?? '';
    const index = departments.findIndex((dep) => dep.id === depId);
    return { key: depId || 'none', label: departments[index]?.name ?? 'None', detail: '', sort: index < 0 ? 999 : index };
  }
  if (field === 'stepId') {
    const step = pipelineSteps.find((item) => item.id === task.stepId);
    return { key: task.stepId || 'none', label: step?.name ?? 'None', detail: '', sort: step?.order ?? 999 };
  }
  if (field === 'entityId') {
    const label = entityCode(task);
    return { key: task.entityId || 'none', label, detail: '', sort: label };
  }
  if (field === 'assigneeId') {
    const label = personName(task.assigneeId);
    return { key: task.assigneeId || 'none', label, detail: '', sort: label };
  }
  if (field === 'status') {
    const value = statusValues.find((item) => item.code === task.status);
    const label = !value ? task.status : statusDisplay === 'long' ? value.label : value.shortLabel;
    const order = statusValues.findIndex((item) => item.code === task.status);
    return { key: task.status || 'none', label: label || 'None', detail: '', sort: order < 0 ? 999 : order };
  }
  const raw = task[field as keyof Task];
  if (raw == null || raw === '') return { key: 'none', label: 'None', detail: '', sort: '\uffff' };
  if (typeof raw === 'number') return { key: String(raw), label: String(raw), detail: '', sort: raw };
  if (typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}/.test(raw)) {
    return { key: raw.slice(0, 10), label: formatDate(raw.slice(0, 10)), detail: '', sort: raw.slice(0, 10) };
  }
  return { key: String(raw), label: String(raw), detail: '', sort: String(raw).toLowerCase() };
}

/** Task columns to the left of the chart when a page has not chosen its own. The task name always shows, first. */
export const DEFAULT_GANTT_COLUMNS = ['name', 'assigneeId', 'status', 'todos'];

const GANTT_WIDTH: Record<string, string> = { name: '12rem', assigneeId: '4.5rem', todos: '7rem', startDate: '6.5rem', dueDate: '6.5rem', bidDays: '4rem', loggedDays: '4.5rem' };
const GANTT_LABEL: Record<string, string> = { assigneeId: 'Assigned' };

/** Any Task field as plain text, for a gantt column. */
function taskFieldText(task: Task, code: string, statusDisplay: StatusDisplay): string {
  const raw = task[code as keyof Task];
  if (code === 'bidDays' || code === 'loggedDays') return typeof raw === 'number' ? `${raw}d` : '';
  if (code === 'parentTaskId') return tasks.find((item) => item.id === task.parentTaskId)?.name ?? '';
  if (code === 'dependencies') return (task.dependencies ?? []).map((dep) => tasks.find((item) => item.id === dep.predecessorId)?.name ?? dep.predecessorId).join(', ');
  if (code === 'projectId') return projects.find((project) => project.id === task.projectId)?.name ?? '';
  if (raw == null || raw === '') return '';
  return taskBucket(task, code, statusDisplay).label;
}

export function TasksGantt({
  direction,
  statusDisplay,
  zoom,
  taskList,
  grouping = 'department',
  levels,
  layout,
  onLayout,
  formats = [],
  onColumnContextMenu,
  onAddFields,
}: {
  direction: Direction;
  statusDisplay: StatusDisplay;
  zoom: number;
  taskList?: Task[];
  grouping?: TaskGrouping;
  /** Page grouping. When it is not department then step, the gantt follows these levels instead. */
  levels?: GroupLevel[];
  layout?: GanttLayout;
  onLayout?: (layout: GanttLayout) => void;
  /** Shot-page conditional formats, applied to shot group rows (the fields that row shows). */
  formats?: ConditionalFormat[];
  onColumnContextMenu?: (event: MouseEvent, column: { code: string; label: string }) => void;
  /** The eye after the last task column: opens Page > Configure > Display for the Gantt view. */
  onAddFields?: () => void;
}) {
  const source = taskList ?? getTasksPage().projectTasks;
  const [collapsed, toggle] = useCollapsed(grouping === 'department' ? ['dep-assets'] : []);
  const builtinIds =
    grouping === 'shot'
      ? { departments: shots.filter((shot) => source.some((task) => task.entityType === 'Shot' && task.entityId === shot.id)).map((shot) => shot.id), steps: [] as string[] }
      : grouping === 'department'
        ? taskGroupIds(source)
        : { departments: [] as string[], steps: [] as string[] };

  const taskFields = resolveTableConfig('Task', source[0]?.projectId ?? null)?.fields ?? [];
  const shownCodes = ['name', ...(layout?.shown ?? DEFAULT_GANTT_COLUMNS).filter((code) => code !== 'name')];
  const columns: GanttColumn[] = shownCodes
    .map((code) => taskFields.find((field) => field.code === code))
    .filter((field): field is NonNullable<typeof field> => !!field)
    .map((field) => ({
      key: field.code,
      label: GANTT_LABEL[field.code] ?? field.label,
      width: field.code === 'status' ? (statusDisplay === 'long' ? '8rem' : '4.5rem') : GANTT_WIDTH[field.code] ?? '8rem',
    }));

  const itemRow = (task: Task): GanttRow => {
    const sub = !!task.parentTaskId;
    const showLink = !sub && grouping !== 'shot';
    return {
      id: task.id,
      kind: 'item',
      icon: 'square-check',
      start: task.startDate,
      end: task.dueDate,
      color: statusColor(task.status),
      fields: {
        name: sub ? task.name : `${entityCode(task)} ${task.name}`,
        assignee: personName(task.assigneeId),
        status: statusValues.find((v) => v.code === task.status)?.label ?? task.status,
        dates: `${formatDate(task.startDate)} to ${formatDate(task.dueDate)}`,
        bid: `${task.bidDays}d`,
      },
      dependsOn: task.dependencies?.map((d) => ({ rowId: d.predecessorId, type: d.type })),
      cells: columns.map((column) => {
        if (column.key === 'name') {
          return (
            <span key={column.key} className={`flex min-w-0 items-center gap-1.5 ${sub ? 'pl-5 text-fg-muted' : ''}`}>
              {sub && <Icon name="corner-down-right" size={12} className="shrink-0 text-fg-subtle" />}
              {showLink && <span className="shrink-0 font-medium text-accent">{entityCode(task)}</span>}
              <span className="truncate">{task.name}</span>
            </span>
          );
        }
        if (column.key === 'assigneeId') return <Avatar key={column.key} personId={task.assigneeId} />;
        if (column.key === 'status') return <StatusPill key={column.key} code={task.status} pillStyle={direction.pillStyle} display={statusDisplay} />;
        if (column.key === 'todos') return <TodoSummary key={column.key} task={task} />;
        return (
          <span key={column.key} className="truncate tabular-nums">
            {taskFieldText(task, column.key, statusDisplay)}
          </span>
        );
      }),
    };
  };

  const rows: GanttRow[] = [];
  const generic = !!levels && grouping !== 'shot' && !isDepartmentThenStep(levels);
  if (generic && levels.length === 0) {
    rows.push(...ordered(source, layout?.sort).map(itemRow));
  } else if (generic) {
    const tree = groupByLevels(source, levels, (task, field) => taskBucket(task, field, statusDisplay));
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
        else rows.push(...ordered(group.rows, layout?.sort).map(itemRow));
      }
    };
    walk(tree);
  } else if (grouping === 'none') {
    rows.push(...ordered(source, layout?.sort).map(itemRow));
  } else if (grouping === 'shot') {
    const shotIds = [...new Set(source.filter((t) => t.entityType === 'Shot').map((t) => t.entityId))];
    for (const shot of shots.filter((s) => shotIds.includes(s.id))) {
      const shotTasks = source.filter((t) => t.entityId === shot.id);
      const group: TaskGroup = { id: shot.id, label: shot.code, detail: shot.description, depth: 0, tasks: shotTasks };
      const shotFields = resolveTableConfig('Shot', shot.projectId)?.fields ?? [];
      const format = formatsFor(formats, shot as unknown as Record<string, unknown>, shotFields);
      rows.push({
        id: shot.id,
        kind: 'group',
        ...span(shotTasks),
        formatClass: formatClass(format.row),
        formatStyle: styleCss(format.row),
        cells: [
          <GroupLabel
            key="g"
            group={group}
            expanded={!collapsed.has(shot.id)}
            onToggle={(event) => toggle(shot.id, event, builtinIds.departments)}
            labelClass={formatClass(format.cells.code)}
            labelStyle={styleCss(format.cells.code)}
            detailClass={formatClass(format.cells.description)}
            detailStyle={styleCss(format.cells.description)}
          />,
        ],
      });
      if (collapsed.has(shot.id)) continue;
      const stepOrder = (t: Task) => pipelineSteps.find((s) => s.id === t.stepId)?.order ?? 0;
      rows.push(...ordered([...shotTasks].sort((a, b) => stepOrder(a) - stepOrder(b)), layout?.sort).map(itemRow));
    }
  } else {
    for (const { department, steps } of groupTasks(source)) {
      rows.push({
        id: department.id,
        kind: 'group',
        ...span(department.tasks),
        cells: [<GroupLabel key="g" group={department} expanded={!collapsed.has(department.id)} onToggle={(event) => toggle(department.id, event, builtinIds.departments)} />],
      });
      if (collapsed.has(department.id)) continue;
      for (const step of steps) {
        rows.push({
          id: step.id,
          kind: 'group',
          ...span(step.tasks),
          cells: [<GroupLabel key="g" group={step} expanded={!collapsed.has(step.id)} onToggle={(event) => toggle(step.id, event, builtinIds.steps)} />],
        });
        if (collapsed.has(step.id)) continue;
        rows.push(...ordered(step.tasks, layout?.sort).map(itemRow));
      }
    }
  }

  return (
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
  );
}
