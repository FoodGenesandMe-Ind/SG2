import {
  flattenFilters,
  pages,
  projects,
  choiceLabel,
  choiceOf,
  choiceOptions,
  tables,
  tasks,
  resolveTableConfig,
  type EffectiveField,
  type GroupLevel,
  type TablePage,
  type Task,
} from '@sgp/mock-data';
import { useContext, useEffect, useRef, useState, type MouseEvent } from 'react';
import { PAGE_SIZE, RecordPager } from './recordPages';
import { groupByLevels, idsAtDepth, type DataGroup, type GroupBucket } from './grouping';
import { nextSort } from './columns';
import type { Direction } from './directions';
import { Gantt, type GanttColumn, type GanttLabelOption, type GanttLayout, type GanttRow } from './Gantt';
import { Icon } from './Icon';
import { PersonLink, personName } from './people';
import { relatedField, withRelatedValues } from './relatedFields';
import { findRecord, recordName, type AnyRecord } from './records';
import { EditableCell, RecordCell, RecordNameLink, useInlineEdit } from './TableGrid';
import { LinkReadContext, type EditBlock, RESTRICTED_LINK, RESTRICTED_LINK_TITLE } from './editRules';
import { useRecordNav } from './recordNav';
import { ChoicePill } from './StatusPill';
import { ProjectFieldsContext } from './projectFields';
import type { LockState } from './recordLocks';
import { isRestricted, mayRead, RESTRICTED } from './hiddenFields';
import { cellText, formatDate, RESTRICTED_BUCKET } from './tablePage';
import { calculateField } from './formulaValue';
import { choiceDisplay, type ChoiceDisplays } from './viewDisplay';

export const TASKS_PAGE_ID = 'pg-lmp-tasks';

export function getTasksPage() {
  const page = pages.find((p): p is TablePage => p.id === TASKS_PAGE_ID && p.type === 'table')!;
  const projectId = flattenFilters(page.query).find((f) => f.field === 'project')!.value as string;
  return { page, projectTasks: tasks.filter((t) => t.project === projectId) };
}

export function linkName(task: Task) {
  const found = findRecord(
    tables.filter((table) => table.linkable !== false).map((table) => table.api_name),
    task.link,
  );
  if (found && !mayRead(found.table, found.record)) return RESTRICTED;
  return found ? recordName(found.table, found.record) : task.link;
}

export function openTodos(task: Task) {
  return (task.todos ?? []).filter((t) => !t.done).length;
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
  // Dates the viewer cannot read are not there to draw.
  const starts = list.map((t) => t.start_date).filter(Boolean).sort();
  const ends = list.map((t) => t.due_date).filter(Boolean).sort();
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
  const topLevel = group.tasks.filter((t) => !t.parent_task).length;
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
    .filter((t) => !t.parent_task)
    .flatMap((t) => [t, ...sorted.filter((s) => s.parent_task === t.id)]);
}

function taskSortKey(task: Task, field: string, fields?: EffectiveField[]): string | number {
  if (field === 'todos') return openTodos(task);
  if (field === 'bid_days' || field === 'logged_days') return task[field] ?? 0;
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
export function taskBucket(task: Task, field: string, statusDisplay: ChoiceDisplays, fields?: EffectiveField[]): GroupBucket {
  if (isRestricted(task, field)) return RESTRICTED_BUCKET;
  if (field === 'link') {
    const label = linkName(task);
    if (label === RESTRICTED) return RESTRICTED_BUCKET;
    return { key: task.link || 'none', label, detail: '', sort: label };
  }
  if (field === 'assigned_to') {
    if (!task.assigned_to) return { key: 'none', label: 'None', detail: '', sort: '\uffff' };
    const label = personName(task.assigned_to);
    return { key: task.assigned_to, label, detail: '', sort: label };
  }
  const all = fields ?? resolveTableConfig('Task', task.project)?.fields;
  const def = all?.find((item) => item.api_name === field);
  // A calculated field has no stored value; its formula gives it one.
  const raw = def?.type === 'calculated' ? calculateField(def, task as unknown as Record<string, unknown>, all) : task[field as keyof Task];
  if (raw == null || raw === '') return { key: 'none', label: 'None', detail: '', sort: '\uffff' };
  if (def?.type === 'list' || def?.type === 'status') {
    const order = choiceOptions(def).findIndex((value) => value.code === String(raw));
    return { key: String(raw), label: choiceLabel(def, String(raw), choiceDisplay(statusDisplay, field) === 'long' ? 'long' : 'short'), detail: '', sort: order < 0 ? 999 : order };
  }
  if (typeof raw === 'number') return { key: String(raw), label: String(raw), detail: '', sort: raw };
  if (typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}/.test(raw)) {
    return { key: raw.slice(0, 10), label: formatDate(raw.slice(0, 10)), detail: '', sort: raw.slice(0, 10) };
  }
  return { key: String(raw), label: String(raw), detail: '', sort: String(raw).toLowerCase() };
}

/** Task columns to the left of the chart when a page has not chosen its own. */
export const DEFAULT_GANTT_COLUMNS = ['name', 'assigned_to', 'status', 'todos'];

const GANTT_WIDTH: Record<string, string> = { name: '12rem', assigned_to: '10rem', todos: '7rem', start_date: '6.5rem', due_date: '6.5rem', bid_days: '4rem', logged_days: '4.5rem' };

/** Any Task field as plain text, for a gantt column. */
function taskFieldText(task: Task, code: string, statusDisplay: ChoiceDisplays, fields: EffectiveField[]): string {
  const def = fields.find((field) => field.api_name === code);
  if (isRestricted(task, code)) return RESTRICTED;
  if (def?.type === 'calculated') return cellText(def, task as unknown as AnyRecord, statusDisplay, fields);
  const raw = task[code as keyof Task];
  if (code === 'bid_days' || code === 'logged_days') return typeof raw === 'number' ? `${raw}d` : '';
  if (code === 'parent_task') return tasks.find((item) => item.id === task.parent_task)?.name ?? '';
  if (code === 'depends_on') return (task.depends_on ?? []).map((dep) => tasks.find((item) => item.id === dep.predecessor)?.name ?? dep.predecessor).join(', ');
  if (code === 'project') return projects.find((project) => project.id === task.project)?.name ?? '';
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
  editBlock,
  lockOf,
}: {
  direction: Direction;
  statusDisplay: ChoiceDisplays;
  zoom: number;
  taskList?: Task[];
  /** The page's task grouping. Empty: no groups. */
  levels?: GroupLevel[];
  layout?: GanttLayout;
  onLayout?: (layout: GanttLayout) => void;
  onColumnContextMenu?: (event: MouseEvent, column: { api_name: string; label: string }) => void;
  /** The eye after the last task column: opens Configure > Display for the Gantt view. */
  onAddFields?: () => void;
  /** The Task fields, with the session's schema edits. Absent: read from the Company fields. */
  fields?: EffectiveField[];
  /** Saves one task's edited values. Absent for viewers who can only read tasks. */
  onEditTask?: (taskId: string, patch: Partial<AnyRecord>) => void;
  /** Why the viewer cannot change a task's field. A page of another table passes its own, or its fields would be checked instead. */
  editBlock?: EditBlock;
  /** Each task's lock, so a locked task says so instead of opening an editor. */
  lockOf?: (taskId: string) => LockState;
}) {
  const source = taskList ?? getTasksPage().projectTasks;
  const [collapsed, toggle] = useCollapsed([]);
  const rootRef = useRef<HTMLDivElement>(null);
  const fieldsOf = useContext(ProjectFieldsContext);
  const nav = useRecordNav();

  const projectId = source[0]?.project ?? null;
  const taskFields = fields ?? fieldsOf('Task', projectId);
  const statusField = taskFields.find((field) => field.api_name === 'status') ?? { type: 'status' as const };
  const shownCodes = layout?.shown ?? DEFAULT_GANTT_COLUMNS;
  const hopFields = shownCodes.map((code) => relatedField(code, taskFields, projectId)).filter((field): field is EffectiveField => !!field);
  const rowsSource = source.map((task) => withRelatedValues(task, hopFields));
  const edit = useInlineEdit({ rootRef, shots: rowsSource as unknown as AnyRecord[], nameField: 'name', table: 'Task', lockOf, onEditRecord: onEditTask, editBlock });
  const linkRead = useContext(LinkReadContext);
  const cannotRead = (id: string) => !!linkRead && !linkRead('Task', id);
  const columns: GanttColumn[] = shownCodes
    .map((code) => taskFields.find((field) => field.api_name === code) ?? hopFields.find((field) => field.api_name === code))
    .filter((field): field is NonNullable<typeof field> => !!field)
    .map((field) => ({
      key: field.api_name,
      label: field.label,
      width: field.type === 'status' || field.type === 'list' ? (choiceDisplay(statusDisplay, field.api_name) === 'long' ? '8rem' : '4.5rem') : GANTT_WIDTH[field.api_name] ?? '8rem',
    }));

  const itemRow = (task: Task): GanttRow => {
    const sub = !!task.parent_task;
    return {
      id: task.id,
      kind: 'item',
      icon: 'square-check',
      // A bar needs both dates, and a restricted task shows neither its dates nor its status color.
      start: cannotRead(task.id) || isRestricted(task, 'due_date') ? undefined : task.start_date,
      end: cannotRead(task.id) ? undefined : task.due_date,
      color: cannotRead(task.id) ? undefined : choiceOf(statusField, task.status)?.color,
      fields: cannotRead(task.id)
        ? { name: RESTRICTED_LINK, assignee: '', status: '', dates: '', bid: '' }
        : {
            name: task.name,
            assignee: isRestricted(task, 'assigned_to') ? RESTRICTED : task.assigned_to ? personName(task.assigned_to) : '',
            status: isRestricted(task, 'status') ? RESTRICTED : choiceLabel(statusField, task.status),
            dates: `${isRestricted(task, 'start_date') ? RESTRICTED : formatDate(task.start_date)} to ${isRestricted(task, 'due_date') ? RESTRICTED : formatDate(task.due_date)}`,
            bid: isRestricted(task, 'bid_days') ? RESTRICTED : `${task.bid_days}d`,
          },
      dependsOn: task.depends_on?.map((d) => ({ rowId: d.predecessor, type: d.type })),
      notice: edit.lockedNotice(task.id, true),
      cells: columns.map((column) => {
        if (cannotRead(task.id)) {
          return column.key === 'name' ? (
            <span key={column.key} className="text-fg-subtle" title={RESTRICTED_LINK_TITLE}>
              {RESTRICTED_LINK}
            </span>
          ) : null;
        }
        const record = task as unknown as AnyRecord;
        const hop = hopFields.find((field) => field.api_name === column.key);
        if (hop) return <RecordCell key={column.key} field={hop} shot={record} nameField="name" direction={direction} statusDisplay={statusDisplay} />;
        const def = taskFields.find((field) => field.api_name === column.key)!;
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
        } else if (column.key === 'assigned_to') value = task.assigned_to ? <PersonLink personId={task.assigned_to} /> : <span className="text-fg-subtle">-</span>;
        else if (column.key === 'todos') value = <TodoSummary task={task} />;
        else if (def.type === 'list' || def.type === 'status') {
          value = <ChoicePill field={def} code={String(task[column.key as keyof Task] ?? '')} pillStyle={direction.pillStyle} display={choiceDisplay(statusDisplay, def.api_name)} />;
        } else value = <span className="truncate tabular-nums">{taskFieldText(task, column.key, statusDisplay, taskFields)}</span>;
        return (
          <EditableCell key={column.key} field={def} shot={record} direction={direction} statusDisplay={statusDisplay} {...edit.cellProps(record, def)}>
            {value}
          </EditableCell>
        );
      }),
    };
  };

  const [page, setPage] = useState(0);
  const displayTasks: Task[] = [];
  const tree = levels.length ? groupByLevels(rowsSource, levels, (task, field) => taskBucket(task, field, statusDisplay, taskFields)) : [];
  const collect = (list: DataGroup<Task>[]) => {
    for (const group of list) {
      if (group.children.length) collect(group.children);
      else displayTasks.push(...ordered(group.rows, layout?.sort, taskFields));
    }
  };
  if (levels.length) collect(tree);
  else displayTasks.push(...ordered(rowsSource, layout?.sort, taskFields));
  const taskIds = new Set(displayTasks.map((task) => task.id));
  const units = displayTasks
    .filter((task) => !(task.parent_task && taskIds.has(task.parent_task)))
    .map((task) => [task, ...displayTasks.filter((item) => item.parent_task === task.id)]);
  const pages: Task[][] = [];
  let bucket: Task[] = [];
  for (const unit of units) {
    if (bucket.length && bucket.length + unit.length > PAGE_SIZE) {
      pages.push(bucket);
      bucket = [];
    }
    bucket.push(...unit);
  }
  if (bucket.length || pages.length === 0) pages.push(bucket);
  const pageCount = Math.max(1, pages.length);
  const safePage = Math.min(page, pageCount - 1);
  const pageIds = new Set((pages[safePage] ?? []).map((task) => task.id));
  const taskKey = displayTasks.map((task) => task.id).join(',');
  useEffect(() => {
    setPage(0);
  }, [taskKey, levels]);
  const onThisPage = (list: Task[]) => (pageCount > 1 ? list.filter((task) => pageIds.has(task.id)) : list);
  const groupOnPage = (group: DataGroup<Task>): boolean =>
    pageCount === 1 || group.rows.some((task) => pageIds.has(task.id)) || group.children.some(groupOnPage);

  const rows: GanttRow[] = [];
  if (levels.length === 0) {
    rows.push(...onThisPage(ordered(rowsSource, layout?.sort, taskFields)).map(itemRow));
  } else {
    const walk = (list: DataGroup<Task>[]) => {
      for (const group of list) {
        if (!groupOnPage(group)) continue;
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
        else rows.push(...onThisPage(ordered(group.rows, layout?.sort, taskFields)).map(itemRow));
      }
    };
    walk(tree);
  }

  return (
    <div ref={rootRef} className="flex min-h-0 min-w-0 flex-1 flex-col">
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
          ? (event, column) => onColumnContextMenu(event, { api_name: column.key, label: column.label })
          : undefined
      }
      />
      <RecordPager pageCount={pageCount} safePage={safePage} setPage={setPage} />
      {edit.toast}
    </div>
  );
}
