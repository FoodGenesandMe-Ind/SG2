import {
  company,
  pages,
  people,
  resolvePageScope,
  type EffectiveField,
  normalizeFilterGroups,
  normalizeGroupMatch,
  projectConditionalFormats,
  resolveTableConfig,
  withProjectValues,
  projects,
  tables,
  type ConditionalFormat,
  type Task,
  type StatusDisplay,
  type Page,
  type PageScope,
  type TablePage,
  type TableView,
  type ViewDisplay,
  type WikiPage as WikiPageDef,
} from '@sgp/mock-data';
import { useCallback, useMemo, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { recordMatchesFilterGroups } from './filterMatch';
import { relatedField, withRelatedValues } from './relatedFields';
import { ColumnMenu } from './ColumnMenu';
import { requestIndex } from './queryCheck';
import { ManageFieldsDialog, type DraftField, type ViewFields } from './ManageFieldsDialog';
import { resolveReplacement } from './StatusConfig';
import { ConditionalFormatDialog } from './ConditionalFormatDialog';
import { ComponentStrip } from './ComponentStrip';
import type { Direction } from './directions';
import { GanttZoomSlider, type GanttLayout } from './Gantt';
import { Icon } from './Icon';
import { HOME_PAGE_ID, NAV_WIDTH_DEFAULT, NAV_WIDTH_MAX, NAV_WIDTH_MIN, NavTreeSpecimen, PERMISSIONS_PAGE_ID, RECYCLE_BIN_PAGE_ID, SETTINGS_PAGE_ID, shownFolder } from './NavTreeSpecimen';
import { SettingsPage } from './SettingsPage';
import { themeColorStyle, type ThemeMode } from './themeCatalog';
import { setThemeMode, useSessionTheme } from './themeStore';
import { tableInGlobalSearch, useExcludedSearchTables } from './globalSearchStore';
import { RecycleBinPage } from './RecycleBin';
import { getRemovedByTable, recycleProjects, recycleRecords, restoreRecycleBin, restoreRecycled, snapshotRecycleBin, useRecycled, type RecycleSnapshot } from './recycleStore';
import { UndoNotice, undoLabel } from './UndoNotice';
import { HoverTips } from './HoverTips';
import { archiveProject, getArchivedProjects, restoreArchivedProject, restoreArchivedProjects, useArchivedProjects } from './archiveStore';
import { RoleEditor } from './RoleEditor';
import { PersonDetail } from './PersonDetail';
import { NoteDetail } from './NoteDetail';
import { PageMenu } from './PageMenu';
import { PageLinksDialog, ProjectPeopleDialog, SharedPageView, SharePageDialog } from './sharing';
import { setEventActor } from './eventStore';
import type { ShareLink, SharedRows } from './linkStore';
import { CreatePlaceDialog, DeletePlaceDialog, NavContextMenu, type NavTarget } from './pageActions';
import { addFolder, ADMIN_FOLDER_ID, deleteFolder, deletePage, foldersOfSpace, folderPath, isPageDeleted, liveFolders, moveFolder, movePage, navSnapshot, restoreNav, setSharedWith, sharedWith, spaceOfPage, useNavState } from './navStore';
import { newTabPage, restoreTabs, tabSnapshot } from './detailTabStore';
import { TabHostContext, type TabHost } from './tabHost';
import { queryableTableCodes } from './queryEngine';
import { avatarOf, avatarSrc } from './avatars';
import { afterConfigure, layoutFields, layoutPart } from './configureSave';
import { completeLayout, layoutChanges, layoutFromPage, pageWithLayout, type PageLayout } from './pageLayout';
import { KanbanFieldSelect } from './RecordPage';
import { DashboardPage } from './Dashboard';
import { WikiPage } from './WikiPage';
import { IssueDetail } from './IssueDetail';
import { TableGrid } from './TableGrid';
import { kanbanFields, CardsView, KanbanView, ThumbsView } from './RecordViews';
import { DEFAULT_GANTT_COLUMNS, TASKS_PAGE_ID, TasksGantt } from './TasksPage';
import { canWrap, toggleWrap, type WrapPlace } from './wrap';
import { isChoiceField } from './StatusPill';
import { choiceDisplay, choiceDisplaysIn, isShotView, shapedField, withFieldEntry, withViewDisplay, type ShotView } from './viewDisplay';
import { nextSort } from './columns';
import { choiceOptions, notes, parentStatusChanges, tasks as allTasks, type GroupLevel } from '@sgp/mock-data';
import { LinkedRecordsPage, RecordDetail, type RecordSource } from './RecordDetail';
import { closeUnlinkRequest, connectionDef, moveConnections, pairChanges, setConnectionContext, useUnlinkRequest } from './connections';
import { reverseFieldsFor, setLinkContext, setReverseWriter, type ReverseWrite } from './reverseLinks';
import { RecordNavContext, type RecordNav } from './recordNav';
import { setProjectIcon } from './projectIconStore';
import { setTableIcon, useTableIcons } from './tableIconStore';
import { useSchemaChange } from './schemaStore';
import { findRecord, idsOfValue, isTemplateProject, recordById, recordName, recordsOf, tableIcon, tableLabel, type AnyRecord } from './records';
import { GlobalSearch, type SearchHit } from './GlobalSearch';
import { QuerySourceContext, splitParent, type QuerySource } from './queryFields';
import { ProjectFieldsContext, statusFieldIn, type FieldsOf } from './projectFields';
import { canAddSharedPage, canConfigurePages, canManageMembers, canManageSharedPages, canShareByLink, canEditRecord, canEditTable, canLockHere, canLockRecord, CONFIGURE_BLOCKED, canReadLinkedRecord, canReadRecord, canReadField, conditionBlock, permissionNameFor, recordBlock, EditBlockContext, FieldReadContext, LinkReadContext, readAccessFor, type EditBlock, type LinkRead } from './editRules';
import { excludesNote, fullRecord, isRestricted, leavesOut, setReadAccess, shownLevels, shownRecord } from './hiddenFields';
import { addLockReason, archiveLockReason, deleteLockReason, lockOf, setLockContext, writeLockReason } from './recordLocks';
import { personName, projectConfigWrites, writeLock, type CompanyAssignment, type RoleDraft } from './roles';
import { CreateProjectDialog } from './CreateProjectDialog';
import { CreateRecordDialog, NewRecordNotice } from './CreateRecordDialog';
import { NewRecordContext, type NewRecordSignal } from './recordPages';
import { companyWrites, getAllRoles, getCompanyAssignments, lockoutReason, setAllRoles, setCompanyAssignments, useCompanyAssignments, useCompanyRoles, useMemberships, useProjectRoles, useSessionProjects } from './roleStore';
import { Breadcrumbs, type Breadcrumb } from './Breadcrumbs';
import { noteSubject } from './notes';
import { PAGE_SEARCH_TITLE, searchRecords } from './pageSearch';
import { AddButton, CardColumnsPicker, clampColumns, clampKanbanColumns, KANBAN_COLUMNS, SearchField, ThumbSizeSlider, ViewSwitcher } from './PageControls';
import {
  applyLegacyReplacement,
  copyShots,
  DeleteProjectsDialog,
  UnlinkConnectionsDialog,
  DeleteRecordsDialog,
  exportShotsCsv,
  LegacyPasteDialog,
  legacyPasteIssues,
  PasteRecordsDialog,
  planPaste,
  RecordActionMenu,
  shotClip,
  useCopiedShots,
  type LegacyPasteIssue,
} from './recordActions';
import { groupingLabel, taskGroupFields } from './grouping';
import { defaultTablePages, getTablePage, tablePageById, withGrouping, withRecordEdits, withRecordPatches, withSort, VIEW_LABEL, type TablePageModel } from './tablePage';
import { countLabel, labelInText, tableKind, singularLabel } from './tableKind';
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
const NAV_OPEN_KEY = 'sgp.navOpen';
const NAV_WIDTH_KEY = 'sgp.navWidth';

const PROJECT_ID = 'prj01';

export type SpecimenPage = 'shots' | 'tasks' | 'dashboard' | 'wiki' | 'projects' | 'home' | 'permissions';

/** A link value after its field's tables changed: only ids still found in those tables stay. */
function fitLinks(value: unknown, field: EffectiveField) {
  const ids = (Array.isArray(value) ? value : value == null || value === '' ? [] : [value]).map(String).filter((id) => findRecord(field.linkTo ?? [], id));
  return field.type === 'link' ? ids[0] : ids;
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

function TopBar({
  viewerId,
  find,
  onOpen,
  undo,
  mode,
  onToggleMode,
}: {
  viewerId: string;
  find: (query: string) => SearchHit[];
  onOpen: (table: string, id: string) => void;
  undo?: { label: string; onUndo: () => void; onDismiss: () => void };
  mode: ThemeMode;
  onToggleMode: () => void;
}) {
  const viewer = people.find((p) => p.id === viewerId);
  const initials = (viewer?.name ?? '?').split(' ').map((w) => w[0]).join('').slice(0, 2);
  const avatar = avatarSrc(avatarOf(viewerId), 'small');
  const dark = mode === 'dark';
  const modeTitle = dark
    ? 'Dark theme is on. Click to switch to the light theme.'
    : 'Light theme is on. Click to switch to the dark theme.';
  return (
    <header className="relative flex h-10 shrink-0 items-center gap-4 bg-chrome px-3 text-chrome-fg">
      {undo && <UndoNotice label={undo.label} onUndo={undo.onUndo} onDismiss={undo.onDismiss} />}
      <span className="flex items-center gap-2 font-semibold tracking-tight">
        <Icon name="clapperboard" size={16} /> SGPipeline
      </span>
      <span className="text-sm text-chrome-muted">{company.name}</span>
      <span className="ml-auto">
        <GlobalSearch find={find} onOpen={onOpen} />
      </span>
      <span className="flex items-center gap-3 text-chrome-muted">
        <button
          type="button"
          className="flex items-center justify-center rounded-sm hover:text-chrome-fg"
          aria-label={dark ? 'Switch to the light theme' : 'Switch to the dark theme'}
          title={modeTitle}
          onClick={onToggleMode}
        >
          <Icon name={dark ? 'sun' : 'moon'} size={16} />
        </button>
        <span title="Inbox" className="flex">
          <Icon name="inbox" size={16} />
        </span>
        <span title="Notifications" className="flex">
          <Icon name="bell" size={16} />
        </span>
        <span
          className="flex size-7 items-center justify-center overflow-hidden rounded-full bg-accent text-xs font-semibold text-fg-inverse"
          title={viewer?.name}
        >
          {avatar ? <img src={avatar} alt={viewer?.name} draggable={false} className="size-full object-cover" /> : initials}
        </span>
      </span>
    </header>
  );
}

function PageHeader({
  title,
  projectName,
  summaryFlash = 0,
  folder,
  pageMenu,
  summary,
  searchLabel,
  search,
  onSearch,
  addLabel,
  onAdd,
  addDisabledReason,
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
  projectName: string;
  folder: string;
  pageMenu?: ReactNode;
  summary: string;
  /** Changes when the record count changes after a notice, to flash it green. */
  summaryFlash?: number;
  searchLabel: string;
  search: string;
  onSearch: (value: string) => void;
  addLabel: string;
  onAdd?: () => void;
  addDisabledReason?: string;
  views: TableView[];
  view: TableView;
  onView: (view: TableView) => void;
  controls?: ReactNode;
  /** Fields the page is grouped by, in order. Absent when it is not grouped. */
  groupingLabel?: string;
  /** Absent where grouping lives in Configure instead (Shots page). */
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
        <span className="shrink-0">{projectName}</span>
        <Icon name="chevron-right" size={12} className="shrink-0" />
        {folder !== projectName && (
          <>
            <span className="shrink-0">{folder}</span>
            <Icon name="chevron-right" size={12} className="shrink-0" />
          </>
        )}
        <h1 className="shrink-0 text-xl font-semibold text-fg">{title}</h1>
        <span className="relative min-w-0 truncate rounded-sm pl-1 text-sm" title={summary}>
          — {summary}
          {summaryFlash > 0 && (
            <span key={summaryFlash} aria-hidden className="sgp-cell-flash absolute inset-0 rounded-sm" style={{ background: 'var(--sgp-color-success)' }} />
          )}
        </span>
      </nav>
      <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-2">
        <span className="flex items-center">{controls}</span>
        <SearchField label={searchLabel} title={PAGE_SEARCH_TITLE} value={search} onChange={onSearch} />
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
        <AddButton label={addLabel} onClick={onAdd} disabledReason={addDisabledReason} />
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
  /** When set, overrides the saved open/shut preference for this specimen. */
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
  initialNavOpen,
  initialDetail,
  showComponents = true,
  height = 600,
  viewerId = 'p01',
  initialFormats,
  initialFormatColumn,
  initialProjectFormats,
  initialFieldsOpen = false,
  initialFieldsSection = 'fields',
}: SpecimenProps) {
  const sessionTheme = useSessionTheme();
  const shownMode = sessionTheme?.mode ?? theme;
  const themePaint = {
    colorScheme: shownMode,
    ...(sessionTheme?.colors ? themeColorStyle(sessionTheme.colors) : {}),
  };
  const initialPageId =
    initialPage === 'tasks'
      ? TASKS_PAGE_ID
      : initialPage === 'dashboard'
        ? DASHBOARD_PAGE_ID
        : initialPage === 'wiki'
          ? 'pg-lmp-wiki-home'
        : initialPage === 'projects'
          ? 'pg-projects'
          : initialPage === 'home'
            ? HOME_PAGE_ID
            : initialPage === 'permissions'
              ? PERMISSIONS_PAGE_ID
              : SHOTS_PAGE_ID;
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
  const recycled = useRecycled();
  useArchivedProjects();
  const removedRecordIds = useMemo(() => getRemovedByTable(), [recycled]);
  const [customFieldsBy, setCustomFieldsBy] = useState<PerTable<EffectiveField[]>>({});
  const [removedFieldsBy, setRemovedFieldsBy] = useState<PerTable<string[]>>({});
  const [fieldPatchesBy, setFieldPatchesBy] = useState<PerTable<Record<string, Partial<EffectiveField>>>>({});
  const [projectFormatsBy, setProjectFormatsBy] = useState<PerTable<ConditionalFormat[]>>({});
  const [quickFilterOpen, setQuickFilterOpen] = useState(false);
  const [pageSearch, setPageSearch] = useState('');
  const [quickFilter, setQuickFilter] = useState<QuickFilterState>(() => emptyQuickFilter());
  const [fieldsOpen, setFieldsOpen] = useState(initialFieldsOpen);
  const [fieldsStart, setFieldsStart] = useState<string | undefined>(undefined);
  // Configure is the only dialog: Database for fields, Display for views.
  const [fieldsMode, setFieldsMode] = useState<'fields' | 'view'>('view');
  const [fieldsSection, setFieldsSection] = useState<'fields' | 'formats' | 'group' | 'data' | 'summary'>(initialFieldsSection);
  const [settingsTable, setSettingsTable] = useState(tables[0]?.api_name ?? 'Shot');
  const [createProjectOpen, setCreateProjectOpen] = useState(false);
  const [createRecordOpen, setCreateRecordOpen] = useState(false);
  const [createdRecord, setCreatedRecord] = useState<{ id: string; ids?: string[]; n: number } | null>(null);
  const [offPageNotice, setOffPageNotice] = useState<string | null>(null);
  const [countFlash, setCountFlash] = useState(0);
  const [projectRoles] = useProjectRoles();
  const [companyRoles] = useCompanyRoles();
  const [memberships] = useMemberships();
  const [companyAssignments] = useCompanyAssignments();
  const sessionProjects = useSessionProjects();
  useSchemaChange();
  const generatedPages = defaultTablePages(sessionProjects);
  const openFields = (_mode: 'fields' | 'view', field?: string, section: 'fields' | 'formats' | 'group' | 'data' | 'summary' = 'fields') => {
    setFieldsMode('view');
    setFieldsStart(field);
    setFieldsSection(section);
    setFieldsOpen(true);
  };
  const [locks, setLocks] = useState<Record<string, 'locked' | 'system'>>({ sh010_10: 'locked', sh030_30: 'system' });
  const copiedRecords = useCopiedShots();
  const [recordMenu, setRecordMenu] = useState<
    { kind: 'records'; x: number; y: number; shots: AnyRecord[] } | { kind: 'paste'; x: number; y: number } | null
  >(null);
  const [recordConfirm, setRecordConfirm] = useState<{ kind: 'delete'; shots: AnyRecord[] } | { kind: 'paste' } | null>(null);
  const [legacyPaste, setLegacyPaste] = useState<{ shots: AnyRecord[]; issues: LegacyPasteIssue[]; index: number } | null>(null);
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
  const [navOpen, setNavOpenState] = useState(() => {
    if (initialNavOpen !== undefined) return initialNavOpen;
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem(NAV_OPEN_KEY);
      if (saved === '0') return false;
      if (saved === '1') return true;
      // Migrate the old docked/undocked preference: undocked started shut.
      const legacy = localStorage.getItem('sgp.navMode');
      if (legacy === 'undocked') return false;
    }
    return true;
  });
  const setNavOpen = (open: boolean) => {
    setNavOpenState(open);
    if (typeof localStorage !== 'undefined') localStorage.setItem(NAV_OPEN_KEY, open ? '1' : '0');
  };
  const [navWidth, setNavWidthState] = useState(() => {
    if (typeof localStorage === 'undefined') return NAV_WIDTH_DEFAULT;
    const saved = Number(localStorage.getItem(NAV_WIDTH_KEY));
    if (!Number.isFinite(saved)) return NAV_WIDTH_DEFAULT;
    return Math.min(NAV_WIDTH_MAX, Math.max(NAV_WIDTH_MIN, saved));
  });
  const setNavWidth = (width: number) => {
    setNavWidthState(width);
    if (typeof localStorage !== 'undefined') localStorage.setItem(NAV_WIDTH_KEY, String(width));
  };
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
        ...(initialStatusDisplay ? { statusDisplay: { status: initialStatusDisplay } } : {}),
        ...(initialFormats ? { formats: initialFormats } : {}),
      }),
    };
  });
  const [drafts, setDrafts] = useState<Record<string, PageLayout>>(saved);
  const [pageId, setPageId] = useState(initialPageId);
  useExcludedSearchTables();
  useTableIcons();
  const tablePage = (id: string) => extraPages.find((p) => p.id === id) ?? generatedPages.find((p) => p.id === id) ?? tablePageById(id);
  const dashboardPage = (id: string) => {
    const page = pages.find((item) => item.id === id);
    return page?.type === 'dashboard' ? page : undefined;
  };
  const wikiPage = (id: string): WikiPageDef | undefined => {
    const page = pages.find((item) => item.id === id);
    return page?.type === 'wiki' ? page : undefined;
  };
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

  const recordPatchesRef = useRef(recordPatches);
  recordPatchesRef.current = recordPatches;
  /** A table's records with this session's edits. Reads through the ref, so edits made in one event build on each other. */
  const liveRecordsOf = (code: string): AnyRecord[] =>
    [...recordsOf(code), ...(addedRecords[code] ?? [])]
      .filter((record) => !(removedRecordIds[code] ?? []).includes(record.id))
      .map((record) => ({ ...record, ...recordPatchesRef.current[code]?.[record.id] }));
  // Set before any page reads records, because connection tables are read from other tables' links.
  setConnectionContext(
    liveRecordsOf,
    (code, field) => {
      if ((removedFieldsBy[code] ?? []).includes(field)) return undefined;
      const found = [...(resolveTableConfig(code, null)?.fields ?? []), ...(customFieldsBy[code] ?? [])].find((item) => item.api_name === field);
      return found && { ...found, ...fieldPatchesBy[code]?.[field] };
    },
    viewerId,
  );
  const unlinkRequest = useUnlinkRequest();
  const basePage = getTablePage(dataPage);
  const kind = basePage.kind;
  const projectId = basePage.projectId ?? PROJECT_ID;
  /** Company pages show Company's statuses; a project page shows its project's own. */
  const statusProjectId = basePage.projectId ?? null;
  // Field configuration is Company-owned. A change made on any page applies to that table everywhere.
  const scoped = (code: string) => code;
  const customFields = customFieldsBy[scoped(table)] ?? [];
  const fieldPatches = fieldPatchesBy[scoped(table)] ?? {};
  const removedFieldCodes = removedFieldsBy[table] ?? [];
  const projectFormats =
    projectFormatsBy[table] ??
    (table === tablePageById(initialPageId)?.query.table ? initialProjectFormats : undefined) ??
    projectConditionalFormats.find((p) => p.projectId === projectId && p.table === table)?.formats ??
    [];
  const setProjectFormats = (formats: ConditionalFormat[]) => setProjectFormatsBy((all) => ({ ...all, [table]: formats }));
  const editBatch = useRef<{ table: string; before: Record<string, Partial<AnyRecord> | undefined>; bin?: RecycleSnapshot; permissions?: CompanyAssignment[] } | null>(null);
  const [undo, setUndo] = useState<{ label: string; run: () => void } | null>(null);
  const tableWords = (code: string) => {
    const label = tableLabel(code);
    const noun = tableKind(code, PROJECT_ID)?.noun ?? label;
    return { singular: noun.charAt(0).toUpperCase() + noun.slice(1), plural: label };
  };
  const offerUndo = (label: string, run: () => void) => setUndo({ label, run });
  /** Everything a Database or Configure save writes, so one undo restores the lot. */
  const undoableSave = (context: string, run: () => void, describe?: string) => {
    const before = structuredClone({
      fieldPatchesBy,
      customFieldsBy,
      removedFieldsBy,
      projectFormatsBy,
      recordPatches,
      drafts,
      saved,
      pageNames,
      tableLabels,
    });
    const tabs = tabSnapshot();
    const nav = navSnapshot();
    run();
    offerUndo(describe ? `undo: ${describe} on ${context}` : `undo: save on ${context}`, () => {
      setFieldPatchesBy(before.fieldPatchesBy);
      setCustomFieldsBy(before.customFieldsBy);
      setRemovedFieldsBy(before.removedFieldsBy);
      setProjectFormatsBy(before.projectFormatsBy);
      setRecordPatches(() => before.recordPatches);
      setDrafts(before.drafts);
      setSaved(before.saved);
      setPageNames(before.pageNames);
      setTableLabels(before.tableLabels);
      restoreTabs(tabs);
      restoreNav(nav);
    });
  };
  /** Field permissions share the Permissions page's store, so they undo on their own. */
  const undoableRoles = (roles: RoleDraft[], describe?: string) => {
    const before = structuredClone(getAllRoles());
    setAllRoles(roles);
    offerUndo(describe ? `undo: ${describe}` : 'undo: permissions change', () => setAllRoles(before));
  };
  const saveAssignments = (next: CompanyAssignment[]) => {
    setCompanyAssignments(next);
    // A person created in this session is not in the saved list the live permission is laid over.
    setAddedRecords((all) => (all.Person ? { ...all, Person: all.Person.map((item) => ({ ...item, company_permission: next.find((row) => row.personId === item.id)?.roleId ?? 'co-default' })) } : all));
  };
  const noteRecordEdit = (code: string, id: string) => {
    if (!editBatch.current || editBatch.current.table !== code) {
      editBatch.current = { table: code, before: {} };
      queueMicrotask(() => {
        const batch = editBatch.current;
        editBatch.current = null;
        if (!batch) return;
        const ids = Object.keys(batch.before);
        if (!ids.length) return;
        const words = tableWords(batch.table);
        offerUndo(undoLabel('edit', ids.length, words.singular, words.plural), () => {
          if (batch.bin) restoreRecycleBin(batch.bin);
          if (batch.permissions) saveAssignments(batch.permissions);
          setRecordPatches((all) => {
            const nextTable = { ...all[batch.table] };
            for (const recordId of ids) {
              const previous = batch.before[recordId];
              if (previous) nextTable[recordId] = previous;
              else delete nextTable[recordId];
            }
            return { ...all, [batch.table]: nextTable };
          });
          if (batch.table === 'Project' || batch.table === 'Table') {
            for (const recordId of ids) {
              const previous = batch.before[recordId];
              const icon =
                typeof previous?.icon === 'string'
                  ? previous.icon
                  : batch.table === 'Table'
                    ? tables.find((item) => item.api_name === recordId)?.icon
                    : projects.find((item) => item.id === recordId)?.icon;
              if (typeof icon !== 'string' || !icon) continue;
              if (batch.table === 'Project') setProjectIcon(recordId, icon);
              else setTableIcon(recordId, icon);
            }
          }
        });
      });
    }
    if (!(id in editBatch.current.before)) editBatch.current.before[id] = recordPatchesRef.current[code]?.[id];
  };
  /** A person's Company permission lives with the permissions, not on the record, so an edit to it is taken out and saved there. */
  const withoutPermissions = (asked: ReverseWrite[]) => {
    const permissions: CompanyAssignment[] = [];
    const writes = asked.flatMap((write) => {
      if (write.table !== 'Person' || !('company_permission' in write.patch)) return [write];
      const { company_permission: roleId, ...patch } = write.patch;
      permissions.push({ personId: write.id, roleId: String(roleId) });
      return Object.keys(patch).length ? [{ ...write, patch }] : [];
    });
    return { writes, permissions };
  };
  /** Every record edit goes through here, so links, connection records, Recycle bin, and undo stay in step. */
  const writeRecords = (asked: ReverseWrite[]) => {
    const { writes, permissions } = withoutPermissions(asked);
    // Every page checks locks before it gets here and says why. This keeps a route that did not from writing.
    if (writeLockReason(asked)) return;
    // The same for permissions: a link edited from the other side can reach a record in a project the viewer cannot edit.
    for (const { table: code, id, patch } of asked) {
      const record = liveRecordsOf(code).find((item) => item.id === id);
      if (!record) continue;
      const own = projectFields(code, typeof record.project === 'string' ? record.project : null);
      const blocked = own.filter((field) => field.api_name in patch && !field.reverseOf).map((field) => conditionBlock(projectRoles, viewerId, null, code, record, field)).find(Boolean);
      if (blocked) {
        setOffPageNotice(blocked);
        return;
      }
    }
    if (permissions.length) {
      const held = getCompanyAssignments();
      const next = [...held.filter((item) => !permissions.some((change) => change.personId === item.personId)), ...permissions];
      const lockout = lockoutReason(undefined, next);
      if (lockout) {
        setOffPageNotice(lockout);
        return;
      }
      for (const { personId } of permissions) noteRecordEdit('Person', personId);
      if (editBatch.current) editBatch.current.permissions ??= held;
      saveAssignments(next);
    }
    for (const write of writes) {
      noteRecordEdit(write.table, write.id);
      if (write.table === 'Project' && typeof write.patch.icon === 'string') setProjectIcon(write.id, write.patch.icon);
      if (write.table === 'Table' && typeof write.patch.icon === 'string') setTableIcon(write.id, write.patch.icon);
    }
    const changes = pairChanges(writes);
    const connected = changes.unlinked.length > 0 || changes.linked.length > 0;
    if (connected && editBatch.current && !editBatch.current.bin) editBatch.current.bin = snapshotRecycleBin();
    const fresh = connected ? moveConnections(changes) : [];
    const apply = (all: typeof recordPatches) => {
      const next = { ...all };
      for (const { table: code, id } of fresh) {
        const { [id]: _emptied, ...rest } = next[code] ?? {};
        next[code] = rest;
      }
      for (const write of writes) next[write.table] = { ...next[write.table], [write.id]: { ...next[write.table]?.[write.id], ...write.patch } };
      return next;
    };
    recordPatchesRef.current = apply(recordPatchesRef.current);
    setRecordPatches(apply);
  };
  const patchRecord = (id: string, patch: Partial<AnyRecord>) => writeRecords([{ table, id, patch }]);
  const recordsEdited = withRecordEdits(basePage, addedRecords[table] ?? [], removedRecordIds[table] ?? []);
  const pageSort = draft.sort ?? dataPage.query.sort ?? [];
  const extraByTable: Record<string, EffectiveField[]> = {};
  for (const [key, fields] of Object.entries(customFieldsBy)) {
    extraByTable[key] = [...(extraByTable[key] ?? []), ...(fields ?? [])];
  }
  for (const [key, patches] of Object.entries(fieldPatchesBy)) {
    for (const [apiName, patch] of Object.entries(patches ?? {})) {
      if (!patch?.linkTo) continue;
      const base =
        (resolveTableConfig(key, null)?.fields ?? []).find((field) => field.api_name === apiName) ??
        (customFieldsBy[key] ?? []).find((field) => field.api_name === apiName);
      if (!base) continue;
      extraByTable[key] = [...(extraByTable[key] ?? []).filter((field) => field.api_name !== apiName), { ...base, ...patch }];
    }
  }
  const projectFields: FieldsOf = (code, project) => {
    const key = scoped(code);
    const fields = [
      ...(resolveTableConfig(code, project)?.fields ?? []).filter((field) => !field.reverseOf).map((field) => withProjectValues({ ...field, ...fieldPatchesBy[key]?.[field.api_name] }, project)),
      ...(customFieldsBy[key] ?? []),
    ];
    return [
      ...fields,
      ...reverseFieldsFor(code, project, extraByTable).map((field) => ({ ...field, system: true, ...fieldPatchesBy[key]?.[field.api_name] })),
    ];
  };
  // Set before any filter runs, so filters read this session's records and fields.
  setLinkContext(liveRecordsOf, (code, project) => projectFields(code, project).filter((field) => !(removedFieldsBy[code] ?? []).includes(field.api_name)), extraByTable);
  const hostFields = new Map<string, EffectiveField[]>();
  const tabFieldsOf: TabHost['fieldsOf'] = (code, project) => {
    const key = `${code}|${project ?? ''}`;
    if (!hostFields.has(key)) hostFields.set(key, projectFields(code, project).filter((field) => !(removedFieldsBy[code] ?? []).includes(field.api_name)));
    return hostFields.get(key)!;
  };
  // Set before anything is drawn, so no view, total, search, or copy shows a value the viewer's permission hides.
  setReadAccess(readAccessFor(projectRoles, viewerId, tabFieldsOf));
  const leftOut = (field: EffectiveField) => leavesOut(table, basePage.projectId ?? null, field);
  // Field edits (status order, formulas) apply before sorting and grouping, so both follow them.
  const patchedFields = [
    ...recordsEdited.fields.filter((field) => !field.reverseOf).map((field) => withProjectValues({ ...field, ...fieldPatches[field.api_name] }, statusProjectId)),
    ...reverseFieldsFor(table, projectId, extraByTable).map((field) => ({ ...field, system: true, ...fieldPatches[field.api_name] })),
  ];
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
  const matchedBy = (groups: typeof queryGroups, how: typeof groupMatch) =>
    patchedPage.allRecords.filter((record) => recordMatchesFilterGroups(record, groups, how, { fields: patchedFields, projectId }));
  const readableOf = (records: AnyRecord[]) => records.filter((record) => canReadRecord(projectRoles, viewerId, table, record));
  const matched = matchedBy(queryGroups, groupMatch);
  const readable = readableOf(matched);
  const restrictedCount = matched.length - readable.length;
  const queried = readable.map((record) => withRelatedValues(shownRecord(table, record), relatedUsed));
  const quickFilterColumns = useMemo(() => {
    const codes = draft.columns ?? dataPage.query.columns ?? [];
    return codes
      .map(
        (code) =>
          patchedFields.find((field) => field.api_name === code) ??
          customFields.find((field) => field.api_name === code) ??
          relatedUsed.find((field) => field.api_name === code),
      )
      .filter((field): field is EffectiveField => !!field && !leftOut(field));
  }, [draft.columns, patchedFields, customFields, relatedUsed, dataPage.query.columns]);
  const quickFilterSections = useMemo(() => analyzeQuickFilters(queried, quickFilterColumns, sortFields), [queried, quickFilterColumns, sortFields]);
  const afterQuickFilter = useMemo(
    () => applyQuickFilter(queried, quickFilterSections, quickFilter, sortFields),
    [queried, quickFilterSections, quickFilter, sortFields],
  );
  /** The search box narrows what the Filters panel leaves. */
  const found = searchRecords(afterQuickFilter, pageSearch, kind.nameField, draft.columns ?? dataPage.query.columns ?? [], sortFields, (code, id) => {
    const linked = liveRecordsOf(code).find((record) => record.id === id);
    return !!linked && canReadRecord(projectRoles, viewerId, code, linked);
  });
  const pageBase: TablePageModel = {
    ...patchedPage,
    allRecords: found,
    fields: patchedFields,
    fieldByCode: (code: string) => {
      const field =
        patchedFields.find((item) => item.api_name === code) ??
        relatedUsed.find((item) => item.api_name === code);
      return !field || field.hidden || leftOut(field) ? undefined : field;
    },
  };
  const groupLevels = (levels: GroupLevel[]) => shownLevels(levels, table, basePage.projectId ?? null, sortFields);
  const model = withGrouping(withSort(pageBase, pageSort, sortFields), groupLevels(draft.grouping));
  const filtersAreActive = quickFilterActive(quickFilter);
  const narrowed = filtersAreActive || !!pageSearch.trim();
  const page: 'table' | 'dashboard' | 'wiki' = current ? 'table' : wikiPage(pageId) ? 'wiki' : 'dashboard';
  const statusDisplay = draft.statusDisplay;
  const setView = (view: TableView) => update(() => ({ view }));
  const setThumbSize = (thumbSize: number) => update(() => ({ thumbSize }));
  const stepCardColumns = (delta: number) => update((l) => ({ cardColumns: clampColumns(l.cardColumns + delta) }));
  const setZoom = (zoom: number) => update(() => ({ zoom }));
  /** Why nobody can create or delete records of this table: the platform or a link writes them. */
  /** A new record on this page belongs to its project, so that project's permission decides. */
  const newHere = { id: '', ...(basePage.projectId ? { project: basePage.projectId } : {}) } as AnyRecord;
  const createLock = writeLock(table, 'create');
  const deleteLock = (records: AnyRecord[]) => writeLock(table, 'delete') ?? recordBlock(projectRoles, viewerId, 'delete', table, records) ?? deleteLockReason(table, records);
  const onRecordCommand = (command: 'copy' | 'export' | 'delete', shots: AnyRecord[]) => {
    if (command === 'copy') copyShots(model, shots, statusDisplay);
    else if (command === 'export') exportShotsCsv(shotClip(model, shots, statusDisplay));
    else if (deleteLock(shots)) return;
    // The Recycle bin keeps the whole record, so restoring one brings back values this viewer cannot read.
    else setRecordConfirm({ kind: 'delete', shots: shots.map(fullRecord) });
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
  const mayLockHere = table !== 'Event' && canLockHere(projectRoles, viewerId, basePage.projectId ?? null, table);
  /** Who may edit records, and each record's lock: shared by the table, cards, kanban, and thumbnails. */
  const recordEditProps = {
    lockOf,
    onEditRecord: canEditTable(projectRoles, viewerId, basePage.projectId ?? null, table, projectFields(table, projectId)) ? patchRecord : undefined,
    onToggleLock: mayLockHere
      ? (id: string) => {
          const currentLock = locks[id] ?? 'open';
          const record = liveRecordsOf(table).find((item) => item.id === id);
          if (currentLock === 'system' || !record || !canLockRecord(projectRoles, viewerId, table, record)) return;
          const words = tableWords(table);
          setLocks((all) => {
            const next = { ...all };
            if (currentLock === 'locked') delete next[id];
            else next[id] = 'locked';
            return next;
          });
          offerUndo(undoLabel(currentLock === 'locked' ? 'unlock' : 'lock', 1, words.singular, words.plural), () =>
            setLocks((all) => {
              const restored = { ...all };
              if (currentLock === 'locked') restored[id] = 'locked';
              else delete restored[id];
              return restored;
            }),
          );
        }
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
    !!current && (current.ownerId === viewerId || (current.shared && canConfigurePages(projectRoles, viewerId, basePage.projectId ?? null)));
  const canManageSchema = companyWrites(viewerId, 'manageFields');
  const peopleBlocked = (project: string) =>
    canManageMembers(projectRoles, viewerId, project) ? undefined : 'Changing who is on this project needs Manage permissions and members on the project, or Manage permissions in your Company permission.';
  const canManagePermissions = companyWrites(viewerId, 'manageRoles');
  const rolesBlocked = canManagePermissions ? undefined : 'Changing who can see and edit fields needs a Company permission with Manage permissions.';
  const lockedField: EffectiveField = { api_name: 'locked', label: 'Locked', type: 'checkbox', system: true, hidden: false };
  setReverseWriter(writeRecords);
  setEventActor(viewerId);
  setLockContext(locks, liveRecordsOf, (code) => projectFields(code, projectId));
  const reverseFields = reverseFieldsFor(table, projectId, extraByTable).map((field) => ({ ...field, system: true, ...fieldPatches[field.api_name] }));
  const manageFields = [
    ...model.fields.filter((field) => !removedFieldCodes.includes(field.api_name) && !field.reverseOf),
    ...customFields,
    ...reverseFields,
    ...relatedUsed,
    ...(mayLockHere ? [lockedField] : []),
  ];
  const wrapColumn = !!menu && page === 'table' && draft.view === 'table' && canWrap(manageFields.find((field) => field.api_name === menu.field));
  // The gantt always draws Task records: the page's own (a Tasks table) or the tasks of its records (has tasks).
  const taskFields = [
    ...(resolveTableConfig('Task', projectId)?.fields ?? []).filter((field) => !field.reverseOf).map((field) => withProjectValues({ ...field, hidden: false, ...fieldPatchesBy[scoped('Task')]?.[field.api_name] }, statusProjectId)),
    ...(customFieldsBy[scoped('Task')] ?? []),
    ...reverseFieldsFor('Task', projectId, extraByTable).map((field) => ({ ...field, system: true, ...fieldPatchesBy[scoped('Task')]?.[field.api_name] })),
  ];
  const wrapBlockedInGantt = !!menu && draft.view === 'gantt' && canWrap(taskFields.find((field) => field.api_name === menu.field));
  const ganttTasks: Task[] =
    kind.gantt === 'records'
      ? (model.allRecords as unknown as Task[])
      : kind.gantt === 'tasks'
        ? allTasks
            .filter((task) => model.allRecords.some((record) => record.id === task.link))
            .map((task) => shownRecord('Task', { ...task, ...recordPatches.Task?.[task.id] }) as Task)
        : [];
  const patchTask = (id: string, patch: Partial<AnyRecord>) => writeRecords([{ table: 'Task', id, patch }]);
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
    // The list belongs to the table, so every record that holds the value moves, not just the ones on this page.
    const moves = liveRecordsOf(table)
      .map((record) => {
        const from = String(record[field.api_name] ?? '');
        return replacements[from] ? { id: record.id, to: resolveReplacement(from, replacements) } : null;
      })
      .filter((move): move is { id: string; to: string } => !!move);
    if (moves.length === 0) return;
    setRecordPatches((all) => {
      const next = { ...all[table] };
      for (const move of moves) next[move.id] = { ...next[move.id], [field.api_name]: move.to };
      return { ...all, [table]: next };
    });
  };
  // Each view can keep its own sort, grouping, status display, and number and date formats.
  const shotView: ShotView | null = isShotView(draft.view) ? draft.view : null;
  const sortFor = (view: ShotView) => draft.viewDisplay?.[view]?.sort ?? pageSort;
  const groupingFor = (view: ShotView) => groupLevels(draft.viewDisplay?.[view]?.grouping ?? draft.grouping);
  const taskLevels = shownLevels(draft.taskGrouping, 'Task', basePage.projectId ?? null, taskFields);
  const statusFor = (view: TableView) => choiceDisplaysIn(statusDisplay, draft.viewDisplay?.[view]?.statusDisplay);
  const formatsIn = (view: TableView) => [...draft.formats, ...projectFormats].filter((rule) => !rule.views || rule.views.includes(view));
  const setViewDisplay = (view: TableView, change: (current: ViewDisplay) => ViewDisplay) =>
    update((layout) => ({ viewDisplay: withViewDisplay(layout.viewDisplay ?? draft.viewDisplay, view, change) }));
  const viewPage = (view: ShotView): TablePageModel => {
    const own = draft.viewDisplay?.[view];
    const ordered = own?.sort || own?.grouping ? withGrouping(withSort(pageBase, sortFor(view), sortFields), groupingFor(view)) : model;
    const fields = manageFields.map((field) => shapedField(field, own)).filter((field) => !field.hidden && !leftOut(field));
    return {
      ...ordered,
      fields,
      fieldByCode: (code: string) => fields.find((field) => field.api_name === code),
      summaries: own?.summaries,
    };
  };
  const currentGrouping = shotView ? groupingFor(shotView) : groupLevels(draft.grouping);
  /** The views the page offers in its switcher: those enabled in Configure, or every one the table has. */
  const enabledOf = (all: TableView[]) => (draft.enabledViews ? all.filter((item) => draft.enabledViews!.includes(item)) : all);
  const projectName = basePage.projectId ? String(recordById('Project', basePage.projectId)?.name ?? '') : company.name;
  useNavState();
  /** The folders a page is in, outermost first; none at the top level of its space. */
  const folderOf = (page: Page) => shownFolder(page, [...pages, ...generatedPages, ...extraPages]);
  const foldersAbove = (page: Page) => (page.shared ? folderPath(folderOf(page)) : page.ownerId === viewerId ? ['My Pages'] : ['My Pages', 'Shared with Me']);
  const folderLabel = (p: TablePage) => foldersAbove(p).join(' / ') || projectName;
  const startPageTrail = (): { project: string; folders?: string[]; name: string } => {
    const admin = folderPath(ADMIN_FOLDER_ID)[0] ?? 'Admin';
    if (pageId === HOME_PAGE_ID) return { project: company.name, name: 'Home' };
    if (pageId === PERMISSIONS_PAGE_ID) return { project: company.name, folders: [admin], name: 'Permissions' };
    if (pageId === SETTINGS_PAGE_ID) return { project: company.name, folders: [admin], name: 'Settings' };
    if (pageId === RECYCLE_BIN_PAGE_ID) return { project: company.name, name: 'Recycle bin' };
    const dash = dashboardPage(pageId);
    if (dash) {
      const scope = resolvePageScope(dash);
      const project = scope.level === 'project' ? String(recordById('Project', scope.projectId)?.name ?? scope.projectId) : company.name;
      return { project, folders: foldersAbove(dash), name: pageNames[dash.id] ?? dash.name };
    }
    const wiki = wikiPage(pageId);
    if (wiki) {
      const scope = resolvePageScope(wiki);
      const project = scope.level === 'project' ? String(recordById('Project', scope.projectId)?.name ?? scope.projectId) : company.name;
      return { project, folders: foldersAbove(wiki), name: pageNames[wiki.id] ?? wiki.name };
    }
    return {
      project: projectName,
      folders: current ? foldersAbove(current) : [],
      name: current?.name ?? kind.label,
    };
  };
  const startPageName = () => startPageTrail().name;
  const pageTrailCrumbs = (lastClickable = false): Breadcrumb[] => {
    const start = startPageTrail();
    return [
      { label: start.project },
      ...(start.folders ?? []).map((label) => ({ label })),
      lastClickable ? { label: start.name, onClick: closeDetail, title: `Go back to ${start.name}` } : { label: start.name },
    ];
  };
  const tableConfig = resolveTableConfig(table, projectId);
  const ganttIsTasks = kind.gantt === 'tasks';
  const Noun = `${kind.noun.charAt(0).toUpperCase()}${kind.noun.slice(1)}`;
  /** What a gantt of tasks calls the record each task is linked to: "Shot" on a shots page, "Link" on the Tasks page. */
  const taskLinkLabel = ganttIsTasks ? Noun : 'Link';
  const fieldLabel = (code: string) => {
    if (draft.view === 'gantt' && code === 'link') return taskLinkLabel;
    return (
      tableConfig?.fields.find((field) => field.api_name === code)?.label ??
      customFields.find((field) => field.api_name === code)?.label ??
      taskFields.find((field) => field.api_name === code)?.label ??
      code
    );
  };
  /**
   * Page columns first, then every other field by name, then hidden fields, marked "(hidden)". Grouping and
   * sorting can use any field, shown or not.
   */
  const orderedForPicking = (pool: EffectiveField[]) => {
    const inColumns = draft.columns.map((code) => pool.find((field) => field.api_name === code)).filter((field): field is EffectiveField => !!field);
    const byName = (a: EffectiveField, b: EffectiveField) => a.label.localeCompare(b.label);
    const rest = pool.filter((field) => !draft.columns.includes(field.api_name));
    return [...inColumns, ...rest.filter((field) => !field.hidden).sort(byName), ...rest.filter((field) => field.hidden).sort(byName)].map((field) => ({
      api_name: field.api_name,
      label: field.hidden ? `${field.label} (hidden)` : field.label,
      type: field.type,
    }));
  };
  /** With hidden fields, and session custom fields and edits. */
  const allTableFields = () => {
    const known = new Set(manageFields.map((field) => field.api_name));
    const hidden = (tableConfig?.fields ?? []).filter((field) => field.hidden && !known.has(field.api_name));
    return [...manageFields, ...hidden];
  };

  // A record with several links groups under that set of links, for example "Ezra, Pip".
  const groupFields = () => orderedForPicking(allTableFields().filter((field) => field.type !== 'media' && field.api_name !== 'id'));

  /** Any field except the thumbnail and the lock, hidden ones included. */
  const tableSortFields = () => orderedForPicking(allTableFields().filter((field) => field.type !== 'media' && field.api_name !== 'locked'));

  /** Page saves write pages, saved layouts, drafts, and the open page; one undo restores the lot. */
  const undoablePageChange = (label: string, run: () => void) => {
    const before = { extraPages, saved, drafts, pageId, pageNames };
    const nav = navSnapshot();
    run();
    offerUndo(label, () => {
      setExtraPages(before.extraPages);
      setSaved(before.saved);
      setDrafts(before.drafts);
      setPageId(before.pageId);
      setPageNames(before.pageNames);
      restoreNav(nav);
    });
  };
  /** Adds a page to the left nav and opens it. */
  const addPage = (page: TablePage, label: string) => {
    undoablePageChange(label, () => {
      const layout = layoutFromPage(page);
      setExtraPages((list) => [...list, page]);
      setSaved((all) => ({ ...all, [page.id]: layout }));
      setDrafts((all) => ({ ...all, [page.id]: layout }));
      setPageId(page.id);
      closeDetail();
    });
  };
  const listedPages = [...pages, ...generatedPages, ...extraPages].filter((page) => !isPageDeleted(page.id));
  const pageSpaceOf = (page: { id: string; query?: { table: string }; type?: string }) => {
    const scope = resolvePageScope(page as (typeof pages)[number]);
    return scope.level === 'project' ? scope.projectId : 'company';
  };
  const namesInSpace = (space: string, exceptId?: string) =>
    listedPages
      .filter((page) => page.id !== exceptId && pageSpaceOf(page) === space)
      .map((page) => pageNames[page.id] ?? page.name);
  const currentSpace = current ? pageSpaceOf(current) : 'company';
  const spaceName = (scope: PageScope) => (scope.level === 'project' ? String(recordById('Project', scope.projectId)?.name ?? scope.projectId) : company.name);
  const folderChoices = (scope: PageScope) => [{ id: '', label: `${spaceName(scope)} (top level)` }, ...foldersOfSpace(scope).map((place) => ({ id: place.id, label: place.path }))];
  const mayShare = canAddSharedPage(projectRoles, viewerId, basePage.projectId ?? null);
  const mayManagePage = (page: Page) => page.ownerId === viewerId || (page.shared && canManageSharedPages(projectRoles, viewerId, pageSpaceOf(page) === 'company' ? null : pageSpaceOf(page)));
  const placesFor: TabHost['placesFor'] = (project) => {
    const scope: PageScope = project ? { level: 'project', projectId: project } : { level: 'company' };
    return {
      levelLabel: spaceName(scope),
      folders: folderChoices(scope),
      defaultFolderId: '',
      takenPageNames: namesInSpace(project ?? 'company'),
      personalPageNames: namesInSpace('company'),
      pageSpace: project ? 'project' : 'company',
    };
  };
  const [sharing, setSharing] = useState<'people' | 'links' | null>(null);
  const [openLink, setOpenLink] = useState<ShareLink | null>(null);
  const [peopleOn, setPeopleOn] = useState<string | null>(null);
  const [navMenu, setNavMenu] = useState<{ target: NavTarget; x: number; y: number } | null>(null);
  /** Asked before a page or folder is made or deleted, from the left nav or the Page menu. */
  const [navAsk, setNavAsk] = useState<{ kind: 'createPage' | 'createFolder' | 'delete'; target: NavTarget } | null>(null);
  const targetOf = (page: Page, label: string): NavTarget => ({ label, scope: spaceOfPage(page), spaceLabel: spaceName(spaceOfPage(page)), folderId: folderOf(page), page, personal: !page.shared });
  const createPageAt = (target: NavTarget, name: string, code: string, folderId: string) => {
    const project = target.scope.level === 'project' ? target.scope.projectId : null;
    const def = tables.find((item) => item.api_name === code);
    const inProject = project && def?.fields.some((field) => field.api_name === 'project');
    const page = newTabPage(name, name, code, inProject ? [{ id: 'fg-project-scope', match: 'all', filters: [{ field: 'project', op: 'is', value: project }] }] : []);
    addPage(
      { ...page, id: `pg-new-${Date.now()}`, view: 'table', ownerId: viewerId, shared: !target.personal, ...(folderId ? { folderId } : {}) },
      `undo: created the ${name} page`,
    );
  };
  const deletePlace = ({ page, folder, label }: NavTarget) => {
    if (folder) undoablePageChange(`undo: deleted the ${label} folder`, () => deleteFolder(folder.id));
    if (page)
      undoablePageChange(`undo: deleted the ${label} page`, () => {
        deletePage(page.id);
        if (page.id === pageId) {
          setPageId(HOME_PAGE_ID);
          closeDetail();
        }
      });
  };
  const saveCopy = (name: string, where: Pick<TablePage, 'shared' | 'folderId'>) => {
    if (!current) return;
    const id = `pg-session-${extraPages.length + 1}`;
    setExtraPages((list) => [...list, pageWithLayout(current, draft, { id, name, ownerId: viewerId, ...where })]);
    setSaved((all) => ({ ...all, [id]: draft }));
    setDrafts((all) => ({ ...all, [id]: draft, [pageId]: savedLayout }));
    setPageId(id);
  };

  /** Sharing this page: with people by name, or by view-only link. */
  const linkSpace = currentSpace === 'company' ? null : currentSpace;
  const pageDirty = !!current && layoutChanges(completeLayout(savedLayout, current), draft, fieldLabel).length > 0;
  /** The project decides for its own records, on Company pages too: a link leaves out those the viewer may not share by link. */
  const mayPublish = (record: AnyRecord) => typeof record.project !== 'string' || canShareByLink(projectRoles, viewerId, record.project);
  /** What a view-only link to this page shows: its columns and records as the viewer sees them, without the search or Filters. */
  const sharedRows = (): SharedRows => {
    const columns = draft.columns.map(pageBase.fieldByCode).filter((field): field is EffectiveField => !!field);
    const sorted = withSort({ ...pageBase, columns, allRecords: queried.filter(mayPublish) }, pageSort, sortFields);
    const { columns: heads, rows } = shotClip(sorted, sorted.allRecords, statusDisplay);
    return { columns: heads, rows };
  };
  const linkStopped = (link: ShareLink) =>
    link.kind === 'data'
      ? undefined
      : isPageDeleted(link.pageId)
        ? 'This link has stopped, because its page was deleted.'
        : canShareByLink(projectRoles, link.createdBy, link.projectId)
          ? undefined
          : `This link has stopped, because ${personName(link.createdBy)} may no longer share by link here.`;

  const pageMenu = current && (
    <PageMenu
      pageName={current.name}
      shared={current.shared}
      viewerId={viewerId}
      canSave={canFormat}
      canShare={mayShare}
      permissionName={permissionNameFor(projectRoles, viewerId, basePage.projectId ?? null)}
      changes={layoutChanges(completeLayout(savedLayout, current), draft, fieldLabel)}
      levelLabel={projectName}
      folders={folderChoices(spaceOfPage(current))}
      defaultFolderId={(() => {
        const folder = folderOf(current);
        return folderChoices(spaceOfPage(current)).some((choice) => choice.id === folder) ? folder! : '';
      })()}
      onShare={() => setSharing('people')}
      shareBlocked={!current.shared && current.ownerId !== viewerId ? `Only ${personName(current.ownerId)} can share this page.` : undefined}
      onLinks={() => setSharing('links')}
      linksBlocked={
        canShareByLink(projectRoles, viewerId, linkSpace)
          ? undefined
          : `Your permission (${permissionNameFor(projectRoles, viewerId, linkSpace)}) does not include Share by link.`
      }
      onDelete={() => setNavAsk({ kind: 'delete', target: targetOf(current, current.name) })}
      deleteBlocked={
        folderOf(current) === ADMIN_FOLDER_ID
          ? 'This page is in Admin, which is part of the platform, so it cannot be deleted.'
          : !mayManagePage(current)
            ? current.shared
              ? 'Your permission does not include deleting shared pages. You can delete the pages you own.'
              : `Only ${personName(current.ownerId)} can delete this page. To take it out of your list, right-click it in Shared with Me.`
            : undefined
      }
      takenPageNames={namesInSpace(currentSpace)}
      personalPageNames={namesInSpace('company')}
      pageSpace={currentSpace === 'company' ? 'company' : 'project'}
      onRevert={() => setDrafts((all) => ({ ...all, [pageId]: savedLayout }))}
      onSave={() => undoablePageChange(`undo: save on ${current.name}`, () => setSaved((all) => ({ ...all, [pageId]: draft })))}
      onSaveAs={(name, folderId) =>
        undoablePageChange(`undo: save as ${name}`, () => saveCopy(name, { shared: true, folderId: folderId || undefined }))
      }
      onSaveToMyPages={(name) =>
        undoablePageChange(`undo: save to My Pages ${name}`, () => saveCopy(name, { shared: false, folderId: undefined }))
      }
      onConfigure={() => openFields('view')}
      configureBlocked={canFormat ? undefined : CONFIGURE_BLOCKED}
    />
  );

  const activePageId = detail?.kind === 'issue' ? 'pg-issues' : pageId;
  const openPage = (id: string) => {
    if (isPageDeleted(id)) return;
    if (id !== HOME_PAGE_ID && id !== PERMISSIONS_PAGE_ID && id !== RECYCLE_BIN_PAGE_ID && id !== SETTINGS_PAGE_ID && !dashboardPage(id) && !wikiPage(id) && !tablePage(id)) return;
    const go = () => {
      setPageId(id);
      setQuickFilter(emptyQuickFilter());
      setPageSearch('');
      closeDetail();
    };
    go();
  };
  const homeContent = (
    <PersonDetail
      home
      personId={viewerId}
      breadcrumbs={[{ label: company.name }, { label: 'Home' }]}
      peerIds={[viewerId]}
      peerIndex={0}
      direction={direction}
      statusDisplay={statusDisplay}
    />
  );
  const openRecord = (id: string) => goTo(openable({ kind: 'record', table, id }));
  const recordsBelongToProject = !!tableConfig?.fields.some((field) => field.api_name === 'project');
  const addDisabledReason =
    createLock ??
    (recordsBelongToProject && !basePage.projectId
      ? `Each ${kind.noun} belongs to a project. Add ${kind.noun}s from that project's ${kind.label} page.`
      : recordBlock(projectRoles, viewerId, 'create', table, [newHere]));
  /** Every record of the table, for a unique field's check. */
  const tableRecords = () => [
    ...recordsOf(table)
      .filter((record) => !(removedRecordIds[table] ?? []).includes(record.id))
      .map((record) => ({ ...record, ...recordPatches[table]?.[record.id] })),
    ...(addedRecords[table] ?? []),
  ];
  /** A new record in this page's project with the values asked for; the view then shows it. */
  const createRecord = (values: Record<string, unknown>) => {
    const now = new Date().toISOString();
    const status = manageFields.find((field) => field.api_name === 'status' && field.type === 'status')?.validValues?.[0];
    const record: AnyRecord = {
      id: `${table}-new-${now.replace(/\D/g, '')}`,
      ...(basePage.projectId ? { project: basePage.projectId } : {}),
      ...(status && values.status == null ? { status } : {}),
      ...values,
      // Everyone has one Company permission, and a new person starts with the one that opens the least.
      ...(table === 'Person' ? { company_permission: 'co-default' } : {}),
      created_at: now,
      created_by: viewerId,
      updated_at: now,
      updated_by: viewerId,
    };
    const locked = addLockReason(table, [record]);
    if (locked) {
      setOffPageNotice(locked);
      return;
    }
    setAddedRecords((all) => ({ ...all, [table]: [...(all[table] ?? []), record] }));
    setCreateRecordOpen(false);
    setCreatedRecord({ id: record.id, n: Date.now() });
    const words = tableWords(table);
    offerUndo(undoLabel('create', 1, words.singular, words.plural), () => {
      setAddedRecords((all) => ({ ...all, [table]: (all[table] ?? []).filter((item) => item.id !== record.id) }));
    });
  };
  const newRecordSignal: NewRecordSignal | null = createdRecord && {
    ...createdRecord,
    onOffPage: (position, total) => {
      const count = createdRecord.ids?.length ?? 1;
      const records = count === 1 ? `Your new ${Noun} record was` : `Your ${count} new ${Noun} records were`;
      setOffPageNotice(
        position === null
          ? `${records} created. ${count === 1 ? 'It is' : 'They are'} not shown in this view.`
          : `${records} created and placed in sort order ${position} of ${total}.`,
      );
    },
  };
  /** Pasted copies keep their links, so a copy that links to a locked record cannot be added. */
  const pasteLock = () =>
    createLock ??
    recordBlock(projectRoles, viewerId, 'create', table, basePage.projectId || !copiedRecords ? [newHere] : copiedRecords.records) ??
    (copiedRecords ? addLockReason(table, copiedRecords.records) : undefined);
  const showAdded = (records: AnyRecord[]) => {
    if (!records.length) return;
    const locked = addLockReason(table, records);
    if (locked) {
      setOffPageNotice(locked);
      return;
    }
    setAddedRecords((all) => ({ ...all, [table]: [...(all[table] ?? []), ...records] }));
    setCreatedRecord({ id: records[0]!.id, ids: records.map((record) => record.id), n: Date.now() });
    const ids = new Set(records.map((record) => record.id));
    const words = tableWords(table);
    offerUndo(undoLabel('paste', records.length, words.singular, words.plural), () => {
      setAddedRecords((all) => ({ ...all, [table]: (all[table] ?? []).filter((item) => !ids.has(item.id)) }));
    });
  };
  /** A record's detail page edits records of any table: the page's own go through its patches, others alongside. */
  const editDetailRecord = (code: string, id: string, patch: Partial<AnyRecord>) => {
    writeRecords([{ table: code, id, patch }]);
  };
  const recordSource: RecordSource = {
    // Connection tables, and the tables whose links make them, carry this session's edits too, so the tabs of the
    // records they join list the current links and custom values.
    overrides: {
      ...Object.fromEntries([...new Set(tables.flatMap((item) => (item.connection ? [item.api_name, item.connection.owner] : [])))].map((code) => [code, liveRecordsOf(code)])),
      [table]: patchedPage.allRecords,
    },
    fieldsFor: (code) =>
      code === table ? manageFields.filter((field) => !field.related) : code === 'Task' ? taskFields : connectionDef(code) ? projectFields(code, projectId) : undefined,
    onEditRecord: editDetailRecord,
    canEdit: (code, record) => canEditRecord(projectRoles, viewerId, code, record, projectFields(code, typeof record.project === 'string' ? record.project : null)),
    lockOf: (_code, id) => lockOf(id),
    editBlock: (code, record, field) =>
      conditionBlock(projectRoles, viewerId, basePage.projectId ?? null, code, record, field),
  };
  /** Query fields read linked records with this session's edits, and open them like any link. */
  const querySource: QuerySource = {
    table,
    projectId,
    records: (code) =>
      code === table ? patchedPage.allRecords : recordsOf(code).map((record) => ({ ...record, ...recordPatches[code]?.[record.id] })),
    allOf: liveRecordsOf,
    fieldsOf: (code) => (code === table ? manageFields.filter((field) => !field.related) : code === 'Task' ? taskFields : undefined),
    onOpen: recordNav.openRecord,
  };
  /** Saves a table's fields for every page and tab that shows it: Settings > Database, and a tab's Configure. */
  const saveTableFields = (code: string, fields: DraftField[]) => {
    const own = resolveTableConfig(code, null)?.fields ?? [];
    const custom = customFieldsBy[code] ?? [];
    const isCustom = (field: DraftField) => !!field.createdByUser || field.api_name.startsWith('cf-');
    const kept = new Set(fields.map((field) => field.api_name));
    const patches = fields
      .filter((field) => !isCustom(field) && field.api_name !== 'locked' && !field.related)
      .map((field) => [
        field.api_name,
        {
          label: field.label,
          api_name: field.api_name,
          unique: field.unique,
          required: field.required,
          formula: field.formula,
          display: field.display,
          validValues: field.validValues,
          companyValues: field.companyValues,
          hiddenValues: field.hiddenValues,
          projectValues: field.projectValues,
          options: field.options,
          query: field.query,
          ...(field.linkTo ? { linkTo: field.linkTo, linkToAll: field.linkToAll ?? field.linkTo } : {}),
          ...(field.reverseOf ? { hidden: field.hidden } : {}),
        },
      ]);
    setFieldPatchesBy((all) => ({ ...all, [code]: { ...all[code], ...Object.fromEntries(patches) } }));
    const moved = fields.filter((field) => field.statusReplacements);
    const resets = fields.filter((field) => field.valuesReset);
    const cleared = custom.filter((field) => !kept.has(field.api_name)).map((field) => field.api_name);
    if (moved.length || resets.length || cleared.length) {
      const records = liveRecordsOf(code);
      setRecordPatches((all) => {
        const next = { ...all[code] };
        for (const record of records) {
          const values: Record<string, unknown> = { ...next[record.id] };
          for (const field of moved) {
            const from = String(record[field.api_name] ?? '');
            if (field.statusReplacements![from]) values[field.api_name] = resolveReplacement(from, field.statusReplacements!);
          }
          for (const field of cleared) delete values[field];
          for (const field of resets) {
            if (field.valuesReset === 'all') delete values[field.api_name];
            else if (field.api_name in values) values[field.api_name] = fitLinks(values[field.api_name], field);
          }
          if (Object.keys(values).length) next[record.id] = values as Partial<AnyRecord>;
          else delete next[record.id];
        }
        return { ...all, [code]: next };
      });
    }
    setCustomFieldsBy((all) => ({ ...all, [code]: fields.filter(isCustom).map(({ statusReplacements: _moved, valuesReset: _reset, ...field }) => field) }));
    setRemovedFieldsBy((all) => ({ ...all, [code]: own.filter((field) => !field.system && !kept.has(field.api_name)).map((field) => field.api_name) }));
  };
  const hostRecords = new Map<string, AnyRecord[]>();
  const tabHost: TabHost = {
    viewerId,
    canManage: canManageSchema,
    recordsOf: (code) => {
      if (!hostRecords.has(code)) hostRecords.set(code, liveRecordsOf(code));
      return hostRecords.get(code)!;
    },
    fieldsOf: tabFieldsOf,
    canRead: (code, record) => canReadRecord(projectRoles, viewerId, code, record),
    canEdit: (code, project) => canEditTable(projectRoles, viewerId, project, code, tabFieldsOf(code, project)),
    canConfigure: (project) => canConfigurePages(projectRoles, viewerId, project),
    canAddPage: (project) => canAddSharedPage(projectRoles, viewerId, project),
    permissionName: (project) => permissionNameFor(projectRoles, viewerId, project),
    onEditRecord: (code, id, patch) => writeRecords([{ table: code, id, patch }]),
    lockOf,
    editBlockFor: (code) => (record, field) => {
      const project = typeof record.project === 'string' ? record.project : projectId;
      return conditionBlock(projectRoles, viewerId, project, code, record, field);
    },
    canManageStatuses: (project) => (project ? projectConfigWrites(viewerId, project, 'manageStatusFields', memberships, projectRoles) : canManageSchema),
    projectFormatsOf: (code, project) => projectFormatsBy[code] ?? projectConditionalFormats.find((item) => item.projectId === project && item.table === code)?.formats ?? [],
    tableLabelOf: (code) => tableLabels[code] ?? tableLabel(code),
    saveFields: (code, fields, formats, name) => {
      saveTableFields(code, fields);
      if (formats) setProjectFormatsBy((all) => ({ ...all, [code]: formats }));
      if (name) setTableLabels((all) => ({ ...all, [code]: name }));
    },
    placesFor,
    savePage: (page) => addPage(page, `undo: save as ${page.name}`),
    onRolesChange: undoableRoles,
    rolesBlocked,
    undoableSave,
  };
  /** A field the viewer may edit only under a condition reads only on records that do not meet it. */
  const editBlock: EditBlock = (record, field) => conditionBlock(projectRoles, viewerId, basePage.projectId ?? null, table, record, field);
  const taskEditBlock: EditBlock = (record, field) => conditionBlock(projectRoles, viewerId, basePage.projectId ?? null, 'Task', record, field);
  const fieldRead = (code: string, field: EffectiveField) => canReadField(projectRoles, viewerId, projectId, code, field);
  const linkRead: LinkRead = (linkedTableCode, id, through) => {
    if (!canReadLinkedRecord(projectRoles, viewerId, projectId, linkedTableCode, id, recordSource.overrides)) return false;
    const owner = through?.reverseOf?.split('.')[1];
    const record = owner ? recordById(linkedTableCode, id, recordSource.overrides) : undefined;
    return !owner || !record || !isRestricted(shownRecord(linkedTableCode, record), owner);
  };
  const detailLabel = (item: SpecimenDetail | null | undefined): string => {
    if (!item) return startPageName();
    if (item.kind === 'record') {
      const record = recordById(item.table, item.id, recordSource.overrides) ?? recordById(item.table, item.id);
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
  const pathCrumbs = (): Breadcrumb[] => [
    ...pageTrailCrumbs(true),
    ...trail.flatMap((item, index) =>
      item ? [{ label: crumbLabel(item), onClick: () => backTo(index), title: `Go back to ${detailLabel(item)}` }] : [],
    ),
    ...(detail ? [{ label: crumbLabel(detail) }] : []),
  ];
  const detailRecords = (code: string) => [
    ...recordsOf(code)
      .filter((record) => !(removedRecordIds[code] ?? []).includes(record.id))
      .map((record) => ({ ...record, ...recordPatches[code]?.[record.id] })),
    ...(addedRecords[code] ?? []),
  ];
  const sourceForDetail = (openTable: string, openId: string): RecordSource => {
    if (openTable === table && patchedPage.allRecords.some((record) => record.id === openId)) return recordSource;
    return {
      ...recordSource,
      overrides: {
        ...recordSource.overrides,
        [openTable]: detailRecords(openTable),
      },
    };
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
          source={sourceForDetail(open.table, open.id)}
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
          key={`${open.owner}-${open.field.api_name}`}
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
      return <IssueDetail key={open.id} issueId={open.id} direction={direction} breadcrumbs={pathCrumbs()} />;
    }
    return (
      <NoteDetail
        key={open.id}
        noteId={open.id}
        direction={direction}
        statusDisplay={statusDisplay}
        onBackToShot={(id) => setDetail({ kind: 'record', table: 'Shot', id, tab: 'notes' })}
        onBackToShots={closeDetail}
        breadcrumbs={pathCrumbs()}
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
            fields={kanbanFields(model.fields.filter((field) => !leftOut(field)))}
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
    // While the notice about a new record is open, the count still reads as before; it changes, with a flash, on OK.
    const held = offPageNotice && createdRecord ? (createdRecord.ids?.length ?? 1) : 0;
    const shown = model.allRecords.length - (model.allRecords.some((record) => record.id === createdRecord?.id) ? held : 0);
    const counted = narrowed ? `${shown} of ${countLabel(kind, queried.length - held)}` : countLabel(kind, shown);
    const grouped = currentGrouping.length ? `${counted}, grouped by ${groupingLabel(currentGrouping, fieldLabel)}` : `${counted}${narrowed ? '' : ', not grouped'}`;
    const excluded = excludesNote(restrictedCount, kind.label, singularLabel(kind.label));
    const ganttGrouping = taskLevels.length ? `, grouped by ${groupingLabel(taskLevels, fieldLabel)}` : ', not grouped';
    return (
      <>
        <PageHeader
          title={current?.name ?? kind.label}
          projectName={projectName}
          folder={current ? folderLabel(current) : 'Production'}
          pageMenu={pageMenu}
          summary={excluded ? `${grouped}. ${excluded}` : grouped}
          summaryFlash={countFlash}
          searchLabel={`Search ${labelInText(kind.label)}`}
          search={pageSearch}
          onSearch={setPageSearch}
          addLabel={Noun}
          onAdd={table === 'Project' ? () => setCreateProjectOpen(true) : () => setCreateRecordOpen(true)}
          addDisabledReason={addDisabledReason}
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
            key={pageId}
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
            onColumnContextMenu={(event, field) => setMenu({ x: event.clientX, y: event.clientY, field: field.api_name, label: field.label })}
            onAddFields={canFormat ? () => openFields('view') : undefined}
          />
        )}
        {draft.view === 'card' && (
          <CardsView
            key={pageId}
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
            onAddFields={canFormat ? () => openFields('view') : undefined}
            {...recordEditProps}
            onCommand={onRecordCommand}
            deleteDisabledReason={deleteLock}
          />
        )}
        {draft.view === 'thumb' && (
          <ThumbsView
            key={pageId}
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
            onAddFields={canFormat ? () => openFields('view') : undefined}
            {...recordEditProps}
            onCommand={onRecordCommand}
            deleteDisabledReason={deleteLock}
          />
        )}
        {draft.view === 'kanban' && (
          <KanbanView
            key={pageId}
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
            onAddFields={canFormat ? () => openFields('view') : undefined}
            {...recordEditProps}
            onCommand={onRecordCommand}
            deleteDisabledReason={deleteLock}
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
              statusDisplay={statusFor('gantt')}
              display={draft.viewDisplay?.gantt}
              zoom={draft.zoom}
              taskList={ganttTasks}
              fields={taskFields.filter((field) => !leavesOut('Task', basePage.projectId ?? null, field))}
              onEditTask={canEditTable(projectRoles, viewerId, basePage.projectId ?? null, 'Task', taskFields) ? patchTask : undefined}
              editBlock={taskEditBlock}
              lockOf={lockOf}
              levels={taskLevels}
              {...ganttProps}
              onColumnContextMenu={(event, column) => setMenu({ x: event.clientX, y: event.clientY, field: column.api_name, label: column.label })}
              onAddFields={canFormat ? () => openFields('view') : undefined}
            />
          </>
        )}
      </>
    );
  };

  const findSearchHits = (query: string): SearchHit[] => {
    const needle = query.trim().toLowerCase();
    if (!needle) return [];
    const hits: SearchHit[] = [];
    for (const def of tables) {
      if (!tableInGlobalSearch(def.api_name)) continue;
      const removed = new Set(removedRecordIds[def.api_name] ?? []);
      const rows = [...recordsOf(def.api_name), ...(addedRecords[def.api_name] ?? [])]
        .filter((record) => !removed.has(record.id))
        .map((record) => ({ ...record, ...recordPatches[def.api_name]?.[record.id] }));
      for (const record of rows) {
        if (def.api_name === 'Project' && (record.archived_at || record.is_template)) continue;
        if (isTemplateProject(record.project)) continue;
        const name = recordName(def.api_name, record);
        if (!name.toLowerCase().includes(needle)) continue;
        const project = typeof record.project === 'string' ? record.project : null;
        if (!canReadRecord(projectRoles, viewerId, def.api_name, record)) continue;
        const kind = tableKind(def.api_name, project);
        hits.push({
          table: def.api_name,
          id: record.id,
          name,
          tableLabel: def.label,
          icon: tableIcon(def.api_name),
          label: kind ? `${kind.noun.charAt(0).toUpperCase()}${kind.noun.slice(1)} ${name}`.trim() : name,
        });
      }
    }
    hits.sort((a, b) => {
      const aPrefix = a.name.toLowerCase().startsWith(needle) ? 0 : 1;
      const bPrefix = b.name.toLowerCase().startsWith(needle) ? 0 : 1;
      return aPrefix - bPrefix || a.name.localeCompare(b.name, undefined, { numeric: true }) || a.tableLabel.localeCompare(b.tableLabel);
    });
    return hits.slice(0, 10);
  };

  const settingsRecords = [...recordsOf(settingsTable), ...(addedRecords[settingsTable] ?? [])]
    .filter((record) => !(removedRecordIds[settingsTable] ?? []).includes(record.id))
    .map((record) => ({ ...record, ...recordPatches[settingsTable]?.[record.id] }));
  const settingsFields = [
    ...(resolveTableConfig(settingsTable, null)?.fields ?? [])
      .filter((field) => !(removedFieldsBy[settingsTable] ?? []).includes(field.api_name) && !field.reverseOf)
      .map((field) => withProjectValues({ ...field, ...fieldPatchesBy[settingsTable]?.[field.api_name] }, null)),
    ...(customFieldsBy[settingsTable] ?? []),
    ...reverseFieldsFor(settingsTable, null, extraByTable).map((field) => ({ ...field, system: true, ...fieldPatchesBy[settingsTable]?.[field.api_name] })),
    ...(canManageSchema ? [lockedField] : []),
  ];

  const screen = (
    <div
      className={`sgp-dir-${direction.id} sgp-theme-${shownMode} w-full min-w-0 overflow-hidden rounded-lg border border-line bg-canvas font-sans text-md text-fg`}
      style={themePaint}
    >
      <HoverTips />
      <TopBar
        viewerId={viewerId}
        find={findSearchHits}
        onOpen={recordNav.openRecord}
        mode={shownMode}
        onToggleMode={() => setThemeMode(shownMode === 'dark' ? 'light' : 'dark', theme)}
        undo={
          undo
            ? {
                label: undo.label,
                onUndo: () => {
                  undo.run();
                  setUndo(null);
                },
                onDismiss: () => setUndo(null),
              }
            : undefined
        }
      />
      <div className="flex" style={{ height }}>
        <NavTreeSpecimen
          activePageId={activePageId}
          onOpenPage={openPage}
          onUnarchiveProject={(projectId) => {
            const before = { ...getArchivedProjects() };
            restoreArchivedProject(projectId);
            offerUndo('undo: unarchive project', () => restoreArchivedProjects(before));
          }}
          onNavMenu={(target, x, y) => setNavMenu({ target, x, y })}
          viewerId={viewerId}
          extraPages={[...generatedPages, ...extraPages]}
          pageNames={pageNames}
          open={navOpen}
          onToggle={() => setNavOpen(!navOpen)}
          width={navWidth}
          onWidthChange={setNavWidth}
        />
        <main
          className="relative z-0 flex min-w-0 flex-1"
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
              {detail
                ? detailContent(detail)
                : pageId === HOME_PAGE_ID
                  ? homeContent
                  : pageId === PERMISSIONS_PAGE_ID
                    ? !canManagePermissions ? (
                      <p className="p-8 text-center text-sm text-fg-subtle">Your Company permission does not include managing permissions.</p>
                    ) : <RoleEditor fill pageCrumbs={pageTrailCrumbs()} onAction={(label, undo) => offerUndo(label, undo)} />
                    : pageId === RECYCLE_BIN_PAGE_ID
                      ? (
                        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
                          <div className="shrink-0 border-b border-line bg-surface px-4 py-2.5">
                            <Breadcrumbs crumbs={pageTrailCrumbs()} />
                          </div>
                          <RecycleBinPage viewerId={viewerId} onAction={(label, undo) => offerUndo(label, undo)} />
                        </div>
                      )
                    : pageId === SETTINGS_PAGE_ID
                      ? (
                        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
                          <div className="shrink-0 border-b border-line bg-surface px-4 py-2.5">
                            <Breadcrumbs crumbs={pageTrailCrumbs()} />
                          </div>
                          <SettingsPage
                            tableLabels={tableLabels}
                            canChange={canManageSchema}
                            currentMode={shownMode}
                            onThemeSaved={(name, undo) => offerUndo(`undo: save on ${name}`, undo)}
                            onAction={(label, undo) => offerUndo(label, undo)}
                            database={
                              <SettingsDatabase
                                table={settingsTable}
                                tableLabels={tableLabels}
                                canManage={canManageSchema}
                                fields={settingsFields}
                                records={settingsRecords}
                                recordsOf={(code) =>
                                  [...recordsOf(code), ...(addedRecords[code] ?? [])]
                                    .filter((record) => !(removedRecordIds[code] ?? []).includes(record.id))
                                    .map((record) => ({ ...record, ...recordPatches[code]?.[record.id] }))
                                }
                                onSelect={setSettingsTable}
                                onRolesChange={undoableRoles}
          rolesBlocked={rolesBlocked}
                                onTableLabel={(code, label) => undoableSave(tableLabel(code), () => setTableLabels((all) => ({ ...all, [code]: label })), 'renamed the table')}
                                onSave={(code, fields, describe) => undoableSave(tableLabel(code), () => saveTableFields(code, fields), describe)}
                              />
                            }
                          />
                        </div>
                      )
                    : page === 'table'
                      ? pageContent()
                      : page === 'wiki'
                        ? <WikiPage page={wikiPage(pageId)!} />
                        : <DashboardPage page={dashboardPage(pageId)} canRead={(code, record) => canReadRecord(projectRoles, viewerId, code, record)} />}
            </div>
          </RecordNavContext.Provider>
          {page === 'table' && pageId !== HOME_PAGE_ID && !detail && (
            <QuickFilterPanel
              open={quickFilterOpen}
              onClose={() => setQuickFilterOpen(false)}
              shots={queried}
              columns={quickFilterColumns}
              fields={sortFields}
              state={quickFilter}
              onChange={setQuickFilter}
              pillStyle={direction.pillStyle}
              matchedCount={found.length}
            />
          )}
        </main>
      </div>
      {showComponents && <ComponentStrip direction={direction} />}
      {menu && (
        <div className={`sgp-dir-${direction.id} sgp-theme-${shownMode} font-sans text-md`} style={themePaint}>
          <ColumnMenu
            x={menu.x}
            y={menu.y}
            columnLabel={menu.label}
            statusDisplay={fieldIsChoice(menu.field) ? choiceDisplay(statusFor(draft.view), menu.field) : undefined}
            onStatusDisplay={
              fieldIsChoice(menu.field)
                ? (value) => {
                    const stored = value === choiceDisplay(statusDisplay, menu.field) ? undefined : value;
                    setViewDisplay(draft.view, (own) => ({ ...own, statusDisplay: withFieldEntry(own.statusDisplay, menu.field, stored) }));
                  }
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
            onUngroup={
              draft.view === 'gantt'
                ? draft.taskGrouping.length
                  ? () => update(() => ({ taskGrouping: [] }))
                  : undefined
                : shotView && groupingFor(shotView).length
                  ? () => setViewDisplay(shotView, (own) => ({ ...own, grouping: [] }))
                  : undefined
            }
            ungroupBlocked="This view is not grouped."
            onSummary={shotView && canFormat ? () => openFields('view', menu.field, 'summary') : undefined}
            {...(() => {
              if (draft.view !== 'gantt' && menu.field === kind.nameField) {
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
            onManageFields={canFormat ? () => openFields('view', splitParent(menu.field), 'data') : undefined}
            onManageDisplay={canFormat ? () => openFields('view', splitParent(menu.field), 'fields') : undefined}
            manageDisplayTitle={`Open Configure > Display on the ${VIEW_LABEL[draft.view]} tab, with ${menu.label} selected`}
            manageFieldsTitle={
              splitParent(menu.field) === menu.field
                ? `Open Configure > Database with ${menu.label} selected`
                : `Open Configure > Database with ${menu.label.slice(0, menu.label.lastIndexOf(': '))} selected. This column is one value of that query field.`
            }
            hideTitle={
              splitParent(menu.field) === menu.field
                ? undefined
                : `Hide ${menu.label.slice(0, menu.label.lastIndexOf(': '))} in this view. That removes every column it splits into. Show it again from the eye at the end of the headers, or Configure > Display.`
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
            recordMenu.kind === 'records' && !deleteLock(recordMenu.shots)
              ? () => {
                  onRecordCommand('delete', recordMenu.shots);
                  setRecordMenu(null);
                }
              : undefined
          }
          deleteDisabledReason={recordMenu.kind === 'records' ? deleteLock(recordMenu.shots) : undefined}
          pasteDisabledReason={recordMenu.kind === 'paste' ? pasteLock() : undefined}
          onPeople={
            recordMenu.kind === 'records' && table === 'Project'
              ? () => {
                  setPeopleOn(recordMenu.shots[0]!.id);
                  setRecordMenu(null);
                }
              : undefined
          }
          peopleDisabledReason={
            recordMenu.kind !== 'records' || table !== 'Project'
              ? undefined
              : recordMenu.shots.length > 1
                ? 'Select one project to see its people.'
                : peopleBlocked(recordMenu.shots[0]!.id)
          }
          onArchive={
            recordMenu.kind === 'records' &&
            table === 'Project' &&
            recordMenu.shots.some((project) => !project.archived_at)
              ? () => {
                  const before = { ...getArchivedProjects() };
                  for (const project of recordMenu.shots) {
                    if (!project.archived_at) archiveProject(project.id);
                  }
                  offerUndo('undo: archive project', () => restoreArchivedProjects(before));
                  setRecordMenu(null);
                }
              : undefined
          }
          onRestoreArchive={
            recordMenu.kind === 'records' && table === 'Project' && recordMenu.shots.every((project) => !!project.archived_at)
              ? () => {
                  const before = { ...getArchivedProjects() };
                  for (const project of recordMenu.shots) restoreArchivedProject(project.id);
                  offerUndo('undo: unarchive project', () => restoreArchivedProjects(before));
                  setRecordMenu(null);
                }
              : undefined
          }
          archiveDisabledReason={
            recordMenu.kind === 'records' && table === 'Project' && recordMenu.shots.some((project) => !!project.is_template)
              ? 'Template projects stay in Templates. Archive is for live projects.'
              : recordMenu.kind === 'records' && table === 'Project'
                ? archiveLockReason(recordMenu.shots.map((record) => record.id), 'archive')
                : undefined
          }
          restoreArchiveDisabledReason={
            recordMenu.kind === 'records' && table === 'Project' ? archiveLockReason(recordMenu.shots.map((record) => record.id), 'unarchive') : undefined
          }
          onPaste={
            recordMenu.kind === 'paste' && !pasteLock()
              ? () => {
                  setRecordConfirm({ kind: 'paste' });
                  setRecordMenu(null);
                }
              : undefined
          }
        />
      )}
      {unlinkRequest && (
        <UnlinkConnectionsDialog
          names={unlinkRequest.names}
          tables={unlinkRequest.tables}
          onClose={closeUnlinkRequest}
          onConfirm={() => {
            closeUnlinkRequest();
            unlinkRequest.run();
          }}
        />
      )}
      {recordConfirm?.kind === 'delete' && table === 'Project' && (
        <DeleteProjectsDialog
          names={recordConfirm.shots.map((record) => recordName('Project', record))}
          onClose={() => setRecordConfirm(null)}
          onConfirm={() => {
            recycleProjects(recordConfirm.shots, addedRecords, removedRecordIds, viewerId);
            const ids = recordConfirm.shots.map((record) => record.id);
            const words = tableWords('Project');
            offerUndo(undoLabel('delete', ids.length, words.singular, words.plural), () => {
              for (const id of ids) restoreRecycled('Project', id);
            });
            setRecordConfirm(null);
          }}
        />
      )}
      {recordConfirm?.kind === 'delete' && table !== 'Project' && (
        <DeleteRecordsDialog
          count={recordConfirm.shots.length}
          noun={kind.noun}
          onClose={() => setRecordConfirm(null)}
          onConfirm={() => {
            if (table === 'Event') {
              setRecordConfirm(null);
              return;
            }
            recycleRecords(
              recordConfirm.shots.map((record) => ({
                table,
                tableLabel: tableLabel(table),
                id: record.id,
                name: recordName(table, record),
                record,
                deletedAt: new Date().toISOString(),
                deletedBy: viewerId,
              })),
            );
            const ids = recordConfirm.shots.map((record) => record.id);
            const words = tableWords(table);
            offerUndo(undoLabel('delete', ids.length, words.singular, words.plural), () => {
              for (const id of ids) restoreRecycled(table, id);
            });
            setRecordConfirm(null);
          }}
        />
      )}
      {recordConfirm?.kind === 'paste' && copiedRecords && (
        <PasteRecordsDialog
          preview={planPaste(copiedRecords.records, liveRecordsOf(table), model, viewerId, manageFields).preview}
          noun={kind.noun}
          uniqueLabels={manageFields.filter((f) => f.unique).map((f) => f.label)}
          onClose={() => setRecordConfirm(null)}
          onConfirm={() => {
            if (table === 'Event') {
              setRecordConfirm(null);
              return;
            }
            const pasted = planPaste(copiedRecords.records, liveRecordsOf(table), model, viewerId, manageFields).shots;
            const issues = legacyPasteIssues(pasted, manageFields, liveRecordsOf(table), basePage.projectId ?? null);
            setRecordConfirm(null);
            if (issues.length) setLegacyPaste({ shots: pasted, issues, index: 0 });
            else showAdded(pasted);
          }}
        />
      )}
      {legacyPaste && (
        <LegacyPasteDialog
          issue={legacyPaste.issues[legacyPaste.index]!}
          projectId={basePage.projectId ?? null}
          onClose={() => setLegacyPaste(null)}
          onPick={(value) => {
            const issue = legacyPaste.issues[legacyPaste.index]!;
            const shots = applyLegacyReplacement(legacyPaste.shots, issue, value);
            const issues = legacyPasteIssues(shots, manageFields, liveRecordsOf(table), basePage.projectId ?? null);
            if (issues.length) setLegacyPaste({ shots, issues, index: 0 });
            else {
              showAdded(shots);
              setLegacyPaste(null);
            }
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
          hasData={(code) => fieldHasValue(liveRecordsOf(table), code)}
          taskHasData={(code) => fieldHasValue(liveRecordsOf('Task'), code)}
          linkCount={(code, linked) => linksTo(liveRecordsOf(table), code, linked)}
          taskLinkCount={(code, linked) => linksTo(liveRecordsOf('Task'), code, linked)}
          usage={(code, value) => valueCount(liveRecordsOf(table), code, value)}
          onIndexQuery={canConfigurePages(projectRoles, viewerId, basePage.projectId ?? null) ? requestIndex : undefined}
          onRunQuery={(query) => {
            const found = matchedBy(query.filterGroups, query.groupMatch);
            const shown = readableOf(found).length;
            return { shown, excludes: excludesNote(found.length - shown, kind.label, singularLabel(kind.label)) };
          }}
          taskUsage={(code, value) => valueCount(liveRecordsOf('Task'), code, value)}
          fieldPlaces={(code) => {
            const places: string[] = [];
            const tablePages = [...pages.filter((item): item is typeof dataPage => item.type === 'table'), ...extraPages];
            for (const item of tablePages) {
              const layout = saved[item.id];
              const columns = layout?.columns ?? item.query.columns ?? [];
              if (columns.includes(code) || (item.id === pageId && (draft.columns ?? []).includes(code))) places.push(item.id === pageId ? 'this page' : item.name);
              const queryText = JSON.stringify(layout ?? item.query);
              if (queryText.includes(`"${code}"`) && !columns.includes(code)) places.push(`${item.name} filters`);
            }
            for (const owner of tables) {
              for (const field of [...(resolveTableConfig(owner.api_name, projectId)?.fields ?? []), ...(customFieldsBy[owner.api_name] ?? [])]) {
                if (field.query && JSON.stringify(field.query).includes(`"${code}"`)) places.push(`${field.label} on ${owner.label}`);
              }
            }
            return [...new Set(places)];
          }}
          noun={kind.noun}
          view={draft.view}
          sections={kind.views}
          viewFields={{
            ...layoutFields(draft, kind.views),
            projectFormats,
            queryTableLabel: (() => {
              const code = draft.queryTable ?? current.query.table;
              return tableLabels[code] ?? tables.find((item) => item.api_name === code)?.label ?? code;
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
          ganttSortFields={taskFields.map((field) => ({ api_name: field.api_name, label: field.label }))}
          canEditProject={canManageSchema}
          canManageStatuses={projectConfigWrites(viewerId, projectId, 'manageStatusFields', memberships, projectRoles)}
          projectLabel={`every ${kind.label} page in ${projectName}`}
          records={model.allRecords}
          taskFields={taskFields}
          takenPageNames={namesInSpace(currentSpace, pageId)}
          pageSpace={currentSpace === 'company' ? 'company' : 'project'}
          takenTableNames={tables.filter((item) => item.api_name !== (draft.queryTable ?? current?.query.table)).map((item) => tableLabels[item.api_name] ?? item.label)}
          onSaveTaskFields={(fields, describe) => undoableSave(tableLabel('Task'), () => saveTableFields('Task', fields), describe)}
          onRolesChange={undoableRoles}
          rolesBlocked={rolesBlocked}
          projectId={projectId}
          pageProjectId={statusProjectId}
          viewPreview={{
            direction,
            model: pageBase,
            kanbanField: draft.kanbanField,
            kanbanOrder: draft.kanbanOrder,
            taskList: ganttTasks,
            zoom: draft.zoom,
          }}
          unsaved={layoutChanges(completeLayout(savedLayout, current), draft, fieldLabel)}
          onSave={(shown, fields, views, describe, from) => undoableSave(`${current.name} page`, () => {
            const dropped = [
              ...model.fields.filter((field) => !field.system && !fields.some((item) => item.api_name === field.api_name)).map((field) => field.api_name),
              ...customFields.filter((field) => !fields.some((item) => item.api_name === field.api_name)).map((field) => field.api_name),
            ];
            // Database changes go to the saved page and to what it shows now. Display changes only to what it shows now,
            // so the page turns dirty and they wait for Page > Save.
            const next = afterConfigure({
              saved: completeLayout(savedLayout, current),
              draft,
              shown,
              fields: views && layoutPart(views),
              dropped,
              from,
              views: kind.views,
              statusField: kind.statusField ?? 'status',
            });
            setDrafts((all) => ({ ...all, [pageId]: next.draft }));
            if (from === 'database' || dropped.length) setSaved((all) => ({ ...all, [pageId]: next.saved }));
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
                    .filter((field) => !field.createdByUser && !field.api_name.startsWith('cf-') && field.api_name !== 'locked' && !field.related)
                    .map((field) => [
                      field.api_name,
                      {
                        label: field.label,
                        api_name: field.api_name,
                        unique: field.unique,
                        required: field.required,
                        formula: field.formula,
                        display: field.display,
                        validValues: field.validValues,
                        companyValues: field.companyValues,
                        hiddenValues: field.hiddenValues,
                        projectValues: field.projectValues,
                        options: field.options,
                        query: field.query,
                        ...(field.linkTo ? { linkTo: field.linkTo, linkToAll: field.linkToAll ?? field.linkTo } : {}),
                        ...(field.reverseOf ? { hidden: field.hidden, label: field.label } : {}),
                      },
                    ]),
                ),
              },
            }));
            if (views) setProjectFormats(views.projectFormats);
            fields.forEach(moveHiddenStatuses);
            const resets = fields.filter((field) => field.valuesReset);
            const cleared = dropped.filter((code) => code.startsWith('cf-') || customFields.some((field) => field.api_name === code && field.createdByUser));
            if (resets.length || cleared.length) {
              setRecordPatches((all) => ({
                ...all,
                [table]: Object.fromEntries(
                  Object.entries(all[table] ?? {}).map(([id, recordPatch]) => {
                    const next: Record<string, unknown> = { ...recordPatch };
                    for (const code of cleared) delete next[code];
                    for (const field of resets) {
                      if (field.valuesReset === 'all') delete next[field.api_name];
                      else next[field.api_name] = fitLinks(next[field.api_name], field);
                    }
                    return [id, next as Partial<AnyRecord>];
                  }),
                ),
              }));
            }
            setCustomFieldsBy((all) => ({
              ...all,
              [scoped(table)]: fields.filter((field) => field.createdByUser || field.api_name.startsWith('cf-')).map(({ statusReplacements: _moved, valuesReset: _reset, ...field }) => field),
            }));
            setRemovedFieldsBy((all) => ({ ...all, [table]: dropped.filter((code) => model.fields.some((field) => field.api_name === code)) }));
          }, describe)}
          onClose={() => {
            setFieldsOpen(false);
            setFieldsStart(undefined);
          }}
        />
      )}
      {navMenu && (
        <NavContextMenu
          {...navMenu}
          canAddPage={canAddSharedPage(projectRoles, viewerId, navMenu.target.scope.level === 'project' ? navMenu.target.scope.projectId : null)}
          canManage={
            navMenu.target.page
              ? mayManagePage(navMenu.target.page)
              : canManageSharedPages(projectRoles, viewerId, navMenu.target.scope.level === 'project' ? navMenu.target.scope.projectId : null)
          }
          onPeople={() => setPeopleOn(navMenu.target.projectId ?? null)}
          peopleBlocked={navMenu.target.projectId ? peopleBlocked(navMenu.target.projectId) : undefined}
          onUnshare={() => {
            const { page: shared, label } = navMenu.target;
            if (shared) undoablePageChange(`undo: removed ${label} from Shared with Me`, () => setSharedWith(shared.id, sharedWith(shared.id).filter((id) => id !== viewerId)));
          }}
          onClose={() => setNavMenu(null)}
          onCreatePage={() => setNavAsk({ kind: 'createPage', target: navMenu.target })}
          onCreateFolder={() => setNavAsk({ kind: 'createFolder', target: navMenu.target })}
          onDelete={() => setNavAsk({ kind: 'delete', target: navMenu.target })}
          onMove={(folderId) => {
            const { page: moved, folder, label, spaceLabel } = navMenu.target;
            undoablePageChange(`undo: moved ${label} to ${folderPath(folderId).join(' / ') || spaceLabel}`, () => {
              if (folder) moveFolder(folder.id, folderId);
              else if (moved) movePage(moved.id, folderId);
            });
          }}
        />
      )}
      {peopleOn && (
        <ProjectPeopleDialog
          projectId={peopleOn}
          projectName={String(recordById('Project', peopleOn)?.name ?? peopleOn)}
          projectRoles={projectRoles}
          viewerId={viewerId}
          onAction={offerUndo}
          onClose={() => setPeopleOn(null)}
        />
      )}
      {sharing === 'people' && current && (
        <SharePageDialog
          pageName={current.name}
          ownerId={current.ownerId}
          projectId={linkSpace}
          projectName={projectName}
          sharedWith={sharedWith(current.id)}
          onChange={(ids, describe) => undoablePageChange(`undo: ${describe}`, () => setSharedWith(current.id, ids))}
          onClose={() => setSharing(null)}
        />
      )}
      {sharing === 'links' && current && !openLink && (
        <PageLinksDialog
          page={{ id: current.id, name: current.name, table, projectId: linkSpace }}
          spaceName={linkSpace ? projectName : 'Company pages'}
          rows={sharedRows}
          leftOut={queried.filter((record) => !mayPublish(record)).length}
          blocked={!current.shared && current.ownerId !== viewerId ? `Only ${personName(current.ownerId)} can make a link to this page.` : pageDirty ? 'This page has unsaved changes. Save or revert them first, so the link shows the saved page.' : undefined}
          stoppedReason={linkStopped}
          onOpen={(link) => {
            if (link.kind === 'live' && link.pageId !== pageId) openPage(link.pageId);
            setOpenLink(link);
          }}
          onClose={() => setSharing(null)}
        />
      )}
      {openLink && (
        <SharedPageView
          link={openLink}
          companyName={company.name}
          spaceName={openLink.projectId ? String(recordById('Project', openLink.projectId)?.name ?? '') : company.name}
          rows={openLink.snapshot ?? sharedRows()}
          onClose={() => setOpenLink(null)}
        />
      )}
      {navAsk?.kind === 'createPage' && (
        <CreatePlaceDialog
          noun="page"
          about={
            navAsk.target.personal
              ? 'A personal page in My Pages. Only you can see it.'
              : `A shared page in ${navAsk.target.spaceLabel}. Change its query, fields, and views in Configure.`
          }
          taken={namesInSpace(navAsk.target.scope.level === 'project' ? navAsk.target.scope.projectId : 'company')}
          takenNote={navAsk.target.scope.level === 'project' ? 'Page name already taken in this project.' : 'Page name already taken in Company pages.'}
          tables={queryableTableCodes()
            .map((code) => ({ value: code, label: tableLabels[code] ?? tableLabel(code) }))
            .sort((a, b) => a.label.localeCompare(b.label))}
          places={navAsk.target.personal ? undefined : folderChoices(navAsk.target.scope).map((choice) => ({ value: choice.id, label: choice.label }))}
          initialPlace={navAsk.target.folderId ?? ''}
          onClose={() => setNavAsk(null)}
          onCreate={({ name, table: code, place }) => {
            createPageAt(navAsk.target, name, code, place);
            setNavAsk(null);
          }}
        />
      )}
      {navAsk?.kind === 'createFolder' && (
        <CreatePlaceDialog
          noun="folder"
          about={`A folder in ${navAsk.target.spaceLabel} for its pages and other folders.`}
          taken={(place) =>
            liveFolders()
              .filter((folder) => (folder.parentId ?? '') === place && JSON.stringify(folder.scope) === JSON.stringify(navAsk.target.scope))
              .map((folder) => folder.name)
          }
          takenNote="Folder name already taken here."
          places={folderChoices(navAsk.target.scope).map((choice) => ({ value: choice.id, label: choice.label }))}
          initialPlace={navAsk.target.folderId ?? ''}
          onClose={() => setNavAsk(null)}
          onCreate={({ name, place }) => {
            undoablePageChange(`undo: created the ${name} folder`, () => addFolder(name, navAsk.target.scope, place || null));
            setNavAsk(null);
          }}
        />
      )}
      {navAsk?.kind === 'delete' && (
        <DeletePlaceDialog
          noun={navAsk.target.folder ? 'folder' : 'page'}
          name={navAsk.target.label}
          detail={
            navAsk.target.folder
              ? `The pages and folders inside it move to ${folderPath(navAsk.target.folder.parentId).slice(-1)[0] ?? `the top level of ${navAsk.target.spaceLabel}`}. You can undo this right after.`
              : navAsk.target.personal
                ? 'This page leaves My Pages, with its query, fields, and views. You can undo this right after.'
                : `This page leaves ${navAsk.target.spaceLabel} for everyone, with its query, fields, and views. You can undo this right after.`
          }
          onClose={() => setNavAsk(null)}
          onConfirm={() => {
            deletePlace(navAsk.target);
            setNavAsk(null);
          }}
        />
      )}
      {createRecordOpen && (
        <div className={`sgp-dir-${direction.id} sgp-theme-${shownMode} font-sans text-md`} style={themePaint}>
          <CreateRecordDialog
            noun={kind.noun}
            table={table}
            fields={manageFields.filter((field) => !field.related)}
            records={tableRecords()}
            projectId={basePage.projectId ?? null}
            onClose={() => setCreateRecordOpen(false)}
            onCreate={createRecord}
          />
        </div>
      )}
      {offPageNotice && (
        <div className={`sgp-dir-${direction.id} sgp-theme-${shownMode} font-sans text-md`} style={themePaint}>
          <NewRecordNotice
            message={offPageNotice}
            onOk={() => {
              setOffPageNotice(null);
              setCountFlash((n) => n + 1);
            }}
          />
        </div>
      )}
      {createProjectOpen && (
        <div className={`sgp-dir-${direction.id} sgp-theme-${shownMode} font-sans text-md`} style={themePaint}>
          <CreateProjectDialog
            creatorId={viewerId}
            projectRoles={projectRoles}
            companyRoles={companyRoles}
            memberships={memberships}
            companyAssignments={companyAssignments}
            onClose={() => setCreateProjectOpen(false)}
            onCreated={() => {
              setCreateProjectOpen(false);
            }}
            onAction={(label, undo) => offerUndo(label, undo)}
          />
        </div>
      )}
      {formatColumn && current && page === 'table' && (
        <div className={`sgp-dir-${direction.id} sgp-theme-${shownMode} font-sans text-md`} style={themePaint}>
          <ConditionalFormatDialog
            pageName={current.name}
            noun={kind.label.toLowerCase()}
            tableLabel={kind.label}
            projectName={projectName}
            projectRules={projectFormats}
            canEditProject={canManageSchema}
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
    <TabHostContext.Provider value={tabHost}>
    <ProjectFieldsContext.Provider value={projectFields}>
      <QuerySourceContext.Provider value={querySource}>
        <EditBlockContext.Provider value={editBlock}>
          <LinkReadContext.Provider value={linkRead}>
            <FieldReadContext.Provider value={fieldRead}>
            <NewRecordContext.Provider value={newRecordSignal}>{screen}</NewRecordContext.Provider>
            </FieldReadContext.Provider>
          </LinkReadContext.Provider>
        </EditBlockContext.Provider>
      </QuerySourceContext.Provider>
    </ProjectFieldsContext.Provider>
    </TabHostContext.Provider>
  );

  function fieldIsChoice(code: string) {
    // The gantt's columns are Task fields; every other view's are the page's, with the custom ones.
    return isChoiceField((draft.view === 'gantt' ? taskFields : manageFields).find((field) => field.api_name === code));
  }
}

/** Settings > Database: the Configure Database panes, with every table and no query. */
function SettingsDatabase({
  table,
  tableLabels,
  canManage,
  fields,
  records,
  recordsOf: tableRecords,
  onSelect,
  onTableLabel,
  onSave,
  onRolesChange,
  rolesBlocked,
}: {
  table: string;
  tableLabels: Record<string, string>;
  canManage: boolean;
  fields: EffectiveField[];
  records: AnyRecord[];
  recordsOf: (code: string) => AnyRecord[];
  onSelect: (table: string) => void;
  onTableLabel: (table: string, label: string) => void;
  onSave: (table: string, fields: DraftField[], describe?: string) => void;
  onRolesChange?: (roles: RoleDraft[], describe?: string) => void;
  rolesBlocked?: string;
}) {
  const label = tableLabels[table] ?? tables.find((item) => item.api_name === table)?.label ?? table;
  const shown = fields.filter((field) => !field.hidden && field.api_name !== 'locked').map((field) => field.api_name);
  const schemaTables = [...tables]
    .map((item) => ({ api_name: item.api_name, label: tableLabels[item.api_name] ?? item.label }))
    .sort((a, b) => a.label.localeCompare(b.label) || a.api_name.localeCompare(b.api_name));
  const viewFields: ViewFields = {
    enabledViews: ['table'],
    projectFormats: [],
    ganttSort: [],
    cardThumb: true,
    kanbanThumb: true,
    cardThumbPlace: 'header',
    kanbanThumbPlace: 'header',
    cardHeader: [],
    cardBody: [],
    thumbInside: [],
    thumbBelow: [],
    kanbanHeader: [],
    kanbanBody: [],
    wrap: {},
    viewDisplay: {},
    formats: [],
    taskGrouping: [],
    ganttShown: [],
    cardColumns: 4,
    thumbSize: 192,
    kanbanColumns: 4,
    queryTable: table,
    queryGroupMatch: 'all',
    queryFilterGroups: [],
    queryTableLabel: label,
  };
  const hasValue = (rows: ReadonlyArray<object>, code: string) =>
    rows.some((record) => {
      const value = (record as Record<string, unknown>)[code];
      if (value == null || value === '') return false;
      if (Array.isArray(value)) return value.length > 0;
      return true;
    });
  return (
    <ManageFieldsDialog
      key={table}
      embedded
      databaseOnly
      tableLabel={label}
      fields={fields}
      shown={shown}
      canManage={canManage}
      hasData={(code) => hasValue(records, code)}
      linkCount={(code, linked) => {
        const ids = new Set(tableRecords(linked).map((record) => record.id));
        return records.reduce((count, record) => count + idsOfValue(record[code]).filter((id) => ids.has(id)).length, 0);
      }}
      usage={(code, value) => records.filter((record) => record[code] === value).length}
      noun={tableKind(table, null)?.noun ?? label}
      mode="view"
      initialSection="data"
      viewFields={viewFields}
      projectId={null}
      pageProjectId={null}
      takenTableNames={schemaTables.filter((item) => item.api_name !== table).map((item) => item.label)}
      schemaTables={schemaTables}
      onSchemaTable={onSelect}
      onRolesChange={onRolesChange}
      rolesBlocked={rolesBlocked}
      onSave={(_shown, next, views, describe) => {
        if (views?.queryTableLabel && views.queryTableLabel !== label) onTableLabel(table, views.queryTableLabel);
        onSave(table, next, views?.queryTableLabel && views.queryTableLabel !== label ? 'renamed the table' : describe);
      }}
      onClose={() => undefined}
    />
  );
}
