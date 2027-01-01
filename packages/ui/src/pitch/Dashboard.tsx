import { choiceOf, choiceOptions, company, projects, resolvePageScope, resolveTableConfig, sequences, shots, tasks, versions, type DashboardPage as DashboardPageDef, type EffectiveField, type Sequence, type Shot, type Task, type Version } from '@sgp/mock-data';
import type { EChartsCoreOption } from 'echarts/core';
import { baseOption, Chart, type ChartTheme } from './Chart';
import { Icon } from './Icon';
import { pageFolderPath } from './navStore';
import { excludesNote, isRestricted, shownRecord } from './hiddenFields';
import { AddButton } from './PageControls';
import { personName } from './people';
import { openTodos } from './TasksPage';
import { readsInSpace, type AnyRecord } from './records';

const LAMPLIGHTER_ID = 'prj01';

const countBy = <T,>(items: T[], key: (item: T) => string) =>
  items.reduce<Record<string, number>>((acc, item) => {
    acc[key(item)] = (acc[key(item)] ?? 0) + 1;
    return acc;
  }, {});

function weekOf(iso: string) {
  const d = new Date(iso);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}
const weekLabel = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

interface DashboardData {
  /** Records the viewer cannot read, left out of every widget. */
  restricted: number;
  shots: Shot[];
  topTasks: Task[];
  allTasks: Task[];
  versions: Version[];
  sequences: Sequence[];
  stages: ReturnType<typeof choiceOptions>;
  shotStages: ReturnType<typeof choiceOptions>;
  taskStatusField: Pick<EffectiveField, 'type' | 'options' | 'validValues'>;
  shotStatusField: Pick<EffectiveField, 'type' | 'options' | 'validValues'>;
  weeks: string[];
}

/** Whether the viewer may read a record. Widgets count only those, as the pages do. */
type CanRead = (table: string, record: AnyRecord) => boolean;

/** Records whose values in these fields the viewer can read. */
const known = <T extends object>(records: T[], codes: string[]) => records.filter((record) => !codes.some((code) => isRestricted(record, code)));

type Reads = Partial<Record<'shots' | 'topTasks' | 'allTasks' | 'versions', string[]>>;

/** The data one widget can count, and how many records it leaves out because a field it reads is restricted. */
function readableFor(data: DashboardData, reads: Reads): { data: DashboardData; left: number } {
  const next = { ...data };
  let left = 0;
  const cut = <T extends object>(records: T[], codes: string[] = []) => {
    const kept = known(records, codes);
    left += records.length - kept.length;
    return kept;
  };
  next.shots = cut(data.shots, reads.shots);
  next.topTasks = cut(data.topTasks, reads.topTasks);
  next.allTasks = cut(data.allTasks, reads.allTasks);
  next.versions = cut(data.versions, reads.versions);
  return { data: next, left };
}

/** Records for one project, or every project when projectId is null. */
function dashboardData(projectId: string | null, canRead: CanRead): DashboardData {
  let restricted = 0;
  const inScope = (table: string) => (record: { id: string; project: string }) => {
    if (!(projectId ? record.project === projectId : readsInSpace(record, null))) return false;
    if (canRead(table, record)) return true;
    restricted += 1;
    return false;
  };
  const scopedShots = shots.filter(inScope('Shot')).map((shot) => shownRecord('Shot', shot));
  const allTasks = tasks.filter(inScope('Task')).map((task) => shownRecord('Task', task));
  const topTasks = allTasks.filter((task) => !task.parent_task);
  const scopedVersions = versions.filter(inScope('Version')).map((version) => shownRecord('Version', version));
  const scopedSequences = sequences.filter(inScope('Sequence'));
  const taskFields = resolveTableConfig('Task', projectId)?.fields ?? [];
  const stageField = taskFields.find((field) => field.api_name === 'stage');
  const taskStatusField = taskFields.find((field) => field.api_name === 'status') ?? { type: 'status' as const };
  const shotStatusField = resolveTableConfig('Shot', projectId)?.fields.find((field) => field.api_name === 'status') ?? { type: 'status' as const };
  const stages = stageField ? choiceOptions(stageField).filter((stage) => topTasks.some((task) => task.stage === stage.code)) : [];
  const shotStages = stages.filter((stage) => topTasks.some((task) => task.link_table === 'Shot' && task.stage === stage.code));
  const weeks = [...new Set(known(scopedVersions, ['submitted_at']).map((version) => weekOf(version.submitted_at)))].sort();
  return {
    restricted,
    shots: scopedShots,
    topTasks,
    allTasks,
    versions: scopedVersions,
    sequences: scopedSequences,
    stages,
    shotStages,
    taskStatusField,
    shotStatusField,
    weeks,
  };
}

/** Pie: shots by status, in each status's own color. */
function shotsByStatus(t: ChartTheme, data: DashboardData): EChartsCoreOption {
  const counts = countBy(data.shots, (shot) => shot.status);
  const status = (code: string) => choiceOf(data.shotStatusField, code)!;
  return {
    ...baseOption(t),
    legend: { ...(baseOption(t).legend as object), orient: 'vertical', top: 'middle', right: 0 },
    xAxis: { show: false },
    yAxis: { show: false },
    series: [
      {
        type: 'pie',
        radius: '72%',
        center: ['38%', '52%'],
        label: { show: false },
        data: Object.entries(counts).map(([code, value]) => ({ name: status(code).label, value, itemStyle: { color: status(code).color } })),
      },
    ],
  };
}

/** Donut: all tasks by status. */
function tasksByStatus(t: ChartTheme, data: DashboardData): EChartsCoreOption {
  const counts = countBy(data.topTasks, (task) => task.status);
  const status = (code: string) => choiceOf(data.taskStatusField, code)!;
  return {
    ...baseOption(t),
    legend: { ...(baseOption(t).legend as object), orient: 'vertical', top: 'middle', right: 0 },
    xAxis: { show: false },
    yAxis: { show: false },
    series: [
      {
        type: 'pie',
        radius: ['48%', '74%'],
        center: ['38%', '52%'],
        label: { show: true, position: 'center', formatter: `${data.topTasks.length}\ntasks`, color: t.text, fontSize: 14, lineHeight: 18 },
        itemStyle: { borderColor: t.surface, borderWidth: 2 },
        data: Object.entries(counts).map(([code, value]) => ({ name: status(code).label, value, itemStyle: { color: status(code).color } })),
      },
    ],
  };
}

/** Vertical bar: total frames per sequence. */
function framesPerSequence(t: ChartTheme, data: DashboardData): EChartsCoreOption {
  return {
    ...baseOption(t),
    xAxis: { ...(baseOption(t).xAxis as object), type: 'category', data: data.sequences.map((sequence) => sequence.name) },
    yAxis: { ...(baseOption(t).yAxis as object), type: 'value' },
    series: [
      {
        type: 'bar',
        barWidth: '45%',
        itemStyle: { borderRadius: [3, 3, 0, 0] },
        data: data.sequences.map((sequence) => data.shots.filter((shot) => shot.sequence === sequence.id).reduce((sum, shot) => sum + shot.total_frames, 0)),
      },
    ],
  };
}

/** Horizontal bar: open to-dos by artist. */
function todosByArtist(t: ChartTheme, data: DashboardData): EChartsCoreOption {
  const counts: Record<string, number> = {};
  for (const task of data.allTasks) {
    const open = openTodos(task);
    if (open) counts[task.assigned_to] = (counts[task.assigned_to] ?? 0) + open;
  }
  const entries = Object.entries(counts).sort((a, b) => a[1] - b[1]);
  return {
    ...baseOption(t),
    xAxis: { ...(baseOption(t).xAxis as object), type: 'value' },
    yAxis: { ...(baseOption(t).yAxis as object), type: 'category', data: entries.map(([id]) => personName(id)) },
    series: [{ type: 'bar', barWidth: '55%', itemStyle: { color: t.palette[1], borderRadius: [0, 3, 3, 0] }, data: entries.map(([, n]) => n) }],
  };
}

/** Stacked bar: task status mix per stage. */
function statusByStage(t: ChartTheme, data: DashboardData): EChartsCoreOption {
  const codes = choiceOptions(data.taskStatusField).map((value) => value.code);
  return {
    ...baseOption(t),
    xAxis: { ...(baseOption(t).xAxis as object), type: 'category', data: data.stages.map((stage) => stage.label) },
    yAxis: { ...(baseOption(t).yAxis as object), type: 'value' },
    series: codes.map((code) => ({
      type: 'bar',
      stack: 'status',
      name: choiceOf(data.taskStatusField, code)!.label,
      barWidth: '50%',
      itemStyle: { color: choiceOf(data.taskStatusField, code)!.color },
      data: data.stages.map((stage) => data.topTasks.filter((task) => task.status === code && task.stage === stage.code).length),
    })),
  };
}

/** Line: versions submitted per week. */
function versionsPerWeek(t: ChartTheme, data: DashboardData): EChartsCoreOption {
  const counts = countBy(data.versions, (version) => weekOf(version.submitted_at));
  return {
    ...baseOption(t),
    xAxis: { ...(baseOption(t).xAxis as object), type: 'category', data: data.weeks.map(weekLabel), boundaryGap: false },
    yAxis: { ...(baseOption(t).yAxis as object), type: 'value' },
    series: [{ type: 'line', smooth: true, symbolSize: 6, lineStyle: { width: 2 }, data: data.weeks.map((week) => counts[week] ?? 0) }],
  };
}

/** Area: cumulative approved versions over time. */
function approvedOverTime(t: ChartTheme, data: DashboardData): EChartsCoreOption {
  let total = 0;
  const points = data.weeks.map((week) => (total += data.versions.filter((version) => version.status === 'apr' && weekOf(version.submitted_at) === week).length));
  return {
    ...baseOption(t),
    xAxis: { ...(baseOption(t).xAxis as object), type: 'category', data: data.weeks.map(weekLabel), boundaryGap: false },
    yAxis: { ...(baseOption(t).yAxis as object), type: 'value' },
    series: [
      {
        type: 'line',
        smooth: true,
        showSymbol: false,
        lineStyle: { width: 2, color: t.palette[4] },
        areaStyle: { color: t.palette[4], opacity: 0.25 },
        data: points,
      },
    ],
  };
}

/** Heat map: share of tasks approved, by stage and sequence. */
function approvalHeatmap(t: ChartTheme, data: DashboardData): EChartsCoreOption {
  const cells = data.shotStages.flatMap((stage, y) =>
    data.sequences.map((sequence, x) => {
      const list = data.topTasks.filter(
        (task) => task.stage === stage.code && data.shots.some((shot) => shot.id === task.link && shot.sequence === sequence.id),
      );
      return [x, y, list.length ? Math.round((100 * list.filter((task) => task.status === 'apr').length) / list.length) : 0];
    }),
  );
  return {
    ...baseOption(t),
    grid: { left: 8, right: 12, top: 8, bottom: 36, containLabel: true },
    tooltip: { ...(baseOption(t).tooltip as object), formatter: (point: { value: number[] }) => `${point.value[2]}% approved` },
    xAxis: { ...(baseOption(t).xAxis as object), type: 'category', data: data.sequences.map((sequence) => sequence.name), splitArea: { show: false } },
    yAxis: { ...(baseOption(t).yAxis as object), type: 'category', data: data.shotStages.map((stage) => stage.label) },
    visualMap: {
      min: 0,
      max: 100,
      orient: 'horizontal',
      left: 'center',
      bottom: 0,
      itemHeight: 80,
      itemWidth: 10,
      text: ['100%', '0%'],
      textStyle: { color: t.muted, fontSize: 11 },
      inRange: { color: [t.surface, t.accent] },
    },
    series: [{ type: 'heatmap', data: cells, label: { show: true, color: t.text, fontSize: 11, formatter: (point: { value: number[] }) => `${point.value[2]}` }, itemStyle: { borderColor: t.line, borderWidth: 1 } }],
  };
}

/** Combo: logged days as columns, bid days as a line, per stage. */
function bidVsLogged(t: ChartTheme, data: DashboardData): EChartsCoreOption {
  const sum = (stage: string, key: 'bid_days' | 'logged_days') =>
    Math.round(data.topTasks.filter((task) => task.stage === stage).reduce((total, task) => total + task[key], 0) * 10) / 10;
  return {
    ...baseOption(t),
    xAxis: { ...(baseOption(t).xAxis as object), type: 'category', data: data.stages.map((stage) => stage.shortLabel || stage.label) },
    yAxis: { ...(baseOption(t).yAxis as object), type: 'value', name: 'days', nameTextStyle: { color: t.subtle, fontSize: 11 } },
    series: [
      { type: 'bar', name: 'Logged', barWidth: '45%', itemStyle: { color: t.palette[0], borderRadius: [3, 3, 0, 0] }, data: data.stages.map((stage) => sum(stage.code, 'logged_days')) },
      { type: 'line', name: 'Bid', symbolSize: 6, lineStyle: { width: 2, color: t.palette[2] }, itemStyle: { color: t.palette[2] }, data: data.stages.map((stage) => sum(stage.code, 'bid_days')) },
    ],
  };
}

const WIDGETS: Array<{ title: string; source: string; kind: string; icon: string; reads: Reads; build: (t: ChartTheme, data: DashboardData) => EChartsCoreOption }> = [
  { title: 'Shots by status', source: 'Shots', kind: 'Pie', icon: 'chart-pie', reads: { shots: ['status'] }, build: shotsByStatus },
  { title: 'Tasks by status', source: 'Tasks', kind: 'Donut', icon: 'chart-pie', reads: { topTasks: ['status'] }, build: tasksByStatus },
  { title: 'Bid vs logged days by stage', source: 'Tasks, grouped by Stage', kind: 'Line + column', icon: 'chart-column', reads: { topTasks: ['stage', 'bid_days', 'logged_days'] }, build: bidVsLogged },
  { title: 'Total frames per sequence', source: 'Shots, sum of Total Frames', kind: 'Vertical bar', icon: 'chart-column', reads: { shots: ['sequence', 'total_frames'] }, build: framesPerSequence },
  { title: 'Open to-dos by artist', source: 'Tasks and sub-tasks', kind: 'Horizontal bar', icon: 'chart-bar', reads: { allTasks: ['todos', 'assigned_to'] }, build: todosByArtist },
  { title: 'Task status by stage', source: 'Tasks, grouped by Stage', kind: 'Stacked bar', icon: 'chart-column', reads: { topTasks: ['stage', 'status'] }, build: statusByStage },
  { title: 'Versions submitted per week', source: 'Versions', kind: 'Line', icon: 'chart-line', reads: { versions: ['submitted_at'] }, build: versionsPerWeek },
  { title: 'Approved versions, cumulative', source: 'Versions', kind: 'Area', icon: 'chart-area', reads: { versions: ['submitted_at', 'status'] }, build: approvedOverTime },
  { title: 'Approval by stage and sequence', source: 'Tasks, % approved', kind: 'Heat map', icon: 'grid-3x3', reads: { shots: ['sequence'], topTasks: ['stage', 'status', 'link'] }, build: approvalHeatmap },
];

function ChartDashboard({
  title,
  crumbs,
  projectId,
  canRead,
}: {
  title: string;
  crumbs: string[];
  projectId: string | null;
  canRead: CanRead;
}) {
  const height = { height: 'var(--sgp-row-compact)' };
  const data = dashboardData(projectId, canRead);
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div className="flex shrink-0 flex-col gap-2 border-b border-line bg-surface px-4 py-3">
        <div className="flex items-center gap-1 text-xs text-fg-subtle">
          {crumbs.map((crumb, index) => (
            <span key={crumb} className="flex items-center gap-1">
              {index > 0 && <Icon name="chevron-right" size={12} />}
              <span className={index === crumbs.length - 1 ? 'text-fg-muted' : undefined}>{crumb}</span>
            </span>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <h1 className="mr-2 text-xl font-semibold">{title}</h1>
          <span className="text-sm text-fg-subtle">
            3 rows by 3 columns, 9 widgets
            {data.restricted > 0 && `. ${excludesNote(data.restricted, 'records', 'record')}`}
          </span>
          <span
            className="ml-auto inline-flex items-center gap-1.5 rounded-md border border-line-strong px-2.5 text-sm text-fg-muted"
            style={height}
            title="Edit layout. Layout editing is not available in this prototype yet."
          >
            <Icon name="layout-dashboard" /> Edit layout
          </span>
          <AddButton label="Widget" />
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-auto bg-canvas p-3">
        <div className="grid grid-cols-3 gap-3">
          {WIDGETS.map((widget) => ({ ...widget, ...readableFor(data, widget.reads) })).map((widget) => (
            <section key={widget.title} className="flex flex-col gap-2 rounded-lg border border-line bg-surface-raised p-3">
              <header className="flex items-start gap-2">
                <Icon name={widget.icon} size={14} className="mt-0.5 text-fg-subtle" />
                <div className="flex min-w-0 flex-col">
                  <h2 className="truncate text-sm font-semibold">{widget.title}</h2>
                  <span className="truncate text-xs text-fg-subtle">
                    {widget.source}
                    {widget.left > 0 && `. ${excludesNote(widget.left, 'records', 'record')}`}
                  </span>
                </div>
                <span className="ml-auto shrink-0 rounded-sm bg-surface-sunken px-1.5 text-xs text-fg-muted">{widget.kind}</span>
              </header>
              <div className="h-56">
                <Chart build={(theme) => widget.build(theme, widget.data)} label={`${widget.kind}: ${widget.title}`} />
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}

function dashboardCrumbs(page: DashboardPageDef): string[] {
  const scope = resolvePageScope(page);
  const projectLabel = scope.level === 'project' ? (projects.find((project) => project.id === scope.projectId)?.name ?? scope.projectId) : company.name;
  return [projectLabel, ...pageFolderPath(page), page.name];
}

export function DashboardPage({ page, canRead = () => true }: { page?: DashboardPageDef; canRead?: CanRead }) {
  const height = { height: 'var(--sgp-row-compact)' };
  if (page?.id === 'pg-studio-dashboard') {
    return <ChartDashboard title="Studio dashboard" crumbs={dashboardCrumbs(page)} projectId={null} canRead={canRead} />;
  }
  if (!page || page.id === 'pg-lmp-producer-dashboard') {
    return <ChartDashboard title="Producer dashboard" crumbs={page ? dashboardCrumbs(page) : ['The Last Lamplighter', 'Budget', 'Producer dashboard']} projectId={LAMPLIGHTER_ID} canRead={canRead} />;
  }
  const crumbs = dashboardCrumbs(page);
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div className="flex shrink-0 flex-col gap-2 border-b border-line bg-surface px-4 py-3">
        <div className="flex items-center gap-1 text-xs text-fg-subtle" aria-label="Breadcrumb">
          {crumbs.map((crumb, index) => (
            <span key={crumb} className="flex items-center gap-1">
              {index > 0 && <Icon name="chevron-right" size={12} />}
              <span className={index === crumbs.length - 1 ? 'text-fg-muted' : undefined}>{crumb}</span>
            </span>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <h1 className="mr-2 text-xl font-semibold">{page.name}</h1>
          <span className="text-sm text-fg-subtle">
            {page.rows} {page.rows === 1 ? 'row' : 'rows'} by {page.cols} {page.cols === 1 ? 'column' : 'columns'}, {page.widgets.length}{' '}
            {page.widgets.length === 1 ? 'widget' : 'widgets'}
          </span>
          <span
            className="ml-auto inline-flex items-center gap-1.5 rounded-md border border-line-strong px-2.5 text-sm text-fg-muted"
            style={height}
            title="Edit layout. Layout editing is not available in this prototype yet."
          >
            <Icon name="layout-dashboard" /> Edit layout
          </span>
          <AddButton label="Widget" />
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-auto bg-canvas p-3">
        <div className={`grid gap-3`} style={{ gridTemplateColumns: `repeat(${page.cols}, minmax(0, 1fr))` }}>
          {page.widgets.map((widget) => (
            <section
              key={widget.id}
              className="flex flex-col gap-2 rounded-lg border border-line bg-surface-raised p-3"
              style={{ gridColumn: `span ${widget.colSpan ?? 1}` }}
            >
              <header className="flex items-start gap-2">
                <Icon name="layout-dashboard" size={14} className="mt-0.5 text-fg-subtle" />
                <div className="flex min-w-0 flex-col">
                  <h2 className="truncate text-sm font-semibold">{widget.title}</h2>
                  <span className="truncate text-xs text-fg-subtle">{widget.query.table}</span>
                </div>
                <span className="ml-auto shrink-0 rounded-sm bg-surface-sunken px-1.5 text-xs text-fg-muted">{widget.kind}</span>
              </header>
              <p className="text-sm text-fg-muted">This widget reads {widget.query.table}.</p>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
