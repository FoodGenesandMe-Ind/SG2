import {
  company,
  folders,
  people,
  permissionsFor,
  type EffectiveField,
  type Filter,
  type FilterGroup,
  type FilterMatch,
  normalizeFilterGroups,
  normalizeGroupMatch,
  projectConditionalFormats,
  resolveTableConfig,
  sameScope,
  tables,
  type ConditionalFormat,
  type Shot,
  type StatusDisplay,
  type TablePage,
  type TableView,
  type ViewDisplay,
} from '@sgp/mock-data';
import { useCallback, useMemo, useState, type MouseEvent, type ReactNode } from 'react';
import { relatedField, relatedFields, withRelatedValues } from './relatedFields';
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
import { defaultKanbanField, KanbanFieldSelect, RecordCards, RecordKanban, RecordThumbs } from './RecordPage';
import { taskSpec } from './recordSpecs';
import { ShotDetail, type ShotTab } from './ShotDetail';
import { DashboardPage } from './Dashboard';
import { IssueDetail } from './IssueDetail';
import { ShotGridSpecimen } from './ShotGridSpecimen';
import { kanbanFields, ShotCardsView, ShotKanbanView, ShotThumbsView } from './ShotViews';
import { DEFAULT_GANTT_COLUMNS, getTasksPage, TASKS_PAGE_ID, TasksGantt, TasksTable } from './TasksPage';
import { canWrap, toggleWrap, type WrapPlace } from './wrap';
import { isShotView, VIEW_NAME, withViewDisplay, type ShotView } from './viewDisplay';
import { nextSort } from './columns';
import { notes, shots, tasks as allTasks } from '@sgp/mock-data';
import { LinkedRecordsPage, RecordDetail, type RecordSource } from './RecordDetail';
import { RecordNavContext, type RecordNav } from './recordNav';
import { findRecord, recordById, recordName, tableLabel, type AnyRecord } from './records';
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
import { ganttGroupingProps, isGroupable, groupingLabel, taskGroupFields } from './grouping';
import { GroupDialog } from './GroupDialog';
import { getShotsPage, viewsFor, withGrouping, withShotEdits, withShotPatches, withSort } from './shotsPage';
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
  | { kind: 'shot'; id: string; tab?: ShotTab }
  | { kind: 'note'; id: string }
  | { kind: 'issue'; id: string }
  | { kind: 'record'; table: string; id: string; tab?: string }
  | { kind: 'linked'; field: EffectiveField; ids: string[]; owner: string };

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
        <span className="shrink-0">{folder}</span>
        <Icon name="chevron-right" size={12} className="shrink-0" />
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
  const baseShotsPage = getShotsPage();
  const [shotPatches, setShotPatches] = useState<Record<string, Partial<Shot>>>({});
  const [addedShots, setAddedShots] = useState<Shot[]>([]);
  const [removedShotIds, setRemovedShotIds] = useState<string[]>([]);
  const shotsEdited = withShotEdits(baseShotsPage, addedShots, removedShotIds);
  const [groupOpen, setGroupOpen] = useState(false);
  const [quickFilterOpen, setQuickFilterOpen] = useState(false);
  const [quickFilter, setQuickFilter] = useState<QuickFilterState>(() => emptyQuickFilter());
  const [fieldsOpen, setFieldsOpen] = useState(initialFieldsOpen);
  const [customFields, setCustomFields] = useState<EffectiveField[]>([]);
  const [taskCustomFields, setTaskCustomFields] = useState<EffectiveField[]>([]);
  const [removedFieldCodes, setRemovedFieldCodes] = useState<string[]>([]);
  const [fieldPatches, setFieldPatches] = useState<Record<string, Partial<EffectiveField>>>({});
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
  const [locks, setLocks] = useState<Record<string, 'locked' | 'system'>>({ sh010_10: 'locked', sh030_30: 'system' });
  const copiedShots = useCopiedShots();
  const [shotMenu, setShotMenu] = useState<
    { kind: 'records'; x: number; y: number; shots: Shot[] } | { kind: 'paste'; x: number; y: number } | null
  >(null);
  const [recordConfirm, setRecordConfirm] = useState<{ kind: 'delete'; shots: Shot[] } | { kind: 'paste' } | null>(null);
  const recordActions = {
    onRecords: (event: MouseEvent, shots: Shot[]) => setShotMenu({ kind: 'records', x: event.clientX, y: event.clientY, shots }),
    onBlank: (event: MouseEvent) => {
      if (copiedShots) setShotMenu({ kind: 'paste', x: event.clientX, y: event.clientY });
    },
  };
  const tasksPage = getTasksPage();
  const [detail, setDetail] = useState<SpecimenDetail | null>(initialDetail ?? null);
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
  const openShot = (id: string) => goTo({ kind: 'shot', id });
  const recordNav: RecordNav = {
    openRecord: (table, id) =>
      goTo(
        table === 'Shot'
          ? { kind: 'shot', id }
          : table === 'Note'
            ? { kind: 'note', id }
            : table === 'Issue'
              ? { kind: 'issue', id }
              : { kind: 'record', table, id },
      ),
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
  const [projectFormats, setProjectFormats] = useState<ConditionalFormat[]>(
    () =>
      initialProjectFormats ??
      projectConditionalFormats.find((p) => p.projectId === PROJECT_ID && p.table === 'Shot')?.formats ??
      [],
  );

  // Each table page has the layout it was saved with and the layout on screen; they differ when the page is dirty.
  const [extraPages, setExtraPages] = useState<TablePage[]>([]);
  const [pageNames, setPageNames] = useState<Record<string, string>>({});
  /** Schema display names for tables, edited in Configure > Data. System codes do not change. */
  const [tableLabels, setTableLabels] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState<Record<string, PageLayout>>(() => {
    const story = (forPage: SpecimenPage): Partial<PageLayout> => ({
      ...(initialPage === forPage && initialView ? { view: initialView } : {}),
      ...(initialStatusDisplay ? { statusDisplay: initialStatusDisplay } : {}),
    });
    return {
      [SHOTS_PAGE_ID]: layoutFromPage(baseShotsPage.page, { ...story('shots'), ...(initialFormats ? { formats: initialFormats } : {}) }),
      [TASKS_PAGE_ID]: layoutFromPage(tasksPage.page, story('tasks')),
    };
  });
  const [drafts, setDrafts] = useState<Record<string, PageLayout>>(saved);
  const [pageId, setPageId] = useState(
    initialPage === 'tasks' ? TASKS_PAGE_ID : initialPage === 'dashboard' ? DASHBOARD_PAGE_ID : SHOTS_PAGE_ID,
  );
  const shotsSort = drafts[SHOTS_PAGE_ID].sort ?? baseShotsPage.page.query.sort ?? [];
  // Field edits (status order, formulas) apply before sorting and grouping, so both follow them.
  const patchedFields = shotsEdited.fields.map((field) => ({ ...field, ...fieldPatches[field.code] }));
  // Fields of linked records the shots page shows (Project > Created by), each read through its link.
  const shotsLayout = drafts[SHOTS_PAGE_ID];
  const relatedUsed = [
    ...new Set(
      [shotsLayout.columns, shotsLayout.cardHeader, shotsLayout.cardBody, shotsLayout.thumbInside, shotsLayout.thumbBelow, shotsLayout.kanbanHeader, shotsLayout.kanbanBody].flatMap(
        (codes) => codes ?? [],
      ),
    ),
  ]
    .map((code) => relatedField(code, patchedFields, PROJECT_ID))
    .filter((field): field is EffectiveField => !!field);
  const sortFields = [...patchedFields, ...customFields, ...relatedUsed];
  const patchedShots = withShotPatches(shotsEdited, shotPatches);
  const shotQueryGroups = shotsLayout.queryFilterGroups ?? normalizeFilterGroups(baseShotsPage.page.query);
  const shotGroupMatch = shotsLayout.queryGroupMatch ?? normalizeGroupMatch(baseShotsPage.page.query);
  const shotsQueried = patchedShots.allShots
    .filter((shot) => shotMatchesFilterGroups(shot, shotQueryGroups, shotGroupMatch))
    .map((shot) => withRelatedValues(shot, relatedUsed));
  const quickFilterColumns = useMemo(() => {
    const codes = shotsLayout.columns ?? baseShotsPage.page.query.columns ?? [];
    return codes
      .map(
        (code) =>
          patchedFields.find((field) => field.code === code) ??
          customFields.find((field) => field.code === code) ??
          relatedUsed.find((field) => field.code === code),
      )
      .filter((field): field is EffectiveField => !!field);
  }, [shotsLayout.columns, patchedFields, customFields, relatedUsed, baseShotsPage.page.query.columns]);
  const quickFilterSections = useMemo(
    () => analyzeQuickFilters(shotsQueried, quickFilterColumns, sortFields),
    [shotsQueried, quickFilterColumns, sortFields],
  );
  const shotsAfterQuickFilter = useMemo(
    () => applyQuickFilter(shotsQueried, quickFilterSections, quickFilter, sortFields),
    [shotsQueried, quickFilterSections, quickFilter, sortFields],
  );
  const shotsBase = {
    ...patchedShots,
    allShots: shotsAfterQuickFilter,
    fields: patchedFields,
    fieldByCode: (code: string) => patchedFields.find((field) => field.code === code) ?? relatedUsed.find((field) => field.code === code),
  };
  const shotsPage = withGrouping(withSort(shotsBase, shotsSort, sortFields), drafts[SHOTS_PAGE_ID].grouping);
  const filtersAreActive = quickFilterActive(quickFilter);
  const tablePage = (id: string) =>
    id === SHOTS_PAGE_ID ? shotsPage.page : id === TASKS_PAGE_ID ? tasksPage.page : extraPages.find((p) => p.id === id);
  const namedPage = (id: string) => {
    const base = tablePage(id);
    if (!base) return base;
    const name = pageNames[id];
    return name && name !== base.name ? { ...base, name } : base;
  };
  const current = namedPage(pageId);
  const page: SpecimenPage = !current ? 'dashboard' : current.query.table === 'Task' ? 'tasks' : 'shots';
  const draft = completeLayout(drafts[pageId] ?? drafts[SHOTS_PAGE_ID], current);
  const update = (change: (layout: PageLayout) => Partial<PageLayout>) =>
    setDrafts((all) => ({ ...all, [pageId]: { ...all[pageId], ...change(all[pageId]) } }));
  const statusDisplay = (page === 'dashboard' ? drafts[SHOTS_PAGE_ID] : draft).statusDisplay;
  const setStatusDisplay = (value: StatusDisplay) => update(() => ({ statusDisplay: value }));
  const setView = (view: TableView) => update(() => ({ view }));
  const setThumbSize = (thumbSize: number) => update(() => ({ thumbSize }));
  const stepCardColumns = (delta: number) => update((l) => ({ cardColumns: clampColumns(l.cardColumns + delta) }));
  const setZoom = (zoom: number) => update(() => ({ zoom }));
  const onShotCommand = (command: 'copy' | 'export' | 'delete', shots: Shot[]) => {
    if (command === 'copy') copyShots(shotsPage, shots, statusDisplay);
    else if (command === 'export') exportShotsCsv(shotClip(shotsPage, shots, statusDisplay));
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
  /** Who may edit shots, and each shot's lock: shared by the table, cards, kanban, and thumbnails. */
  const recordEditProps = {
    lockOf: (id: string) => locks[id] ?? 'open',
    onEditShot: permissionsFor(viewerId).readOnly
      ? undefined
      : (id: string, patch: Partial<Shot>) => setShotPatches((all) => ({ ...all, [id]: { ...all[id], ...patch } })),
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
    ...shotsPage.fields
      .filter((field) => !removedFieldCodes.includes(field.code))
      .map((field) => ({ ...field, ...fieldPatches[field.code] })),
    ...customFields,
    ...relatedUsed,
    ...(canManageSchema ? [lockedField] : []),
  ];
  const wrapColumn = !!menu && page === 'shots' && draft.view === 'table' && canWrap(manageFields.find((field) => field.code === menu.field));
  const taskFields = [
    ...(resolveTableConfig('Task', PROJECT_ID)?.fields ?? []).map((field) => ({
      ...field,
      hidden: false,
      ...fieldPatches[field.code],
    })),
    ...taskCustomFields,
  ];
  const fieldHasValue = (records: ReadonlyArray<object>, code: string) =>
    records.some((record) => {
      const value = (record as Record<string, unknown>)[code];
      if (value == null || value === '') return false;
      if (Array.isArray(value)) return value.length > 0;
      return true;
    });
  const valueCount = (records: ReadonlyArray<object>, code: string, value: string) =>
    records.filter((record) => (record as Record<string, unknown>)[code] === value).length;
  /** Shots on a status that was hidden move to the replacement the user picked. */
  const moveHiddenStatuses = (field: DraftField) => {
    const replacements = field.statusReplacements;
    if (!replacements) return;
    const moves = shotsPage.allShots
      .map((shot) => {
        const from = String(shot[field.code as keyof Shot] ?? '');
        return replacements[from] ? { id: shot.id, to: resolveReplacement(from, replacements) } : null;
      })
      .filter((move): move is { id: string; to: string } => !!move);
    if (moves.length === 0) return;
    setShotPatches((all) => {
      const next = { ...all };
      for (const move of moves) next[move.id] = { ...next[move.id], [field.code]: move.to };
      return next;
    });
  };
  // Each view of the shots can keep its own sort, grouping, status display, and number and date formats.
  const shotView: ShotView | null = isShotView(draft.view) ? draft.view : null;
  const sortFor = (view: ShotView) => draft.viewDisplay?.[view]?.sort ?? shotsSort;
  const groupingFor = (view: ShotView) => draft.viewDisplay?.[view]?.grouping ?? draft.grouping;
  const statusFor = (view: ShotView) => draft.viewDisplay?.[view]?.statusDisplay ?? statusDisplay;
  const formatsIn = (view: TableView) => [...draft.formats, ...projectFormats].filter((rule) => !rule.views || rule.views.includes(view));
  const setViewDisplay = (view: ShotView, change: (current: ViewDisplay) => ViewDisplay) =>
    update((layout) => ({ viewDisplay: withViewDisplay(layout.viewDisplay ?? draft.viewDisplay, view, change) }));
  const viewPage = (view: ShotView) => {
    const own = draft.viewDisplay?.[view];
    const shaped = (field: EffectiveField): EffectiveField => ({
      ...field,
      ...(own?.numberDisplay?.[field.code] ? { display: own.numberDisplay[field.code] } : {}),
      ...(own?.dateFormat?.[field.code] ? { dateFormat: own.dateFormat[field.code] } : {}),
    });
    const ordered = own?.sort || own?.grouping ? withGrouping(withSort(shotsBase, sortFor(view), sortFields), groupingFor(view)) : shotsPage;
    const fields = manageFields.map(shaped);
    return {
      ...ordered,
      fields,
      fieldByCode: (code: string) => fields.find((field) => field.code === code),
      summaries: own?.summaries,
    };
  };
  const currentGrouping = page === 'shots' && shotView ? groupingFor(shotView) : draft.grouping;
  /** The views the page offers in its switcher: those enabled in Page > Configure, or every one the table has. */
  const enabledOf = (all: TableView[]) => (draft.enabledViews ? all.filter((item) => draft.enabledViews!.includes(item)) : all);
  const projectScope = { level: 'project' as const, projectId: PROJECT_ID };
  const projectFolders = folders.filter((f) => sameScope(f.scope, projectScope));
  const folderLabel = (p: TablePage) =>
    !p.shared ? 'My Pages' : projectFolders.find((f) => f.id === p.folderId)?.name ?? 'The Last Lamplighter';
  const tableConfig = resolveTableConfig(current?.query.table ?? 'Shot', PROJECT_ID);
  const ganttIsTasks = draft.view === 'gantt' && current?.query.table !== 'Task' && !!tableConfig?.traits.hasTasks;
  const fieldLabel = (code: string) => {
    const taskLabels: Record<string, string> = {
      departmentId: 'Department',
      stepId: 'Pipeline step',
      assigneeId: 'Assigned to',
      entityId: current?.query.table === 'Asset' ? 'Asset' : current?.query.table === 'Shot' ? 'Shot' : 'Link',
      startDate: 'Start',
      dueDate: 'Due',
      name: 'Task',
    };
    return taskLabels[code] ?? tableConfig?.fields.find((field) => field.code === code)?.label ?? code;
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
    }));
  };
  /** With the fields this project hides, and session custom fields and edits. */
  const allShotFields = () => {
    const known = new Set(manageFields.map((field) => field.code));
    const hidden = (resolveTableConfig('Shot', PROJECT_ID)?.fields ?? []).filter((field) => field.hidden && !known.has(field.code));
    return [...manageFields, ...hidden];
  };

  const groupFields = () => {
    if (current?.query.table === 'Task') {
      const config = resolveTableConfig('Task', PROJECT_ID);
      const reserved = new Set(['id', 'createdAt', 'createdById', 'updatedAt', 'updatedById']);
      const groupable = (config?.fields ?? []).filter((field) => isGroupable(field.type) && !reserved.has(field.code));
      return [{ code: 'departmentId', label: 'Department' }, ...orderedForPicking(groupable)];
    }
    // A record with several links groups under that set of links, for example "Ezra, Pip".
    return orderedForPicking(allShotFields().filter((field) => field.type !== 'media' && field.code !== 'id'));
  };

  /** Any shot field except the thumbnail and the lock, hidden ones included. */
  const shotSortFields = () => orderedForPicking(allShotFields().filter((field) => field.type !== 'media' && field.code !== 'locked'));

  const saveCopy = (name: string, where: Pick<TablePage, 'shared' | 'folderId'>) => {
    if (!current) return;
    const id = `pg-session-${extraPages.length + 1}`;
    setExtraPages((list) => [...list, pageWithLayout(current, draft, { id, name, ownerId: viewerId, ...where })]);
    setSaved((all) => ({ ...all, [id]: draft }));
    setDrafts((all) => ({ ...all, [id]: draft, [pageId]: saved[pageId] }));
    setPageId(id);
  };

  const pageMenu = current && (
    <PageMenu
      pageName={current.name}
      shared={current.shared}
      ownerId={current.ownerId}
      viewerId={viewerId}
      changes={layoutChanges(completeLayout(saved[pageId], current), draft, fieldLabel)}
      levelLabel="The Last Lamplighter"
      folders={[{ id: '', label: 'The Last Lamplighter (top level)' }, ...projectFolders.map((f) => ({ id: f.id, label: f.name }))]}
      defaultFolderId={current.folderId ?? ''}
      onRevert={() => setDrafts((all) => ({ ...all, [pageId]: saved[pageId] }))}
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
    closeDetail();
  };
  const recordSource: RecordSource = {
    overrides: { Shot: patchedShots.allShots as unknown as AnyRecord[] },
    fieldsFor: (table) => (table === 'Shot' ? manageFields.filter((field) => !field.related) : table === 'Task' ? taskFields : undefined),
  };
  const detailLabel = (item: SpecimenDetail | null | undefined): string => {
    if (!item) return current?.name ?? 'Shots';
    if (item.kind === 'shot') return shots.find((shot) => shot.id === item.id)?.code ?? 'the shot';
    if (item.kind === 'record') {
      const record = recordById(item.table, item.id);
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
    const pageName = current?.name ?? 'Shots';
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
  const rememberTab = (tab: string) =>
    setDetail((now) => (now?.kind === 'shot' ? { ...now, tab: tab as ShotTab } : now?.kind === 'record' ? { ...now, tab } : now));

  const shotsContent = () => {
    if (detail?.kind === 'record') {
      return (
        <RecordDetail
          key={`${detail.table}-${detail.id}`}
          table={detail.table}
          id={detail.id}
          direction={direction}
          statusDisplay={statusDisplay}
          source={recordSource}
          onBack={goBack}
          backLabel={backLabel}
          onNavigate={(id) => setDetail({ kind: 'record', table: detail.table, id })}
          breadcrumbs={pathCrumbs()}
          initialTab={detail.tab}
          onTab={rememberTab}
        />
      );
    }
    if (detail?.kind === 'linked') {
      return (
        <LinkedRecordsPage
          key={`${detail.owner}-${detail.field.code}`}
          field={detail.field}
          ids={detail.ids}
          owner={detail.owner}
          direction={direction}
          statusDisplay={statusDisplay}
          source={recordSource}
          onBack={goBack}
          backLabel={backLabel}
          breadcrumbs={pathCrumbs()}
        />
      );
    }
    if (detail?.kind === 'issue') {
      return <IssueDetail key={detail.id} issueId={detail.id} direction={direction} breadcrumbs={trail.length ? pathCrumbs() : undefined} />;
    }
    if (detail?.kind === 'note') {
      return (
        <NoteDetail
          key={detail.id}
          noteId={detail.id}
          direction={direction}
          statusDisplay={statusDisplay}
          onBackToShot={(id) => setDetail({ kind: 'shot', id, tab: 'notes' })}
          onBackToShots={closeDetail}
          breadcrumbs={trail.length ? pathCrumbs() : undefined}
        />
      );
    }
    if (detail?.kind === 'shot') {
      return (
        <ShotDetail
          key={detail.id}
          shotId={detail.id}
          direction={direction}
          statusDisplay={statusDisplay}
          initialTab={detail.tab}
          onBack={closeDetail}
          onNavigate={(id) => setDetail({ kind: 'shot', id })}
          onOpenNote={(id) => goTo({ kind: 'note', id })}
          schemaFields={manageFields}
          breadcrumbs={pathCrumbs()}
          onTab={rememberTab}
        />
      );
    }
    const controls =
      draft.view === 'thumb' ? (
        <ThumbSizeSlider size={draft.thumbSize} onSize={setThumbSize} />
      ) : draft.view === 'card' ? (
        <CardColumnsPicker columns={draft.cardColumns} onStep={stepCardColumns} />
      ) : draft.view === 'kanban' ? (
        <>
          <KanbanFieldSelect
            fields={kanbanFields(shotsPage.fields)}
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
    return (
      <>
        <PageHeader
          title={current?.name ?? 'Shots'}
          folder={current ? folderLabel(current) : 'Production'}
          pageMenu={pageMenu}
          summary={
            currentGrouping.length
              ? filtersAreActive
                ? `${shotsPage.allShots.length} of ${shotsQueried.length} shots, grouped by ${groupingLabel(currentGrouping, fieldLabel)}`
                : `${shotsPage.allShots.length} shots, grouped by ${groupingLabel(currentGrouping, fieldLabel)}`
              : filtersAreActive
                ? `${shotsPage.allShots.length} of ${shotsQueried.length} shots`
                : `${shotsPage.allShots.length} shots, not grouped`
          }
          searchLabel="Search shots"
          addLabel="Shot"
          views={enabledOf(viewsFor('Shot', PROJECT_ID))}
          view={draft.view}
          onView={setView}
          controls={controls}
          filtersOpen={quickFilterOpen}
          filtersActive={filtersAreActive}
          onFilters={() => setQuickFilterOpen((open) => !open)}
        />
        {draft.view === 'table' && (
          <ShotGridSpecimen
            direction={direction}
            statusDisplay={statusFor('table')}
            shotsPage={viewPage('table')}
            sort={sortFor('table')}
            onSortColumn={(code) => setViewDisplay('table', (own) => ({ ...own, sort: nextSort(sortFor('table'), code) }))}
            wrapFields={draft.wrap.table}
            linkDisplay={draft.viewDisplay?.table?.linkDisplay}
            lockOf={(id) => locks[id] ?? 'open'}
            onToggleLock={recordEditProps.onToggleLock}
            {...columnProps}
            formats={formatsIn('table')}
            onOpenShot={openShot}
            onEditShot={
              permissionsFor(viewerId).readOnly ? undefined : (id, patch) => setShotPatches((all) => ({ ...all, [id]: { ...all[id], ...patch } }))
            }
            recordActions={recordActions}
            onColumnContextMenu={(event, field) =>
              setMenu({ x: event.clientX, y: event.clientY, field: field.code, label: field.label })
            }
            onAddFields={() => openFields('view')}
          />
        )}
        {draft.view === 'card' && (
          <ShotCardsView
            direction={direction}
            statusDisplay={statusFor('card')}
            columns={draft.cardColumns}
            onOpenShot={openShot}
            shotsPage={viewPage('card')}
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
            onCommand={onShotCommand}
          />
        )}
        {draft.view === 'thumb' && (
          <ShotThumbsView
            direction={direction}
            statusDisplay={statusFor('thumb')}
            size={draft.thumbSize}
            onOpenShot={openShot}
            shotsPage={viewPage('thumb')}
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
            onCommand={onShotCommand}
          />
        )}
        {draft.view === 'kanban' && (
          <ShotKanbanView
            direction={direction}
            statusDisplay={statusFor('kanban')}
            fieldCode={draft.kanbanField}
            visibleColumns={draft.kanbanColumns}
            onOpenShot={openShot}
            shotsPage={viewPage('kanban')}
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
            onCommand={onShotCommand}
          />
        )}
        {draft.view === 'gantt' && (
          <>
            <GanttScope
              text={
                draft.taskGrouping.length
                  ? `This gantt shows the Tasks of these shots, grouped by ${groupingLabel(draft.taskGrouping, fieldLabel)}. Bars run from each task's Start to Due.`
                  : "This gantt shows the Tasks of these shots, not grouped. Bars run from each task's Start to Due."
              }
            />
            <TasksGantt
              direction={direction}
              statusDisplay={statusDisplay}
              zoom={draft.zoom}
              taskList={allTasks.filter((t) => t.entityType === 'Shot' && shotsPage.allShots.some((s) => s.id === t.entityId))}
              formats={formatsIn('gantt')}
              {...ganttGroupingProps(draft.taskGrouping, true)}
              {...ganttProps}
              onColumnContextMenu={(event, column) => setMenu({ x: event.clientX, y: event.clientY, field: column.code, label: column.label })}
              onAddFields={() => openFields('view')}
            />
          </>
        )}
      </>
    );
  };

  const tasksContent = () => {
    const topLevel = tasksPage.projectTasks.filter((t) => !t.parentTaskId).length;
    const subTasks = tasksPage.projectTasks.length - topLevel;
    const tasksSpec = taskSpec(tasksPage.projectTasks, { direction, statusDisplay }, { showLink: true });
    return (
      <>
        <PageHeader
          title={current?.name ?? 'Tasks'}
          folder={current ? folderLabel(current) : 'Production'}
          pageMenu={pageMenu}
          summary={
            draft.grouping.length
              ? `${topLevel} tasks and ${subTasks} sub-tasks, grouped by ${groupingLabel(draft.grouping, fieldLabel)}`
              : `${topLevel} tasks and ${subTasks} sub-tasks, not grouped`
          }
          searchLabel="Search tasks"
          addLabel="Task"
          views={enabledOf(viewsFor('Task', PROJECT_ID))}
          view={draft.view}
          onView={setView}
          groupingLabel={groupingLabel(draft.grouping, fieldLabel) || undefined}
          onGroup={() => setGroupOpen(true)}
          controls={
            draft.view === 'gantt' ? (
              <GanttZoomSlider zoom={draft.zoom} onZoom={setZoom} />
            ) : draft.view === 'card' ? (
              <CardColumnsPicker columns={draft.cardColumns} onStep={stepCardColumns} />
            ) : draft.view === 'thumb' ? (
              <ThumbSizeSlider size={draft.thumbSize} onSize={setThumbSize} />
            ) : draft.view === 'kanban' ? (
              <>
                <KanbanFieldSelect
                  fields={tasksSpec.group?.fields ?? []}
                  value={defaultKanbanField(tasksSpec, draft.kanbanField)}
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
            ) : null
          }
        />
        {draft.view === 'table' && (
          <TasksTable
            direction={direction}
            statusDisplay={statusDisplay}
            levels={draft.grouping}
            sort={draft.sort}
            onSortColumn={(code) => update((layout) => ({ sort: nextSort(layout.sort ?? draft.sort, code) }))}
            onColumnContextMenu={(event, column) => setMenu({ x: event.clientX, y: event.clientY, field: column.code, label: column.label })}
            {...columnProps}
            onAddFields={() => openFields('view')}
          />
        )}
        {draft.view === 'gantt' && (
          <>
            <GanttScope
              text={
                draft.grouping.length
                  ? `Tasks grouped by ${groupingLabel(draft.grouping, fieldLabel)}. Bars run from each task's Start to Due.`
                  : "Tasks, not grouped. Bars run from each task's Start to Due."
              }
            />
            <TasksGantt
              direction={direction}
              statusDisplay={statusDisplay}
              zoom={draft.zoom}
              levels={draft.grouping}
              {...ganttProps}
              onColumnContextMenu={(event, column) => setMenu({ x: event.clientX, y: event.clientY, field: column.code, label: column.label })}
              onAddFields={() => openFields('view')}
            />
          </>
        )}
        {draft.view === 'card' && <RecordCards spec={tasksSpec} columns={draft.cardColumns} grouping={draft.grouping} />}
        {draft.view === 'thumb' && <RecordThumbs spec={tasksSpec} size={draft.thumbSize} grouping={draft.grouping} />}
        {draft.view === 'kanban' && (
          <RecordKanban
            spec={tasksSpec}
            field={defaultKanbanField(tasksSpec, draft.kanbanField)}
            visibleColumns={draft.kanbanColumns}
            direction={direction}
            grouping={draft.grouping}
          />
        )}
      </>
    );
  };

  return (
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
            if (!copiedShots) return;
            event.preventDefault();
            setShotMenu({ kind: 'paste', x: event.clientX, y: event.clientY });
          }}
        >
          <RecordNavContext.Provider value={recordNav}>
            <div className="flex min-h-0 min-w-0 flex-1 flex-col">
              {detail || page === 'shots'
                ? shotsContent()
                : page === 'tasks'
                  ? tasksContent()
                  : <DashboardPage />}
            </div>
          </RecordNavContext.Provider>
          {page === 'shots' && !detail && (
            <QuickFilterPanel
              open={quickFilterOpen}
              onClose={() => setQuickFilterOpen(false)}
              shots={shotsQueried}
              columns={quickFilterColumns}
              fields={sortFields}
              state={quickFilter}
              onChange={setQuickFilter}
              pillStyle={direction.pillStyle}
              matchedCount={shotsAfterQuickFilter.length}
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
            statusDisplay={menu.field === 'status' ? (page === 'shots' && shotView ? statusFor(shotView) : statusDisplay) : undefined}
            onStatusDisplay={
              menu.field === 'status'
                ? (value) => (page === 'shots' && shotView ? setViewDisplay(shotView, (own) => ({ ...own, statusDisplay: value })) : setStatusDisplay(value))
                : undefined
            }
            onSort={
              draft.view === 'gantt'
                ? (direction) => update((layout) => ({ gantt: { ...layout.gantt, sort: [{ field: menu.field, direction }] } }))
                : page === 'shots' && shotView
                  ? (direction) => setViewDisplay(shotView, (own) => ({ ...own, sort: [{ field: menu.field, direction }] }))
                  : page === 'tasks' && draft.view === 'table'
                    ? (direction) => update(() => ({ sort: [{ field: menu.field, direction }] }))
                    : undefined
            }
            onGroupBy={
              page === 'shots' && shotView && shotView !== 'kanban'
                ? () => setViewDisplay(shotView, (own) => ({ ...own, grouping: [{ field: menu.field, direction: 'asc' }] }))
                : undefined
            }
            onSummary={page === 'shots' && shotView ? () => openFields('view', menu.field, 'summary') : undefined}
            {...(() => {
              const nameColumn = draft.view === 'gantt' || page === 'tasks' ? 'name' : 'code';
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
                onHide: () => update((layout) => ({ columns: (layout.columns ?? draft.columns).filter((code) => code !== menu.field) })),
              };
            })()}
            onConditionalFormat={canFormat ? () => openFields('view', menu.field, 'formats') : undefined}
            conditionalFormatBlocked={
              canFormat ? undefined : 'Your permissions don\'t allow formats on this shared page. Save into My Pages to format your own copy.'
            }
            onManageFields={() => openFields('view', menu.field, 'data')}
            manageFieldsTitle={`Open Page > Configure > Data with ${menu.label} selected`}
            wrap={wrapColumn ? (draft.wrap.table ?? []).includes(menu.field) : undefined}
            onWrap={wrapColumn ? () => toggleWrapIn('table', menu.field) : undefined}
            onClose={closeMenu}
          />
        </div>
      )}
      {shotMenu && (
        <RecordActionMenu
          x={shotMenu.x}
          y={shotMenu.y}
          mode={shotMenu.kind === 'paste' ? 'paste' : 'records'}
          count={shotMenu.kind === 'paste' ? (copiedShots?.records.length ?? 0) : shotMenu.shots.length}
          onClose={() => setShotMenu(null)}
          onCopy={
            shotMenu.kind === 'records'
              ? () => {
                  copyShots(shotsPage, shotMenu.shots, statusDisplay);
                  setShotMenu(null);
                }
              : undefined
          }
          onExport={
            shotMenu.kind === 'records'
              ? () => {
                  exportShotsCsv(shotClip(shotsPage, shotMenu.shots, statusDisplay));
                  setShotMenu(null);
                }
              : undefined
          }
          onDelete={
            shotMenu.kind === 'records'
              ? () => {
                  setRecordConfirm({ kind: 'delete', shots: shotMenu.shots });
                  setShotMenu(null);
                }
              : undefined
          }
          onPaste={
            shotMenu.kind === 'paste'
              ? () => {
                  setRecordConfirm({ kind: 'paste' });
                  setShotMenu(null);
                }
              : undefined
          }
        />
      )}
      {recordConfirm?.kind === 'delete' && (
        <DeleteRecordsDialog
          count={recordConfirm.shots.length}
          noun="shot"
          onClose={() => setRecordConfirm(null)}
          onConfirm={() => {
            const ids = recordConfirm.shots.map((s) => s.id);
            setRemovedShotIds((list) => [...list, ...ids]);
            setRecordConfirm(null);
          }}
        />
      )}
      {recordConfirm?.kind === 'paste' && copiedShots && (
        <PasteRecordsDialog
          preview={planPaste(copiedShots.records, shotsPage.allShots, shotsPage, viewerId).preview}
          noun="shot"
          uniqueLabels={shotsPage.fields.filter((f) => f.unique).map((f) => f.label)}
          onClose={() => setRecordConfirm(null)}
          onConfirm={() => {
            setAddedShots((list) => [...list, ...planPaste(copiedShots.records, shotsPage.allShots, shotsPage, viewerId).shots]);
            setRecordConfirm(null);
          }}
        />
      )}
      {fieldsOpen && current && page !== 'dashboard' && (
        <ManageFieldsDialog
          tableLabel={current.name}
          fields={page === 'shots' ? manageFields : taskFields}
          shown={draft.columns}
          savedShown={saved[pageId]?.columns}
          canManage={canManageSchema}
          hasData={(code) => fieldHasValue(page === 'shots' ? patchedShots.allShots : tasksPage.projectTasks, code)}
          taskHasData={(code) => fieldHasValue(tasksPage.projectTasks, code)}
          usage={(code, value) => valueCount(page === 'shots' ? shotsPage.allShots : tasksPage.projectTasks, code, value)}
          taskUsage={(code, value) => valueCount(tasksPage.projectTasks, code, value)}
          noun={page === 'shots' ? 'shot' : 'task'}
          view={draft.view}
          sections={page === 'shots' ? viewsFor('Shot', PROJECT_ID) : viewsFor('Task', PROJECT_ID).filter((item) => item === 'table' || item === 'gantt')}
          viewFields={{
            cardHeader: draft.cardHeader,
            cardBody: draft.cardBody,
            thumbInside: draft.thumbInside,
            thumbBelow: draft.thumbBelow,
            kanbanHeader: draft.kanbanHeader,
            kanbanBody: draft.kanbanBody,
            wrap: draft.wrap,
            enabledViews: draft.enabledViews ?? (page === 'shots' ? viewsFor('Shot', PROJECT_ID) : viewsFor('Task', PROJECT_ID)),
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
          displayDefaults={
            page === 'shots'
              ? {
                  sort: shotsSort,
                  grouping: draft.grouping,
                  statusDisplay,
                  summaries: Object.fromEntries(
                    Object.entries(shotsPage.settings).flatMap(([code, setting]) => (setting.summary ? [[code, { kind: setting.summary }]] : [])),
                  ),
                }
              : undefined
          }
          initialField={fieldsStart}
          mode={fieldsMode}
          initialSection={fieldsSection}
          ganttUnavailable={tableConfig?.traits.hasTasks || page === 'tasks' ? undefined : 'This table has no tasks, so it has no gantt.'}
          groupFields={groupFields()}
          sortFields={page === 'shots' ? shotSortFields() : []}
          ganttGroupFields={taskGroupFields('Shot')}
          ganttSortFields={taskFields.map((field) => ({ code: field.code, label: field.label }))}
          canEditProject={permissionsFor(viewerId).managesSchema}
          projectLabel="every Shots page in The Last Lamplighter"
          records={(page === 'shots' ? shotsPage.allShots : tasksPage.projectTasks) as unknown as Array<Record<string, unknown>>}
          taskFields={taskFields}
          onSaveTaskFields={(fields) => {
            setFieldPatches((prev) => ({
              ...prev,
              ...Object.fromEntries(
                fields
                  .filter((field) => !field.code.startsWith('cf-') && !field.related)
                  .map((field) => [
                    field.code,
                    { unique: field.unique, formula: field.formula, display: field.display, validValues: field.validValues },
                  ]),
              ),
            }));
            setTaskCustomFields(fields.filter((field) => field.code.startsWith('cf-')).map(({ statusReplacements: _moved, valuesReset: _reset, ...field }) => field));
          }}
          relatedOf={page === 'shots' ? (link) => relatedFields(link, PROJECT_ID) : undefined}
          viewPreview={
            page === 'shots'
              ? {
                  direction,
                  shotsPage: shotsBase,
                  kanbanField: draft.kanbanField,
                  kanbanOrder: draft.kanbanOrder,
                  taskList: allTasks.filter((t) => t.entityType === 'Shot' && shotsBase.allShots.some((s) => s.id === t.entityId)),
                  zoom: draft.zoom,
                }
              : undefined
          }
          onFormula={(code, formula) => {
            if (code.startsWith('cf-')) {
              setCustomFields((list) => list.map((item) => (item.code === code ? { ...item, formula } : item)));
              return;
            }
            setFieldPatches((prev) => ({ ...prev, [code]: { ...prev[code], formula } }));
          }}
          onSave={(shown, fields, views) => {
            const dropped =
              page === 'shots'
                ? [
                    ...shotsPage.fields.filter((field) => !field.system && !fields.some((item) => item.code === field.code)).map((field) => field.code),
                    ...customFields.filter((field) => !fields.some((item) => item.code === field.code)).map((field) => field.code),
                  ]
                : [];
            const keep = (list: string[] | undefined) => (list ?? []).filter((code) => !dropped.includes(code));
            // Build the next layout once, then write draft and saved together so Configure Save
            // commits the page (Page menu goes clean) the same way the Page menu Save does.
            const layout = drafts[pageId];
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
              ...(layout.kanbanField && dropped.includes(layout.kanbanField) ? { kanbanField: 'status' } : {}),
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
            setFieldPatches((prev) => ({
              ...prev,
              ...Object.fromEntries(
                fields
                  .filter((field) => !field.code.startsWith('cf-') && field.code !== 'locked' && !field.related)
                  .map((field) => [
                    field.code,
                    { unique: field.unique, formula: field.formula, display: field.display, validValues: field.validValues },
                  ]),
              ),
            }));
            if (page === 'shots' && views) setProjectFormats(views.projectFormats);
            if (page === 'shots') fields.forEach(moveHiddenStatuses);
            if (page === 'shots') {
              const resets = fields.filter((field) => field.valuesReset);
              const cleared = dropped.filter((code) => code.startsWith('cf-'));
              if (resets.length || cleared.length) {
                setShotPatches((all) =>
                  Object.fromEntries(
                    Object.entries(all).map(([id, shotPatch]) => {
                      const next: Record<string, unknown> = { ...shotPatch };
                      for (const code of cleared) delete next[code];
                      for (const field of resets) {
                        if (field.valuesReset === 'all') delete next[field.code];
                        else next[field.code] = fitLinks(next[field.code], field);
                      }
                      return [id, next as Partial<Shot>];
                    }),
                  ),
                );
              }
              setCustomFields(fields.filter((field) => field.code.startsWith('cf-')).map(({ statusReplacements: _moved, valuesReset: _reset, ...field }) => field));
              setRemovedFieldCodes(dropped.filter((code) => shotsPage.fields.some((field) => field.code === code)));
            }
          }}
          onClose={() => {
            setFieldsOpen(false);
            setFieldsStart(undefined);
          }}
        />
      )}
      {groupOpen && current && page !== 'dashboard' && (
        <GroupDialog
          key={ganttIsTasks ? 'gantt' : 'records'}
          levels={ganttIsTasks ? draft.taskGrouping : currentGrouping}
          fields={ganttIsTasks ? taskGroupFields(current?.query.table === 'Asset' ? 'Asset' : 'Shot') : groupFields()}
          sort={page === 'shots' && !ganttIsTasks ? sortFor(shotView ?? 'table') : undefined}
          sortFields={page === 'shots' && !ganttIsTasks ? shotSortFields() : undefined}
          savedWithPage
          note={
            ganttIsTasks
              ? 'This gantt is the tasks of these records. Its grouping stays with the gantt and does not change how the table, cards, or thumbnails are grouped.'
              : page === 'shots'
                ? `This grouping and sort are for the ${VIEW_NAME[shotView ?? 'table']} view. Each view keeps its own. They do not change the gantt.`
                : 'This grouping is for these tasks. It stays when you switch between table, cards, thumbnails, and gantt.'
          }
          onApply={(levels, sort) => {
            if (ganttIsTasks) update(() => ({ taskGrouping: levels }));
            else if (page === 'shots' && shotView) setViewDisplay(shotView, (own) => ({ ...own, grouping: levels, ...(sort ? { sort } : {}) }));
            else update(() => ({ grouping: levels }));
          }}
          onClose={() => setGroupOpen(false)}
        />
      )}
      {formatColumn && current && page === 'shots' && (
        <div className={`sgp-dir-${direction.id} sgp-theme-${theme} font-sans text-md`} style={{ colorScheme: theme }}>
          <ConditionalFormatDialog
            pageName={current.name}
            noun="shots"
            tableLabel="Shots"
            projectName="The Last Lamplighter"
            projectRules={projectFormats}
            canEditProject={permissionsFor(viewerId).managesSchema}
            fields={shotsPage.fields}
            columns={draft.columns.map(shotsPage.fieldByCode).filter((f): f is NonNullable<typeof f> => !!f)}
            records={shotsPage.allShots as unknown as Array<Record<string, unknown>>}
            recordLabel={(r) => String(r.code)}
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
}

/** Prototype filter match for one filter against a shot. */
function shotMatchesFilter(shot: Shot, filter: Filter): boolean {
  const raw = shot[filter.field as keyof Shot];
  if (filter.op === 'is_null') return raw == null || raw === '';
  if (filter.op === 'is') return raw === filter.value;
  if (filter.op === 'is_not') return raw !== filter.value;
  if (filter.op === 'in') return Array.isArray(filter.value) && filter.value.includes(String(raw));
  if (filter.op === 'not_in') return Array.isArray(filter.value) && !filter.value.includes(String(raw));
  if (filter.op === 'lt') return typeof raw === 'number' && typeof filter.value === 'number' && raw < filter.value;
  if (filter.op === 'gt') return typeof raw === 'number' && typeof filter.value === 'number' && raw > filter.value;
  return true;
}

/**
 * Groups combine with groupMatch (all/any). Within a group, match is all or any.
 * Project-binding filters are always required, outside the group boolean.
 */
function shotMatchesFilterGroups(shot: Shot, groups: FilterGroup[], groupMatch: FilterMatch = 'all'): boolean {
  const bindings = groups.flatMap((group) => group.filters.filter(isProjectBinding));
  if (!bindings.every((filter) => shotMatchesFilter(shot, filter))) return false;
  const stripped = groups
    .map((group) => ({ ...group, filters: group.filters.filter((filter) => !isProjectBinding(filter)) }))
    .filter((group) => group.filters.length);
  if (!stripped.length) return true;
  const groupOk = (group: FilterGroup) =>
    group.match === 'any'
      ? group.filters.some((filter) => shotMatchesFilter(shot, filter))
      : group.filters.every((filter) => shotMatchesFilter(shot, filter));
  return groupMatch === 'any' ? stripped.some(groupOk) : stripped.every(groupOk);
}

function isProjectBinding(filter: Filter): boolean {
  if (filter.field !== 'projectId') return false;
  if (filter.op === 'is' && typeof filter.value === 'string') return true;
  return filter.op === 'in' && Array.isArray(filter.value) && filter.value.length === 1;
}
