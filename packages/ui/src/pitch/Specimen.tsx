import {
  company,
  folders,
  people,
  permissionsFor,
  type EffectiveField,
  normalizeFilterGroups,
  normalizeGroupMatch,
  projectConditionalFormats,
  resolveTableConfig,
  sameScope,
  tables,
  type ConditionalFormat,
  type Task,
  type StatusDisplay,
  type TablePage,
  type TableView,
  type ViewDisplay,
} from '@sgp/mock-data';
import { useCallback, useMemo, useState, type MouseEvent, type ReactNode } from 'react';
import { recordMatchesFilterGroups } from './filterMatch';
import { relatedField, withRelatedValues } from './relatedFields';
import { ColumnMenu } from './ColumnMenu';
import { ManageFieldsDialog, type DraftField } from './ManageFieldsDialog';
import { resolveReplacement } from './StatusConfig';
import { ConditionalFormatDialog } from './ConditionalFormatDialog';
import { ComponentStrip } from './ComponentStrip';
import type { Direction } from './directions';
import { GanttZoomSlider, type GanttLayout } from './Gantt';
import { Icon } from './Icon';
import { NavTreeSpecimen, type NavMode } from './NavTreeSpecimen';
import { NoteDetail } from './NoteDetail';
import { PageMenu } from './PageMenu';
import { completeLayout, layoutChanges, layoutFromPage, pageWithLayout, type PageLayout } from './pageLayout';
import { KanbanFieldSelect } from './RecordPage';
import { DashboardPage } from './Dashboard';
import { IssueDetail } from './IssueDetail';
import { TableGrid } from './TableGrid';
import { kanbanFields, CardsView, KanbanView, ThumbsView } from './RecordViews';
import { DEFAULT_GANTT_COLUMNS, TASKS_PAGE_ID, TasksGantt } from './TasksPage';
import { canWrap, toggleWrap, type WrapPlace } from './wrap';
import { isShotView, withViewDisplay, type ShotView } from './viewDisplay';
import { nextSort } from './columns';
import { choiceOptions, notes, parentStatusChanges, tasks as allTasks } from '@sgp/mock-data';
import { LinkedRecordsPage, RecordDetail, type RecordSource } from './RecordDetail';
import { RecordNavContext, type RecordNav } from './recordNav';
import { findRecord, idsOfValue, recordById, recordName, recordsOf, tableLabel, type AnyRecord } from './records';
import { QuerySourceContext, splitParent, type QuerySource } from './queryFields';
import { ProjectFieldsContext, statusFieldIn, type FieldsOf } from './projectFields';
import { conditionBlock, EditBlockContext, type EditBlock } from './editRules';
import { useProjectRoles } from './roleStore';
import type { Breadcrumb } from './Breadcrumbs';
import { noteSubject } from './notes';
import { AddButton, CardColumnsPicker, clampColumns, clampKanbanColumns, KANBAN_COLUMNS, SearchField, ThumbSizeSlider, ViewSwitcher } from './PageControls';
import {
  copyShots,
  DeleteRecordsDialog,
  exportShotsCsv,
  PasteRecordsDialog,
  planPaste,
  RecordActionMenu,
  shotClip,
  useCopiedShots,
} from './recordActions';
import { groupingLabel, taskGroupFields } from './grouping';
import { getTablePage, tablePageById, withGrouping, withRecordEdits, withRecordPatches, withSort, VIEW_LABEL, type TablePageModel } from './tablePage';
import { countLabel, tableKind } from './tableKind';
import {
  analyzeQuickFilters,
  applyQuickFilter,
  emptyQuickFilter,
  QuickFilterPanel,
  quickFilterActive,
  type QuickFilterState,
} from './QuickFilterPanel';

const SHOTS_PAGE_ID = 'pg-lmp-shots';
const DASHBOARD_PAGE_ID = 'pg-lmp-producer-dashboard';
const NAV_MODE_KEY = 'sgp.navMode';

const PROJECT_ID = 'prj01';

export type SpecimenPage = 'shots' | 'tasks' | 'dashboard';

/** A link value after its field's tables changed: only ids still found in those tables stay. */
function fitLinks(value: unknown, field: EffectiveField) {
  const ids = (Array.isArray(value) ? value : value == null || value === '' ? [] : [value]).map(String).filter((id) => findRecord(field.linkTo ?? [], id));
  return field.type === 'entity' ? ids[0] : ids;
}

export type SpecimenDetail =
  | { kind: 'note'; id: string }
  | { kind: 'issue'; id: string }
  | { kind: 'record'; table: string; id: string; tab?: string }
  | { kind: 'linked'; field: EffectiveField; ids: string[]; owner: string };

type PerTable<T> = Partial<Record<string, T>>;

/** Threaded tables open as a thread; every other record opens on the record detail page. */
function openable(detail: SpecimenDetail): SpecimenDetail {
  if (detail.kind !== 'record' || !tableKind(detail.table, PROJECT_ID)?.threaded) return detail;
  return detail.table === 'Note' ? { kind: 'note', id: detail.id } : { kind: 'issue', id: detail.id };
}

function TopBar({ viewerId }: { viewerId: string }) {
  const viewer = people.find((p) => p.id === viewerId);
  const initials = (viewer?.name ?? '?').split(' ').map((w) => w[0]).join('').slice(0, 2);
  return (
    <header className="flex h-10 shrink-0 items-center gap-4 bg-chrome px-3 text-chrome-fg">
      <span className="flex items-center gap-2 font-semibold tracking-tight">
        <Icon name="clapperboard" size={16} /> SGPipeline
      </span>
      <span className="text-sm text-chrome-muted">{company.name}</span>
      <label className="mx-auto flex h-7 w-96 items-center gap-2 rounded-md border border-chrome-muted/30 bg-chrome-fg/10 px-2 text-sm text-chrome-muted">
        <Icon name="search" className="shrink-0" />
        <input
          aria-label="Global search"
          placeholder="Global search"
          className="min-w-0 flex-1 bg-transparent text-chrome-fg outline-none placeholder:text-chrome-muted"
        />
        <kbd className="font-mono text-xs">⌘K</kbd>
      </label>
      <span className="flex items-center gap-3 text-chrome-muted">
        <Icon name="sparkles" size={16} />
        <Icon name="inbox" size={16} />
        <Icon name="bell" size={16} />
        <span
          className="flex size-7 items-center justify-center rounded-full bg-accent text-xs font-semibold text-fg-inverse"
          title={viewer?.name}
        >
          {initials}
        </span>
      </span>
    </header>
  );
}

function PageHeader({
  title,
  folder,
  pageMenu,
  summary,
  searchLabel,
  addLabel,
  views,
  view,
  onView,
  controls,
  groupingLabel,
  onGroup,
  filtersOpen,
  filtersActive,
  onFilters,
}: {
  title: string;
  folder: string;
  pageMenu?: ReactNode;
  summary: string;
  searchLabel: string;
  addLabel: string;
  views: TableView[];
  view: TableView;
  onView: (view: TableView) => void;
  controls?: ReactNode;
  /** Fields the page is grouped by, in order. Absent when it is not grouped. */
  groupingLabel?: string;
  /** Absent where grouping lives in Page > Configure instead (Shots page). */
  onGroup?: () => void;
  /** Quick filters panel (Shots page). */
  filtersOpen?: boolean;
  filtersActive?: boolean;
  onFilters?: () => void;
}) {
  const height = { height: 'var(--sgp-row-compact)' };
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-x-2 gap-y-2 border-b border-line bg-surface px-4 py-2.5">
      <nav className="flex min-w-0 items-center gap-1 text-xs text-fg-subtle" aria-label="Breadcrumb">
        <span className="shrink-0">The Last Lamplighter</span>
        <Icon name="chevron-right" size={12} className="shrink-0" />
        {folder !== 'The Last Lamplighter' && (
          <>
            <span className="shrink-0">{folder}</span>
            <Icon name="chevron-right" size={12} className="shrink-0" />
          </>
        )}
        <h1 className="shrink-0 text-xl font-semibold text-fg">{title}</h1>
        <span className="min-w-0 truncate pl-1 text-sm" title={summary}>
          — {summary}
        </span>
      </nav>
      <div className="ml-auto flex items-center gap-2">
        <span className="flex items-center">{controls}</span>
        <SearchField label={searchLabel} />
        {onFilters && (
          <button
            type="button"
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 text-sm ${
              filtersOpen || filtersActive
                ? 'border-accent bg-accent-subtle text-fg'
                : 'border-line-strong text-fg-muted hover:bg-row-hover hover:text-fg'
            }`}
            style={height}
            aria-pressed={!!filtersOpen}
            aria-haspopup="dialog"
            title={
              filtersOpen
                ? 'Filters panel is open. Click to close it.'
                : filtersActive
                  ? 'Filters are on. Click to open the filters panel.'
                  : 'Open filters: quick ticks and search on the fields shown on this page.'
            }
            onClick={onFilters}
          >
            <Icon name="list-filter" size={14} />
            Filters
            {filtersActive && !filtersOpen && (
              <span className="size-1.5 rounded-full bg-accent" aria-hidden title="Filters are active" />
            )}
          </button>
        )}
        {onGroup && (
          <button
            className="inline-flex items-center gap-1.5 rounded-md border border-line-strong px-2.5 text-sm text-fg-muted hover:bg-row-hover hover:text-fg"
            style={height}
            aria-haspopup="dialog"
            title={groupingLabel ? `Grouped by ${groupingLabel}. Click to change the grouping.` : 'Not grouped. Click to group this page.'}
            onClick={onGroup}
          >
            <Icon name="sliders-horizontal" /> Group
            {groupingLabel && <span className="font-medium text-fg">{groupingLabel}</span>}
          </button>
        )}
        <ViewSwitcher views={views} view={view} onView={onView} />
        <AddButton label={addLabel} />
        {pageMenu}
      </div>
    </div>
  );
}

/** States plainly what a gantt is showing: always tasks, with the grouping in use. */
function GanttScope({ text }: { text: string }) {
  return (
    <div className="flex shrink-0 items-center gap-2 border-b border-line bg-surface-sunken px-4 py-1.5 text-xs text-fg-muted">
      <Icon name="chart-gantt" size={13} className="text-fg-subtle" />
      {text}
      <span className="ml-auto text-fg-subtle">Right-click the timeline to show fields beside the bars.</span>
    </div>
  );
}

export interface SpecimenProps {
  direction: Direction;
  theme: 'dark' | 'light';
  initialPage?: SpecimenPage;
  initialView?: TableView;
  initialStatusDisplay?: StatusDisplay;
  initialNavMode?: NavMode;
  initialNavOpen?: boolean;
  initialDetail?: SpecimenDetail;
  showComponents?: boolean;
  height?: number;
  /** Whose permissions decide the Page menu options. */
  viewerId?: string;
  /** Conditional formats the Shots page starts with (as saved). */
  initialFormats?: ConditionalFormat[];
  /** Opens the conditional formatting dialog from this column on load. */
  initialFormatColumn?: string;
  /** Project-wide formats for Shots in this project. */
  initialProjectFormats?: ConditionalFormat[];
  /** Opens Manage fields or Configure views on load. */
  initialFieldsOpen?: boolean;
  /** Which dialog opens with initialFieldsOpen: Manage fields or Configure views. */
  initialFieldsMode?: 'fields' | 'view';
  /** Configure tab to open: Data, Display (default), or Conditional formatting. `group` opens Display (group/sort sits above the preview). */
  initialFieldsSection?: 'fields' | 'formats' | 'group' | 'data' | 'summary';
}

export function Specimen({
  direction,
  theme,
  initialPage = 'shots',
  initialView,
  initialStatusDisplay,
  initialNavMode,
  initialNavOpen = false,
  initialDetail,
  showComponents = true,
  height = 600,
  viewerId = 'p01',
  initialFormats,
  initialFormatColumn,
  initialProjectFormats,
  initialFieldsOpen = false,
  initialFieldsMode = 'view',
  initialFieldsSection = 'fields',
}: SpecimenProps) {
  const initialPageId = initialPage === 'tasks' ? TASKS_PAGE_ID : initialPage === 'dashboard' ? DASHBOARD_PAGE_ID : SHOTS_PAGE_ID;
  // Session edits, kept per table so every table page works the same way.
  const [recordPatches, setRawRecordPatches] = useState<PerTable<Record<string, Partial<AnyRecord>>>>({});
  type RecordPatches = PerTable<Record<string, Partial<AnyRecord>>>;
  /** Every edit settles parent tasks again, so a task with sub-tasks always shows the status they give it. */
  const setRecordPatches = (change: (all: RecordPatches) => RecordPatches) =>
    setRawRecordPatches((before) => {
      const all = change(before);
      const statusField = statusFieldIn(projectFields, 'Task', PROJECT_ID);
      const order = choiceOptions(statusField).map((value) => value.code);
      const patched = allTasks.map((task) => ({ ...task, ...all.Task?.[task.id] }) as Task);
      const settled = Object.entries(parentStatusChanges(patched, order));
      if (settled.length === 0) return all;
      const next = { ...all.Task };
      for (const [id, status] of settled) next[id] = { ...next[id], status };
      return { ...all, Task: next };
    });
  const [addedRecords, setAddedRecords] = useState<PerTable<AnyRecord[]>>({});
  const [removedRecordIds, setRemovedRecordIds] = useState<PerTable<string[]>>({});
  const [customFieldsBy, setCustomFieldsBy] = useState<PerTable<EffectiveField[]>>({});
  const [removedFieldsBy, setRemovedFieldsBy] = useState<PerTable<string[]>>({});
  const [fieldPatchesBy, setFieldPatchesBy] = useState<PerTable<Record<string, Partial<EffectiveField>>>>({});
  const [projectFormatsBy, setProjectFormatsBy] = useState<PerTable<ConditionalFormat[]>>({});
  const [quickFilterOpen, setQuickFilterOpen] = useState(false);
  const [quickFilter, setQuickFilter] = useState<QuickFilterState>(() => emptyQuickFilter());
  const [fieldsOpen, setFieldsOpen] = useState(initialFieldsOpen);
  const [fieldsStart, setFieldsStart] = useState<string | undefined>(undefined);
  // The same dialog, two ways in: Manage fields (configuration) and Page > Configure (display options).
  const [fieldsMode, setFieldsMode] = useState<'fields' | 'view'>(initialFieldsMode);
  const [fieldsSection, setFieldsSection] = useState<'fields' | 'formats' | 'group' | 'data' | 'summary'>(initialFieldsSection);
  const openFields = (mode: 'fields' | 'view', field?: string, section: 'fields' | 'formats' | 'group' | 'data' | 'summary' = 'fields') => {
    setFieldsMode(mode);
    setFieldsStart(field);
    setFieldsSection(section);
    setFieldsOpen(true);
  };
  const [projectRoles] = useProjectRoles();
  const [locks, setLocks] = useState<Record<string, 'locked' | 'system'>>({ sh010_10: 'locked', sh030_30: 'system' });
  const copiedRecords = useCopiedShots();
  const [recordMenu, setRecordMenu] = useState<
    { kind: 'records'; x: number; y: number; shots: AnyRecord[] } | { kind: 'paste'; x: number; y: number } | null
  >(null);
  const [recordConfirm, setRecordConfirm] = useState<{ kind: 'delete'; shots: AnyRecord[] } | { kind: 'paste' } | null>(null);
  const recordActions = {
    onRecords: (event: MouseEvent, shots: AnyRecord[]) => setRecordMenu({ kind: 'records', x: event.clientX, y: event.clientY, shots }),
    onBlank: (event: MouseEvent) => {
      if (copiedRecords) setRecordMenu({ kind: 'paste', x: event.clientX, y: event.clientY });
    },
  };
  const [detail, setDetail] = useState<SpecimenDetail | null>(initialDetail ? openable(initialDetail) : null);
  /** Pages opened from links, so Back returns to the page the link was on. */
  const [trail, setTrail] = useState<Array<SpecimenDetail | null>>([]);
  const goTo = (next: SpecimenDetail) => {
    setTrail((all) => [...all, detail]);
    setDetail(next);
  };
  const goBack = () => {
    setDetail(trail[trail.length - 1] ?? null);
    setTrail(trail.slice(0, -1));
  };
  const closeDetail = () => {
    setTrail([]);
    setDetail(null);
  };
  const recordNav: RecordNav = {
    openRecord: (table, id) => goTo(openable({ kind: 'record', table, id })),
    openLinked: ({ field, ids, owner }) => goTo({ kind: 'linked', field, ids, owner }),
  };
  const [navMode, setNavModeState] = useState<NavMode>(
    () => initialNavMode ?? ((typeof localStorage !== 'undefined' && (localStorage.getItem(NAV_MODE_KEY) as NavMode)) || 'docked'),
  );
  const setNavMode = (mode: NavMode) => {
    setNavModeState(mode);
    if (typeof localStorage !== 'undefined') localStorage.setItem(NAV_MODE_KEY, mode);
  };
  const [navOpen, setNavOpen] = useState(initialNavOpen);
  const [navOverlayHost, setNavOverlayHost] = useState<HTMLDivElement | null>(null);
  const [menu, setMenu] = useState<{ x: number; y: number; field: string; label: string } | null>(null);
  const closeMenu = useCallback(() => setMenu(null), []);
  const [formatColumn, setFormatColumn] = useState<string | null>(initialFormatColumn ?? null);

  // Each table page has the layout it was saved with and the layout on screen; they differ when the page is dirty.
  const [extraPages, setExtraPages] = useState<TablePage[]>([]);
  const [pageNames, setPageNames] = useState<Record<string, string>>({});
  /** Schema display names for tables, edited in Configure > Data. System codes do not change. */
  const [tableLabels, setTableLabels] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState<Record<string, PageLayout>>(() => {
    const start = tablePageById(initialPageId);
    if (!start) return {};
    return {
      [initialPageId]: layoutFromPage(start, {
        ...(initialView ? { view: initialView } : {}),
        ...(initialStatusDisplay ? { statusDisplay: initialStatusDisplay } : {}),
        ...(initialFormats ? { formats: initialFormats } : {}),
      }),
    };
  });
  const [drafts, setDrafts] = useState<Record<string, PageLayout>>(saved);
  const [pageId, setPageId] = useState(initialPageId);
  const tablePage = (id: string) => extraPages.find((p) => p.id === id) ?? tablePageById(id);
  const namedPage = (id: string) => {
    const base = tablePage(id);
    if (!base) return base;
    const name = pageNames[id];
    return name && name !== base.name ? { ...base, name } : base;
  };
  const current = namedPage(pageId);
  // The dashboard has no table; the page data below still needs one, so it reads the Shots page underneath.
  const dataPage = current ?? tablePageById(SHOTS_PAGE_ID)!;
  const table = dataPage.query.table;
  const savedLayout = saved[pageId] ?? layoutFromPage(dataPage);
  const layoutNow = drafts[pageId] ?? savedLayout;
  const draft = completeLayout(layoutNow, current);
  const update = (change: (layout: PageLayout) => Partial<PageLayout>) =>
    setDrafts((all) => {
      const base = all[pageId] ?? savedLayout;
      return { ...all, [pageId]: { ...base, ...change(base) } };
    });

  const basePage = getTablePage(dataPage);
  const kind = basePage.kind;
  const projectId = basePage.projectId ?? PROJECT_ID;
  // Field changes belong to one project: its values, formulas, and custom fields never reach another project.
  const scoped = (code: string) => `${projectId}:${code}`;
  const customFields = customFieldsBy[scoped(table)] ?? [];
  const fieldPatches = fieldPatchesBy[scoped(table)] ?? {};
  const removedFieldCodes = removedFieldsBy[table] ?? [];
  const projectFormats =
    projectFormatsBy[table] ??
    (table === tablePageById(initialPageId)?.query.table ? initialProjectFormats : undefined) ??
    projectConditionalFormats.find((p) => p.projectId === projectId && p.table === table)?.formats ??
    [];
  const setProjectFormats = (formats: ConditionalFormat[]) => setProjectFormatsBy((all) => ({ ...all, [table]: formats }));
  const patchRecord = (id: string, patch: Partial<AnyRecord>) =>
    setRecordPatches((all) => ({ ...all, [table]: { ...all[table], [id]: { ...all[table]?.[id], ...patch } } }));
  const recordsEdited = withRecordEdits(basePage, addedRecords[table] ?? [], removedRecordIds[table] ?? []);
  const pageSort = draft.sort ?? dataPage.query.sort ?? [];
  // Field edits (status order, formulas) apply before sorting and grouping, so both follow them.
  const patchedFields = recordsEdited.fields.map((field) => ({ ...field, ...fieldPatches[field.code] }));
  // Fields of linked records the page shows (Project > Created by), each read through its link.
  const relatedUsed = [
    ...new Set(
      [
        draft.columns,
        draft.cardHeader,
        draft.cardBody,
        draft.thumbInside,
        draft.thumbBelow,
        draft.kanbanHeader,
        draft.kanbanBody,
        draft.grouping.map((level) => level.field),
        pageSort.map((level) => level.field),
        Object.values(draft.viewDisplay ?? {}).flatMap((view) => [...(view?.grouping ?? []), ...(view?.sort ?? [])].map((level) => level.field)),
      ].flat(),
    ),
  ]
    .map((code) => relatedField(code, patchedFields, projectId))
    .filter((field): field is EffectiveField => !!field);
  const sortFields = [...patchedFields, ...customFields, ...relatedUsed];
  const patchedPage = withRecordPatches(recordsEdited, recordPatches[table] ?? {});
  const queryGroups = draft.queryFilterGroups ?? normalizeFilterGroups(dataPage.query);
  const groupMatch = draft.queryGroupMatch ?? normalizeGroupMatch(dataPage.query);
  const queried = patchedPage.allRecords
    .filter((record) => recordMatchesFilterGroups(record, queryGroups, groupMatch, { fields: patchedFields, projectId }))
    .map((record) => withRelatedValues(record, relatedUsed));
  const quickFilterColumns = useMemo(() => {
    const codes = draft.columns ?? dataPage.query.columns ?? [];
    return codes
      .map(
        (code) =>
          patchedFields.find((field) => field.code === code) ??
          customFields.find((field) => field.code === code) ??
          relatedUsed.find((field) => field.code === code),
      )
      .filter((field): field is EffectiveField => !!field);
  }, [draft.columns, patchedFields, customFields, relatedUsed, dataPage.query.columns]);
  const quickFilterSections = useMemo(() => analyzeQuickFilters(queried, quickFilterColumns, sortFields), [queried, quickFilterColumns, sortFields]);
  const afterQuickFilter = useMemo(
    () => applyQuickFilter(queried, quickFilterSections, quickFilter, sortFields),
    [queried, quickFilterSections, quickFilter, sortFields],
  );
  const pageBase: TablePageModel = {
    ...patchedPage,
    allRecords: afterQuickFilter,
    fields: patchedFields,
    fieldByCode: (code: string) =>
      patchedFields.find((field) => field.code === code) ??
      relatedUsed.find((field) => field.code === code),
  };
  const model = withGrouping(withSort(pageBase, pageSort, sortFields), draft.grouping);
  const filtersAreActive = quickFilterActive(quickFilter);
  const page: 'table' | 'dashboard' = current ? 'table' : 'dashboard';
  const statusDisplay = draft.statusDisplay;
  const setStatusDisplay = (value: StatusDisplay) => update(() => ({ statusDisplay: value }));
  const setView = (view: TableView) => update(() => ({ view }));
  const setThumbSize = (thumbSize: number) => update(() => ({ thumbSize }));
  const stepCardColumns = (delta: number) => update((l) => ({ cardColumns: clampColumns(l.cardColumns + delta) }));
  const setZoom = (zoom: number) => update(() => ({ zoom }));
  const onRecordCommand = (command: 'copy' | 'export' | 'delete', shots: AnyRecord[]) => {
    if (command === 'copy') copyShots(model, shots, statusDisplay);
    else if (command === 'export') exportShotsCsv(shotClip(model, shots, statusDisplay));
    else setRecordConfirm({ kind: 'delete', shots });
  };
  // A card, kanban card, or thumbnail shows a field in one place: showing it in one part takes it out of the other.
  const placeIn = (list: string[], other: string[], code: string) =>
    list.includes(code) ? { list: list.filter((item) => item !== code), other } : { list: [...list, code], other: other.filter((item) => item !== code) };
  const toggleCardBody = (code: string) =>
    update((layout) => {
      const { list, other } = placeIn(layout.cardBody ?? draft.cardBody, layout.cardHeader ?? draft.cardHeader, code);
      return { cardBody: list, cardHeader: other };
    });
  const toggleKanbanBody = (code: string) =>
    update((layout) => {
      const { list, other } = placeIn(layout.kanbanBody ?? draft.kanbanBody ?? [], layout.kanbanHeader ?? draft.kanbanHeader, code);
      return { kanbanBody: list, kanbanHeader: other };
    });
  /** Who may edit records, and each record's lock: shared by the table, cards, kanban, and thumbnails. */
  const recordEditProps = {
    lockOf: (id: string) => locks[id] ?? 'open',
    onEditRecord: permissionsFor(viewerId).readOnly ? undefined : patchRecord,
    onToggleLock: permissionsFor(viewerId).managesSchema
      ? (id: string) =>
          setLocks((all) => {
            const currentLock = all[id] ?? 'open';
            if (currentLock === 'system') return all;
            const next = { ...all };
            if (currentLock === 'locked') delete next[id];
            else next[id] = 'locked';
            return next;
          })
      : undefined,
  };
  const toggleCardHeader = (code: string) =>
    update((layout) => {
      const { list, other } = placeIn(layout.cardHeader ?? draft.cardHeader, layout.cardBody ?? draft.cardBody, code);
      return { cardHeader: list, cardBody: other };
    });
  const toggleKanbanHeader = (code: string) =>
    update((layout) => {
      const { list, other } = placeIn(layout.kanbanHeader ?? draft.kanbanHeader, layout.kanbanBody ?? draft.kanbanBody ?? [], code);
      return { kanbanHeader: list, kanbanBody: other };
    });
  const placeThumbField = (zone: 'inside' | 'below', code: string) =>
    update((layout) => {
      if (zone === 'inside') {
        const { list, other } = placeIn(layout.thumbInside, layout.thumbBelow, code);
        return { thumbInside: list, thumbBelow: other };
      }
      const { list, other } = placeIn(layout.thumbBelow, layout.thumbInside, code);
      return { thumbBelow: list, thumbInside: other };
    });
  const toggleWrapIn = (place: WrapPlace, code: string) => update((layout) => ({ wrap: toggleWrap(layout.wrap ?? draft.wrap, place, code) }));
  const columnProps = {
    columnOrder: draft.columns,
    columnWidths: draft.widths,
    onColumnOrder: (columns: string[]) => update(() => ({ columns })),
    onColumnWidth: (code: string, width: number, pinned: Record<string, number> = {}) =>
      update((l) => ({ widths: { ...l.widths, ...pinned, [code]: width } })),
  };

  const ganttProps = { layout: draft.gantt, onLayout: (gantt: GanttLayout) => update(() => ({ gantt })) };
  const canFormat =
    !!current && (current.shared ? permissionsFor(viewerId).createsSharedPages : current.ownerId === viewerId);
  const canManageSchema = permissionsFor(viewerId).managesSchema;
  const lockedField: EffectiveField = { code: 'locked', label: 'Locked', type: 'checkbox', system: true, hidden: false };
  const manageFields = [
    ...model.fields.filter((field) => !removedFieldCodes.includes(field.code)),
    ...customFields,
    ...relatedUsed,
    ...(canManageSchema ? [lockedField] : []),
  ];
  const wrapColumn = !!menu && page === 'table' && draft.view === 'table' && canWrap(manageFields.find((field) => field.code === menu.field));
  // The gantt always draws Task records: the page's own (a Tasks table) or the tasks of its records (has tasks).
  const taskFields = [
    ...(resolveTableConfig('Task', projectId)?.fields ?? []).map((field) => ({ ...field, hidden: false, ...fieldPatchesBy[scoped('Task')]?.[field.code] })),
    ...(customFieldsBy[scoped('Task')] ?? []),
  ];
  const wrapBlockedInGantt = !!menu && draft.view === 'gantt' && canWrap(taskFields.find((field) => field.code === menu.field));
  const ganttTasks: Task[] =
    kind.gantt === 'records'
      ? (model.allRecords as unknown as Task[])
      : kind.gantt === 'tasks'
        ? allTasks
            .filter((task) => model.allRecords.some((record) => record.id === task.entityId))
            .map((task) => ({ ...task, ...recordPatches.Task?.[task.id] }) as Task)
        : [];
  const patchTask = (id: string, patch: Partial<AnyRecord>) =>
    setRecordPatches((all) => ({ ...all, Task: { ...all.Task, [id]: { ...all.Task?.[id], ...patch } } }));
  /** Links a field holds to records in one table. */
  const linksTo = (records: ReadonlyArray<object>, code: string, linked: string) => {
    const ids = new Set(recordsOf(linked).map((record) => record.id));
    return records.reduce((count: number, record) => count + idsOfValue((record as Record<string, unknown>)[code]).filter((id) => ids.has(id)).length, 0);
  };
  const fieldHasValue = (records: ReadonlyArray<object>, code: string) =>
    records.some((record) => {
      const value = (record as Record<string, unknown>)[code];
      if (value == null || value === '') return false;
      if (Array.isArray(value)) return value.length > 0;
      return true;
    });
  const valueCount = (records: ReadonlyArray<object>, code: string, value: string) =>
    records.filter((record) => (record as Record<string, unknown>)[code] === value).length;
  /** Records on a status that was hidden move to the replacement the user picked. */
  const moveHiddenStatuses = (field: DraftField) => {
    const replacements = field.statusReplacements;
    if (!replacements) return;
    const moves = model.allRecords
      .map((record) => {
        const from = String(record[field.code] ?? '');
        return replacements[from] ? { id: record.id, to: resolveReplacement(from, replacements) } : null;
      })
      .filter((move): move is { id: string; to: string } => !!move);
    if (moves.length === 0) return;
    setRecordPatches((all) => {
      const next = { ...all[table] };
      for (const move of moves) next[move.id] = { ...next[move.id], [field.code]: move.to };
      return { ...all, [table]: next };
    });
  };
  // Each view can keep its own sort, grouping, status display, and number and date formats.
  const shotView: ShotView | null = isShotView(draft.view) ? draft.view : null;
  const sortFor = (view: ShotView) => draft.viewDisplay?.[view]?.sort ?? pageSort;
  const groupingFor = (view: ShotView) => draft.viewDisplay?.[view]?.grouping ?? draft.grouping;
  const statusFor = (view: ShotView) => draft.viewDisplay?.[view]?.statusDisplay ?? statusDisplay;
  const formatsIn = (view: TableView) => [...draft.formats, ...projectFormats].filter((rule) => !rule.views || rule.views.includes(view));
  const setViewDisplay = (view: ShotView, change: (current: ViewDisplay) => ViewDisplay) =>
    update((layout) => ({ viewDisplay: withViewDisplay(layout.viewDisplay ?? draft.viewDisplay, view, change) }));
  const viewPage = (view: ShotView): TablePageModel => {
    const own = draft.viewDisplay?.[view];
    const shaped = (field: EffectiveField): EffectiveField => ({
      ...field,
      ...(own?.numberDisplay?.[field.code] ? { display: own.numberDisplay[field.code] } : {}),
      ...(own?.dateFormat?.[field.code] ? { dateFormat: own.dateFormat[field.code] } : {}),
    });
    const ordered = own?.sort || own?.grouping ? withGrouping(withSort(pageBase, sortFor(view), sortFields), groupingFor(view)) : model;
    const fields = manageFields.map(shaped);
    return {
      ...ordered,
      fields,
      fieldByCode: (code: string) => fields.find((field) => field.code === code),
      summaries: own?.summaries,
    };
  };
  const currentGrouping = shotView ? groupingFor(shotView) : draft.grouping;
  /** The views the page offers in its switcher: those enabled in Page > Configure, or every one the table has. */
  const enabledOf = (all: TableView[]) => (draft.enabledViews ? all.filter((item) => draft.enabledViews!.includes(item)) : all);
  const projectScope = { level: 'project' as const, projectId: PROJECT_ID };
  const projectFolders = folders.filter((f) => sameScope(f.scope, projectScope));
  const folderLabel = (p: TablePage) =>
    !p.shared ? 'My Pages' : folders.find((f) => f.id === p.folderId)?.name ?? 'The Last Lamplighter';
  const tableConfig = resolveTableConfig(table, projectId);
  const ganttIsTasks = kind.gantt === 'tasks';
  const Noun = `${kind.noun.charAt(0).toUpperCase()}${kind.noun.slice(1)}`;
  /** What a gantt of tasks calls the record each task is linked to: "Shot" on a shots page, "Link" on the Tasks page. */
  const taskLinkLabel = ganttIsTasks ? Noun : 'Link';
  const fieldLabel = (code: string) => {
    if (draft.view === 'gantt' && code === 'entityId') return taskLinkLabel;
    return (
      tableConfig?.fields.find((field) => field.code === code)?.label ??
      customFields.find((field) => field.code === code)?.label ??
      taskFields.find((field) => field.code === code)?.label ??
      code
    );
  };
  /**
   * Page columns first, then every other field by name, then fields this project hides, marked "(hidden)". Grouping and
   * sorting can use any field, shown or not.
   */
  const orderedForPicking = (pool: EffectiveField[]) => {
    const inColumns = draft.columns.map((code) => pool.find((field) => field.code === code)).filter((field): field is EffectiveField => !!field);
    const byName = (a: EffectiveField, b: EffectiveField) => a.label.localeCompare(b.label);
    const rest = pool.filter((field) => !draft.columns.includes(field.code));
    return [...inColumns, ...rest.filter((field) => !field.hidden).sort(byName), ...rest.filter((field) => field.hidden).sort(byName)].map((field) => ({
      code: field.code,
      label: field.hidden ? `${field.label} (hidden)` : field.label,
      type: field.type,
    }));
  };
  /** With the fields this project hides, and session custom fields and edits. */
  const allTableFields = () => {
    const known = new Set(manageFields.map((field) => field.code));
    const hidden = (tableConfig?.fields ?? []).filter((field) => field.hidden && !known.has(field.code));
    return [...manageFields, ...hidden];
  };

  // A record with several links groups under that set of links, for example "Ezra, Pip".
  const groupFields = () => orderedForPicking(allTableFields().filter((field) => field.type !== 'media' && field.code !== 'id'));

  /** Any field except the thumbnail and the lock, hidden ones included. */
  const tableSortFields = () => orderedForPicking(allTableFields().filter((field) => field.type !== 'media' && field.code !== 'locked'));

  const saveCopy = (name: string, where: Pick<TablePage, 'shared' | 'folderId'>) => {
    if (!current) return;
    const id = `pg-session-${extraPages.length + 1}`;
    setExtraPages((list) => [...list, pageWithLayout(current, draft, { id, name, ownerId: viewerId, ...where })]);
    setSaved((all) => ({ ...all, [id]: draft }));
    setDrafts((all) => ({ ...all, [id]: draft, [pageId]: savedLayout }));
    setPageId(id);
  };

  const pageMenu = current && (
    <PageMenu
      pageName={current.name}
      shared={current.shared}
      ownerId={current.ownerId}
      viewerId={viewerId}
      changes={layoutChanges(completeLayout(savedLayout, current), draft, fieldLabel)}
      levelLabel="The Last Lamplighter"
      folders={[{ id: '', label: 'The Last Lamplighter (top level)' }, ...projectFolders.map((f) => ({ id: f.id, label: f.name }))]}
      defaultFolderId={current.folderId ?? ''}
      onRevert={() => setDrafts((all) => ({ ...all, [pageId]: savedLayout }))}
      onSave={() => setSaved((all) => ({ ...all, [pageId]: draft }))}
      onSaveAs={(name, folderId) => saveCopy(name, { shared: true, folderId: folderId || undefined })}
      onSaveToMyPages={(name) => saveCopy(name, { shared: false, folderId: undefined })}
      onConfigure={() => openFields('view')}
    />
  );

  const activePageId = detail?.kind === 'issue' ? 'pg-issues' : pageId;
  const openPage = (id: string) => {
    if (id !== DASHBOARD_PAGE_ID && !tablePage(id)) return;
    setPageId(id);
    setQuickFilter(emptyQuickFilter());
    closeDetail();
  };
  const openRecord = (id: string) => goTo(openable({ kind: 'record', table, id }));
  const recordSource: RecordSource = {
    overrides: { [table]: patchedPage.allRecords },
    fieldsFor: (code) => (code === table ? manageFields.filter((field) => !field.related) : code === 'Task' ? taskFields : undefined),
  };
  /** Query fields read linked records with this session's edits, and open them like any link. */
  const querySource: QuerySource = {
    table,
    projectId,
    records: (code) =>
      code === table ? patchedPage.allRecords : recordsOf(code).map((record) => ({ ...record, ...recordPatches[code]?.[record.id] })),
    fieldsOf: (code) => (code === table ? manageFields.filter((field) => !field.related) : code === 'Task' ? taskFields : undefined),
    onOpen: recordNav.openRecord,
  };
  const projectFields: FieldsOf = (code, project) => {
    const key = `${project ?? ''}:${code}`;
    return [
      ...(resolveTableConfig(code, project)?.fields ?? []).map((field) => ({ ...field, ...fieldPatchesBy[key]?.[field.code] })),
      ...(customFieldsBy[key] ?? []),
    ];
  };
  /** A field the viewer may edit only under a condition reads only on records that do not meet it. */
  const editBlock: EditBlock = (record, field) => conditionBlock(projectRoles, viewerId, projectId, table, record, field, manageFields);
  const detailLabel = (item: SpecimenDetail | null | undefined): string => {
    if (!item) return current?.name ?? kind.label;
    if (item.kind === 'record') {
      const record = recordById(item.table, item.id, recordSource.overrides);
      return record ? recordName(item.table, record) : tableLabel(item.table);
    }
    if (item.kind === 'linked') return `${item.owner} ${item.field.label}`;
    return item.kind === 'note' ? 'the note' : 'the issue';
  };
  const backLabel = detailLabel(trail[trail.length - 1]);
  /** Name of one step in the path. A linked list sits right after its owner, so it reads as just the field. */
  const crumbLabel = (item: SpecimenDetail): string => {
    if (item.kind === 'linked') return item.field.label;
    if (item.kind === 'note') {
      const note = notes.find((n) => n.id === item.id);
      return note ? noteSubject(note) : 'Note';
    }
    if (item.kind === 'issue') return `#${item.id.replace('iss', '')}`;
    return detailLabel(item);
  };
  /** Steps back along the trail to an earlier page, dropping everything after it. */
  const backTo = (index: number) => {
    setDetail(trail[index] ?? null);
    setTrail(trail.slice(0, index));
  };
  /** Breadcrumbs as the path taken: the page you started on, every record you passed through, then this one. */
  const pathCrumbs = (): Breadcrumb[] => {
    const pageName = current?.name ?? kind.label;
    return [
      { label: 'The Last Lamplighter' },
      { label: current ? folderLabel(current) : 'Production' },
      { label: pageName, onClick: closeDetail, title: `Go back to ${pageName}` },
      ...trail.flatMap((item, index) =>
        item ? [{ label: crumbLabel(item), onClick: () => backTo(index), title: `Go back to ${detailLabel(item)}` }] : [],
      ),
      ...(detail ? [{ label: crumbLabel(detail) }] : []),
    ];
  };
  const rememberTab = (tab: string) => setDetail((now) => (now?.kind === 'record' ? { ...now, tab } : now));

  const detailContent = (open: SpecimenDetail) => {
    if (open.kind === 'record') {
      return (
        <RecordDetail
          key={`${open.table}-${open.id}`}
          table={open.table}
          id={open.id}
          direction={direction}
          statusDisplay={statusDisplay}
          source={recordSource}
          onBack={goBack}
          backLabel={backLabel}
          onNavigate={(id) => setDetail({ kind: 'record', table: open.table, id })}
          breadcrumbs={pathCrumbs()}
          initialTab={open.tab}
          onTab={rememberTab}
        />
      );
    }
    if (open.kind === 'linked') {
      return (
        <LinkedRecordsPage
          key={`${open.owner}-${open.field.code}`}
          field={open.field}
          ids={open.ids}
          owner={open.owner}
          direction={direction}
          statusDisplay={statusDisplay}
          source={recordSource}
          onBack={goBack}
          backLabel={backLabel}
          breadcrumbs={pathCrumbs()}
        />
      );
    }
    if (open.kind === 'issue') {
      return <IssueDetail key={open.id} issueId={open.id} direction={direction} breadcrumbs={trail.length ? pathCrumbs() : undefined} />;
    }
    return (
      <NoteDetail
        key={open.id}
        noteId={open.id}
        direction={direction}
        statusDisplay={statusDisplay}
        onBackToShot={(id) => setDetail({ kind: 'record', table: 'Shot', id, tab: 'notes' })}
        onBackToShots={closeDetail}
        breadcrumbs={trail.length ? pathCrumbs() : undefined}
      />
    );
  };

  const pageContent = () => {
    const controls =
      draft.view === 'thumb' ? (
        <ThumbSizeSlider size={draft.thumbSize} onSize={setThumbSize} />
      ) : draft.view === 'card' ? (
        <CardColumnsPicker columns={draft.cardColumns} onStep={stepCardColumns} />
      ) : draft.view === 'kanban' ? (
        <>
          <KanbanFieldSelect
            fields={kanbanFields(model.fields)}
            value={draft.kanbanField}
            onChange={(kanbanField) => update(() => ({ kanbanField }))}
          />
          <CardColumnsPicker
            columns={draft.kanbanColumns}
            min={KANBAN_COLUMNS.min}
            max={KANBAN_COLUMNS.max}
            countLabel="Kanban columns"
            onStep={(delta) => update((layout) => ({ kanbanColumns: clampKanbanColumns((layout.kanbanColumns ?? 4) + delta) }))}
          />
        </>
      ) : draft.view === 'gantt' ? (
        <GanttZoomSlider zoom={draft.zoom} onZoom={setZoom} />
      ) : null;
    const shown = model.allRecords.length;
    const counted = filtersAreActive ? `${shown} of ${countLabel(kind, queried.length)}` : countLabel(kind, shown);
    const ganttGrouping = draft.taskGrouping.length ? `, grouped by ${groupingLabel(draft.taskGrouping, fieldLabel)}` : ', not grouped';
    return (
      <>
        <PageHeader
          title={current?.name ?? kind.label}
          folder={current ? folderLabel(current) : 'Production'}
          pageMenu={pageMenu}
          summary={currentGrouping.length ? `${counted}, grouped by ${groupingLabel(currentGrouping, fieldLabel)}` : `${counted}${filtersAreActive ? '' : ', not grouped'}`}
          searchLabel={`Search ${kind.label.toLowerCase()}`}
          addLabel={Noun}
          views={enabledOf(kind.views)}
          view={draft.view}
          onView={setView}
          controls={controls}
          filtersOpen={quickFilterOpen}
          filtersActive={filtersAreActive}
          onFilters={() => setQuickFilterOpen((open) => !open)}
        />
        {draft.view === 'table' && (
          <TableGrid
            direction={direction}
            statusDisplay={statusFor('table')}
            model={viewPage('table')}
            sort={sortFor('table')}
            onSortColumn={(code) => setViewDisplay('table', (own) => ({ ...own, sort: nextSort(sortFor('table'), code) }))}
            wrapFields={draft.wrap.table}
            linkDisplay={draft.viewDisplay?.table?.linkDisplay}
            lockOf={recordEditProps.lockOf}
            onToggleLock={recordEditProps.onToggleLock}
            {...columnProps}
            formats={formatsIn('table')}
            onOpenRecord={openRecord}
            onEditRecord={recordEditProps.onEditRecord}
            recordActions={recordActions}
            onColumnContextMenu={(event, field) => setMenu({ x: event.clientX, y: event.clientY, field: field.code, label: field.label })}
            onAddFields={() => openFields('view')}
          />
        )}
        {draft.view === 'card' && (
          <CardsView
            direction={direction}
            statusDisplay={statusFor('card')}
            columns={draft.cardColumns}
            onOpenRecord={openRecord}
            model={viewPage('card')}
            showThumb={draft.cardThumb ?? true}
            thumbPlace={draft.cardThumbPlace ?? 'header'}
            recordActions={recordActions}
            formats={formatsIn('card')}
            bodyFields={draft.cardBody}
            onToggleBody={toggleCardBody}
            headerFields={draft.cardHeader}
            onToggleHeader={toggleCardHeader}
            wrap={draft.wrap}
            onToggleWrap={toggleWrapIn}
            linkDisplay={draft.viewDisplay?.card?.linkDisplay}
            onAddFields={() => openFields('view')}
            {...recordEditProps}
            onCommand={onRecordCommand}
          />
        )}
        {draft.view === 'thumb' && (
          <ThumbsView
            direction={direction}
            statusDisplay={statusFor('thumb')}
            size={draft.thumbSize}
            onOpenRecord={openRecord}
            model={viewPage('thumb')}
            recordActions={recordActions}
            formats={formatsIn('thumb')}
            insideFields={draft.thumbInside}
            belowFields={draft.thumbBelow}
            onPlace={placeThumbField}
            wrap={draft.wrap}
            onToggleWrap={toggleWrapIn}
            linkDisplay={draft.viewDisplay?.thumb?.linkDisplay}
            onAddFields={() => openFields('view')}
            {...recordEditProps}
            onCommand={onRecordCommand}
          />
        )}
        {draft.view === 'kanban' && (
          <KanbanView
            direction={direction}
            statusDisplay={statusFor('kanban')}
            fieldCode={draft.kanbanField}
            visibleColumns={draft.kanbanColumns}
            onOpenRecord={openRecord}
            model={viewPage('kanban')}
            showThumb={draft.kanbanThumb ?? true}
            thumbPlace={draft.kanbanThumbPlace ?? 'header'}
            recordActions={recordActions}
            formats={formatsIn('kanban')}
            bodyFields={draft.kanbanBody}
            onToggleBody={toggleKanbanBody}
            headerFields={draft.kanbanHeader}
            onToggleHeader={toggleKanbanHeader}
            cardOrder={draft.kanbanOrder}
            onCardOrder={(kanbanOrder) => update(() => ({ kanbanOrder }))}
            wrap={draft.wrap}
            onToggleWrap={toggleWrapIn}
            linkDisplay={draft.viewDisplay?.kanban?.linkDisplay}
            onAddFields={() => openFields('view')}
            {...recordEditProps}
            onCommand={onRecordCommand}
          />
        )}
        {draft.view === 'gantt' && kind.gantt && (
          <>
            <GanttScope
              text={
                kind.gantt === 'records'
                  ? `This gantt shows these ${kind.label.toLowerCase()}${ganttGrouping}. Bars run from each task's Start to Due.`
                  : `This gantt shows the Tasks of these ${kind.label.toLowerCase()}${ganttGrouping}. Bars run from each task's Start to Due.`
              }
            />
            <TasksGantt
              direction={direction}
              statusDisplay={statusDisplay}
              zoom={draft.zoom}
              taskList={ganttTasks}
              fields={taskFields}
              onEditTask={permissionsFor(viewerId).readOnly ? undefined : patchTask}
              levels={draft.taskGrouping}
              {...ganttProps}
              onColumnContextMenu={(event, column) => setMenu({ x: event.clientX, y: event.clientY, field: column.code, label: column.label })}
              onAddFields={() => openFields('view')}
            />
          </>
        )}
      </>
    );
  };

  const screen = (
    <div
      className={`sgp-dir-${direction.id} sgp-theme-${theme} overflow-hidden rounded-lg border border-line bg-canvas font-sans text-md text-fg`}
      style={{ colorScheme: theme }}
    >
      <TopBar viewerId={viewerId} />
      <div className="relative isolate flex" style={{ height }}>
        <NavTreeSpecimen
          activePageId={activePageId}
          onOpenPage={openPage}
          viewerId={viewerId}
          extraPages={extraPages}
          pageNames={pageNames}
          mode={navMode}
          overlayOpen={navOpen}
          overlayHost={navOverlayHost}
          onToggleDock={() => {
            setNavMode(navMode === 'docked' ? 'undocked' : 'docked');
            setNavOpen(false);
          }}
          onToggleOverlay={() => setNavOpen(!navOpen)}
        />
        <main
          className="relative z-0 isolate flex min-w-0 flex-1"
          style={{ transform: 'translateZ(0)' }}
          onMouseDown={() => navMode === 'undocked' && setNavOpen(false)}
          onContextMenu={(event) => {
            const target = event.target as HTMLElement;
            if (target.closest('[data-record-surface], [role=columnheader], [role=separator], [role=menu], [role=dialog], nav, button, a, input, textarea, select')) return;
            if (!copiedRecords) return;
            event.preventDefault();
            setRecordMenu({ kind: 'paste', x: event.clientX, y: event.clientY });
          }}
        >
          <RecordNavContext.Provider value={recordNav}>
            <div className="flex min-h-0 min-w-0 flex-1 flex-col">
              {detail ? detailContent(detail) : page === 'table' ? pageContent() : <DashboardPage />}
            </div>
          </RecordNavContext.Provider>
          {page === 'table' && !detail && (
            <QuickFilterPanel
              open={quickFilterOpen}
              onClose={() => setQuickFilterOpen(false)}
              shots={queried}
              columns={quickFilterColumns}
              fields={sortFields}
              state={quickFilter}
              onChange={setQuickFilter}
              pillStyle={direction.pillStyle}
              matchedCount={afterQuickFilter.length}
            />
          )}
        </main>
        {/* Full-shell layer after main so sticky gantt headers cannot composite above the undocked nav. */}
        <div ref={setNavOverlayHost} className="pointer-events-none absolute inset-0 z-50 isolate" />
      </div>
      {showComponents && <ComponentStrip direction={direction} />}
      {menu && (
        <div className={`sgp-dir-${direction.id} sgp-theme-${theme} font-sans text-md`}>
          <ColumnMenu
            x={menu.x}
            y={menu.y}
            columnLabel={menu.label}
            statusDisplay={fieldIsStatus(menu.field) ? (shotView ? statusFor(shotView) : statusDisplay) : undefined}
            onStatusDisplay={
              fieldIsStatus(menu.field)
                ? (value) => (shotView ? setViewDisplay(shotView, (own) => ({ ...own, statusDisplay: value })) : setStatusDisplay(value))
                : undefined
            }
            onSort={
              draft.view === 'gantt'
                ? (direction) => update((layout) => ({ gantt: { ...layout.gantt, sort: [{ field: menu.field, direction }] } }))
                : shotView
                  ? (direction) => setViewDisplay(shotView, (own) => ({ ...own, sort: [{ field: menu.field, direction }] }))
                  : undefined
            }
            onGroupBy={
              shotView && shotView !== 'kanban'
                ? () => setViewDisplay(shotView, (own) => ({ ...own, grouping: [{ field: menu.field, direction: 'asc' }] }))
                : undefined
            }
            onSummary={shotView ? () => openFields('view', menu.field, 'summary') : undefined}
            {...(() => {
              const nameColumn = draft.view === 'gantt' ? (tableKind('Task', projectId)?.nameField ?? 'name') : kind.nameField;
              if (menu.field === nameColumn) {
                return { hideBlocked: `${menu.label} names each row, so it always shows. Hide other columns instead.` };
              }
              if (draft.view === 'gantt') {
                return {
                  onHide: () =>
                    update((layout) => ({
                      gantt: { ...layout.gantt, shown: (layout.gantt?.shown ?? DEFAULT_GANTT_COLUMNS).filter((code) => code !== menu.field) },
                    })),
                };
              }
              return {
                onHide: () => update((layout) => ({ columns: (layout.columns ?? draft.columns).filter((code) => code !== splitParent(menu.field)) })),
              };
            })()}
            onConditionalFormat={canFormat ? () => openFields('view', splitParent(menu.field), 'formats') : undefined}
            conditionalFormatBlocked={
              canFormat ? undefined : 'Your permissions don\'t allow formats on this shared page. Save into My Pages to format your own copy.'
            }
            onManageFields={() => openFields('view', splitParent(menu.field), 'data')}
            onManageDisplay={() => openFields('view', splitParent(menu.field), 'fields')}
            manageDisplayTitle={`Open Page > Configure > Display on the ${VIEW_LABEL[draft.view]} tab, with ${menu.label} selected`}
            manageFieldsTitle={
              splitParent(menu.field) === menu.field
                ? `Open Page > Configure > Database with ${menu.label} selected`
                : `Open Page > Configure > Database with ${menu.label.slice(0, menu.label.lastIndexOf(': '))} selected. This column is one value of that query field.`
            }
            hideTitle={
              splitParent(menu.field) === menu.field
                ? undefined
                : `Hide ${menu.label.slice(0, menu.label.lastIndexOf(': '))} in this view. That removes every column it splits into. Show it again from the eye at the end of the headers, or Page > Configure > Display.`
            }
            wrap={wrapColumn ? (draft.wrap.table ?? []).includes(menu.field) : undefined}
            onWrap={wrapColumn ? () => toggleWrapIn('table', menu.field) : undefined}
            wrapBlocked={wrapBlockedInGantt ? 'Wrap text is not available in the gantt view.' : undefined}
            onClose={closeMenu}
          />
        </div>
      )}
      {recordMenu && (
        <RecordActionMenu
          x={recordMenu.x}
          y={recordMenu.y}
          mode={recordMenu.kind === 'paste' ? 'paste' : 'records'}
          count={recordMenu.kind === 'paste' ? (copiedRecords?.records.length ?? 0) : recordMenu.shots.length}
          onClose={() => setRecordMenu(null)}
          onCopy={
            recordMenu.kind === 'records'
              ? () => {
                  copyShots(model, recordMenu.shots, statusDisplay);
                  setRecordMenu(null);
                }
              : undefined
          }
          onExport={
            recordMenu.kind === 'records'
              ? () => {
                  exportShotsCsv(shotClip(model, recordMenu.shots, statusDisplay));
                  setRecordMenu(null);
                }
              : undefined
          }
          onDelete={
            recordMenu.kind === 'records'
              ? () => {
                  setRecordConfirm({ kind: 'delete', shots: recordMenu.shots });
                  setRecordMenu(null);
                }
              : undefined
          }
          onPaste={
            recordMenu.kind === 'paste'
              ? () => {
                  setRecordConfirm({ kind: 'paste' });
                  setRecordMenu(null);
                }
              : undefined
          }
        />
      )}
      {recordConfirm?.kind === 'delete' && (
        <DeleteRecordsDialog
          count={recordConfirm.shots.length}
          noun={kind.noun}
          onClose={() => setRecordConfirm(null)}
          onConfirm={() => {
            const ids = recordConfirm.shots.map((s) => s.id);
            setRemovedRecordIds((all) => ({ ...all, [table]: [...(all[table] ?? []), ...ids] }));
            setRecordConfirm(null);
          }}
        />
      )}
      {recordConfirm?.kind === 'paste' && copiedRecords && (
        <PasteRecordsDialog
          preview={planPaste(copiedRecords.records, model.allRecords, model, viewerId).preview}
          noun={kind.noun}
          uniqueLabels={model.fields.filter((f) => f.unique).map((f) => f.label)}
          onClose={() => setRecordConfirm(null)}
          onConfirm={() => {
            const pasted = planPaste(copiedRecords.records, model.allRecords, model, viewerId).shots;
            setAddedRecords((all) => ({ ...all, [table]: [...(all[table] ?? []), ...pasted] }));
            setRecordConfirm(null);
          }}
        />
      )}
      {fieldsOpen && current && page === 'table' && (
        <ManageFieldsDialog
          tableLabel={current.name}
          fields={manageFields}
          shown={draft.columns}
          savedShown={savedLayout.columns}
          canManage={canManageSchema}
          hasData={(code) => fieldHasValue(patchedPage.allRecords, code)}
          taskHasData={(code) => fieldHasValue(allTasks, code)}
          linkCount={(code, linked) => linksTo(patchedPage.allRecords, code, linked)}
          taskLinkCount={(code, linked) => linksTo(allTasks, code, linked)}
          usage={(code, value) => valueCount(model.allRecords, code, value)}
          taskUsage={(code, value) => valueCount(allTasks, code, value)}
          noun={kind.noun}
          view={draft.view}
          sections={kind.views}
          viewFields={{
            cardHeader: draft.cardHeader,
            cardBody: draft.cardBody,
            thumbInside: draft.thumbInside,
            thumbBelow: draft.thumbBelow,
            kanbanHeader: draft.kanbanHeader,
            kanbanBody: draft.kanbanBody,
            wrap: draft.wrap,
            enabledViews: draft.enabledViews ?? kind.views,
            projectFormats,
            ganttSort: draft.gantt.sort ?? [],
            cardThumb: draft.cardThumb ?? true,
            kanbanThumb: draft.kanbanThumb ?? true,
            cardThumbPlace: draft.cardThumbPlace ?? 'header',
            kanbanThumbPlace: draft.kanbanThumbPlace ?? 'header',
            ganttShown: (() => {
              // In the order the gantt shows them, including any column moved on the gantt itself.
              const shown = draft.gantt.shown ?? DEFAULT_GANTT_COLUMNS;
              const order = draft.gantt.order ?? [];
              return [...shown].sort((a, b) => (order.includes(a) ? order.indexOf(a) : 999 + shown.indexOf(a)) - (order.includes(b) ? order.indexOf(b) : 999 + shown.indexOf(b)));
            })(),
            cardColumns: draft.cardColumns ?? 4,
            thumbSize: draft.thumbSize ?? 192,
            kanbanColumns: draft.kanbanColumns ?? 4,
            viewDisplay: draft.viewDisplay,
            formats: draft.formats,
            taskGrouping: draft.taskGrouping,
            queryTable: draft.queryTable ?? current.query.table,
            queryGroupMatch: draft.queryGroupMatch ?? normalizeGroupMatch(current.query),
            queryFilterGroups: draft.queryFilterGroups ?? normalizeFilterGroups(current.query),
            queryTableLabel: (() => {
              const code = draft.queryTable ?? current.query.table;
              return tableLabels[code] ?? tables.find((item) => item.code === code)?.label ?? code;
            })(),
            pageName: current.name,
          }}
          displayDefaults={{
            sort: pageSort,
            grouping: draft.grouping,
            statusDisplay,
            summaries: Object.fromEntries(
              Object.entries(model.settings).flatMap(([code, setting]) => (setting.summary ? [[code, { kind: setting.summary }]] : [])),
            ),
          }}
          initialField={fieldsStart}
          mode={fieldsMode}
          initialSection={fieldsSection}
          ganttUnavailable={kind.noGanttReason}
          groupFields={groupFields()}
          sortFields={tableSortFields()}
          ganttGroupFields={taskGroupFields(taskLinkLabel, projectId)}
          ganttSortFields={taskFields.map((field) => ({ code: field.code, label: field.label }))}
          canEditProject={permissionsFor(viewerId).managesSchema}
          projectLabel={`every ${kind.label} page in The Last Lamplighter`}
          records={model.allRecords}
          taskFields={taskFields}
          onSaveTaskFields={(fields) => {
            setFieldPatchesBy((all) => ({
              ...all,
              [scoped('Task')]: {
                ...all[scoped('Task')],
                ...Object.fromEntries(
                  fields
                    .filter((field) => !field.code.startsWith('cf-') && !field.related)
                    .map((field) => [field.code, { unique: field.unique, formula: field.formula, display: field.display, validValues: field.validValues, options: field.options, query: field.query, ...(field.linkToAll ? { linkTo: field.linkTo, linkToAll: field.linkToAll } : {}) }]),
                ),
              },
            }));
            setCustomFieldsBy((all) => ({
              ...all,
              [scoped('Task')]: fields.filter((field) => field.code.startsWith('cf-')).map(({ statusReplacements: _moved, valuesReset: _reset, ...field }) => field),
            }));
          }}
          projectId={projectId}
          viewPreview={{
            direction,
            model: pageBase,
            kanbanField: draft.kanbanField,
            kanbanOrder: draft.kanbanOrder,
            taskList: ganttTasks,
            zoom: draft.zoom,
          }}
          onFormula={(code, formula) => {
            if (code.startsWith('cf-')) {
              setCustomFieldsBy((all) => ({ ...all, [scoped(table)]: (all[scoped(table)] ?? []).map((item) => (item.code === code ? { ...item, formula } : item)) }));
              return;
            }
            setFieldPatchesBy((all) => ({ ...all, [scoped(table)]: { ...all[scoped(table)], [code]: { ...all[scoped(table)]?.[code], formula } } }));
          }}
          onSave={(shown, fields, views) => {
            const dropped = [
              ...model.fields.filter((field) => !field.system && !fields.some((item) => item.code === field.code)).map((field) => field.code),
              ...customFields.filter((field) => !fields.some((item) => item.code === field.code)).map((field) => field.code),
            ];
            const keep = (list: string[] | undefined) => (list ?? []).filter((code) => !dropped.includes(code));
            // Build the next layout once, then write draft and saved together so Configure Save
            // commits the page (Page menu goes clean) the same way the Page menu Save does.
            const layout = layoutNow;
            const next: PageLayout = {
              ...layout,
              columns: shown,
              cardHeader: keep(views?.cardHeader ?? layout.cardHeader),
              cardBody: keep(views?.cardBody ?? layout.cardBody),
              thumbInside: keep(views?.thumbInside ?? layout.thumbInside),
              thumbBelow: keep(views?.thumbBelow ?? layout.thumbBelow),
              kanbanHeader: keep(views?.kanbanHeader ?? layout.kanbanHeader),
              kanbanBody: keep(views?.kanbanBody ?? layout.kanbanBody),
              wrap: views?.wrap ?? layout.wrap,
              gantt: views
                ? { ...layout.gantt, shown: views.ganttShown, order: ['name', ...views.ganttShown.filter((code) => code !== 'name')], sort: views.ganttSort }
                : layout.gantt,
              enabledViews: views ? views.enabledViews : layout.enabledViews,
              cardThumb: views ? views.cardThumb : layout.cardThumb,
              kanbanThumb: views ? views.kanbanThumb : layout.kanbanThumb,
              cardThumbPlace: views ? views.cardThumbPlace : layout.cardThumbPlace,
              kanbanThumbPlace: views ? views.kanbanThumbPlace : layout.kanbanThumbPlace,
              cardColumns: views?.cardColumns ?? layout.cardColumns,
              thumbSize: views?.thumbSize ?? layout.thumbSize,
              kanbanColumns: views?.kanbanColumns ?? layout.kanbanColumns,
              // A view turned off moves the page to the first view still on.
              view: views && !views.enabledViews.includes(layout.view) ? views.enabledViews[0] ?? layout.view : layout.view,
              viewDisplay: views?.viewDisplay ?? layout.viewDisplay,
              formats: views?.formats ?? layout.formats,
              grouping: (layout.grouping ?? []).filter((level) => !dropped.includes(level.field)),
              taskGrouping: (views?.taskGrouping ?? layout.taskGrouping ?? []).filter((level) => !dropped.includes(level.field)),
              ...(layout.kanbanField && dropped.includes(layout.kanbanField) ? { kanbanField: kind.statusField ?? 'status' } : {}),
              ...(views
                ? {
                    queryTable: views.queryTable,
                    queryGroupMatch: views.queryGroupMatch,
                    queryFilterGroups: views.queryFilterGroups,
                  }
                : {}),
            };
            const committed = completeLayout(next, current);
            setDrafts((all) => ({ ...all, [pageId]: committed }));
            setSaved((all) => ({ ...all, [pageId]: committed }));
            if (views?.pageName && views.pageName !== current.name) {
              setPageNames((all) => ({ ...all, [pageId]: views.pageName! }));
            }
            if (views?.queryTable && views.queryTableLabel) {
              setTableLabels((all) => ({ ...all, [views.queryTable]: views.queryTableLabel! }));
            }
            setFieldPatchesBy((all) => ({
              ...all,
              [scoped(table)]: {
                ...all[scoped(table)],
                ...Object.fromEntries(
                  fields
                    .filter((field) => !field.code.startsWith('cf-') && field.code !== 'locked' && !field.related)
                    .map((field) => [field.code, { unique: field.unique, formula: field.formula, display: field.display, validValues: field.validValues, options: field.options, query: field.query, ...(field.linkToAll ? { linkTo: field.linkTo, linkToAll: field.linkToAll } : {}) }]),
                ),
              },
            }));
            if (views) setProjectFormats(views.projectFormats);
            fields.forEach(moveHiddenStatuses);
            const resets = fields.filter((field) => field.valuesReset);
            const cleared = dropped.filter((code) => code.startsWith('cf-'));
            if (resets.length || cleared.length) {
              setRecordPatches((all) => ({
                ...all,
                [table]: Object.fromEntries(
                  Object.entries(all[table] ?? {}).map(([id, recordPatch]) => {
                    const next: Record<string, unknown> = { ...recordPatch };
                    for (const code of cleared) delete next[code];
                    for (const field of resets) {
                      if (field.valuesReset === 'all') delete next[field.code];
                      else next[field.code] = fitLinks(next[field.code], field);
                    }
                    return [id, next as Partial<AnyRecord>];
                  }),
                ),
              }));
            }
            setCustomFieldsBy((all) => ({
              ...all,
              [scoped(table)]: fields.filter((field) => field.code.startsWith('cf-')).map(({ statusReplacements: _moved, valuesReset: _reset, ...field }) => field),
            }));
            setRemovedFieldsBy((all) => ({ ...all, [table]: dropped.filter((code) => model.fields.some((field) => field.code === code)) }));
          }}
          onClose={() => {
            setFieldsOpen(false);
            setFieldsStart(undefined);
          }}
        />
      )}
      {formatColumn && current && page === 'table' && (
        <div className={`sgp-dir-${direction.id} sgp-theme-${theme} font-sans text-md`} style={{ colorScheme: theme }}>
          <ConditionalFormatDialog
            pageName={current.name}
            noun={kind.label.toLowerCase()}
            tableLabel={kind.label}
            projectName="The Last Lamplighter"
            projectRules={projectFormats}
            canEditProject={permissionsFor(viewerId).managesSchema}
            projectId={projectId}
            fields={model.fields}
            columns={draft.columns.map(model.fieldByCode).filter((f): f is NonNullable<typeof f> => !!f)}
            records={model.allRecords}
            recordLabel={(r) => String(r[kind.nameField] ?? r.id)}
            rules={draft.formats}
            startColumn={formatColumn}
            onApply={(formats, project) => {
              update(() => ({ formats }));
              setProjectFormats(project);
            }}
            onClose={() => setFormatColumn(null)}
          />
        </div>
      )}
    </div>
  );
  return (
    <ProjectFieldsContext.Provider value={projectFields}>
      <QuerySourceContext.Provider value={querySource}>
        <EditBlockContext.Provider value={editBlock}>{screen}</EditBlockContext.Provider>
      </QuerySourceContext.Provider>
    </ProjectFieldsContext.Provider>
  );

  function fieldIsStatus(code: string) {
    return (model.fieldByCode(code) ?? taskFields.find((field) => field.code === code))?.type === 'status';
  }
}
