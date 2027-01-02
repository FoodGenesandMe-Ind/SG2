import { buildNavTree, company as studio, pages as savedPages, resolvePageScope, resolveTableConfig, tablePlacements, sameScope, type EffectiveTable, type NavLevel, type Page, type PageScope } from '@sgp/mock-data';
import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { Icon } from './Icon';
import { PaneResizeHandle } from './paneResize';
import { archiveLockReason } from './recordLocks';
import { COMPANY_FOLDER_NAV, companyNavVisible, projectIdsFor } from './roles';
import { companyWrites, useCompanyAssignments, useCompanyRoles, useMemberships, useSessionProjects } from './roleStore';
import { defaultTablePages, pageProject, VIEW_ICON } from './tablePage';
import { useArchivedProjects } from './archiveStore';
import { useProjectIcons } from './projectIconStore';
import { useTableIcons } from './tableIconStore';
import { recordById, tableIcon } from './records';
import { recycledProjectIds, useRecycled } from './recycleStore';
import { useReadableRecycled } from './RecycleBin';
import { ADMIN_FOLDER_ID, COMPANY_PAGES_FOLDER_ID, isPageDeleted, liveFolderId, liveFolders, pageFolder, pagesSharedWith, pageWasMoved, useNavState } from './navStore';
import type { NavTarget } from './pageActions';

/** Default / min / max width of the open left navigation (px). */
export const NAV_WIDTH_DEFAULT = 256;
export const NAV_WIDTH_MIN = 180;
export const NAV_WIDTH_MAX = 480;

/** Special left-nav destination id for the current person's Home page. */
export const HOME_PAGE_ID = 'home';

/** Special left-nav destination id for Admin > Permissions. */
export const PERMISSIONS_PAGE_ID = 'permissions';

/** Special left-nav destination id for Admin > Settings. */
export const SETTINGS_PAGE_ID = 'settings';

/** Special left-nav destination id for Recycle bin. Recycle bin stays last in the Company space. */
export const RECYCLE_BIN_PAGE_ID = 'recycle-bin';

/** One expandable row that shares a level with siblings for Cmd+click open/close all. */
type ExpandPeer = { key: string; defaultExpanded: boolean };

type NavMenuEvent = { clientX: number; clientY: number; preventDefault: () => void; stopPropagation?: () => void };

interface NavContext {
  activePageId: string;
  onOpenPage?: (pageId: string) => void;
  onUnarchiveProject?: (projectId: string) => void;
  /** Right-click on a page, a folder, a project, or the empty part of the nav. */
  onNavMenu?: (target: NavTarget, x: number, y: number) => void;
  pageNames?: Record<string, string>;
  pages: Page[];
  viewerId: string;
  projectIds: string[];
  navVisible: (navId: string) => boolean;
  isExpanded: (key: string, defaultExpanded?: boolean) => boolean;
  toggleExpanded: (
    key: string,
    defaultExpanded?: boolean,
    event?: { metaKey: boolean; ctrlKey: boolean },
    peers?: ExpandPeer[],
  ) => void;
}

const NavCtx = createContext<NavContext>({
  activePageId: '',
  pages: savedPages,
  viewerId: 'p01',
  projectIds: [],
  navVisible: () => true,
  isExpanded: (_key, defaultExpanded = true) => defaultExpanded,
  toggleExpanded: () => {},
});

/** The space the rows below belong to, for their right-click menus. */
const SpaceCtx = createContext<{ scope: PageScope; label: string; readOnly?: string }>({ scope: { level: 'company' }, label: studio.name });

const ADMIN_FIXED = 'Admin is part of the platform, so nothing in it can be moved or deleted.';

/** The right-click handler for one row, or nothing when this nav has no menus. */
function useNavMenu() {
  const { onNavMenu } = useContext(NavCtx);
  const space = useContext(SpaceCtx);
  return (target: Omit<NavTarget, 'scope' | 'spaceLabel' | 'readOnly'>) =>
    onNavMenu &&
    ((event: NavMenuEvent) => {
      event.preventDefault();
      event.stopPropagation?.();
      onNavMenu({ ...target, scope: space.scope, spaceLabel: space.label, readOnly: space.readOnly }, event.clientX, event.clientY);
    });
}

/** The folder a table's row sits in: with its page once someone moves that, else where the table is filed. */
function tableRowFolder(table: Pick<EffectiveTable, 'api_name' | 'label'>, scope: PageScope, from: Page[]): string | null {
  const page = table.api_name === 'Permission' ? undefined : pageForTable(table.api_name, table.label, from, scope.level === 'project' ? scope.projectId : null);
  if (page && isPageDeleted(page.id)) return 'hidden';
  if (page && pageWasMoved(page.id)) return pageFolder(page);
  return liveFolderId(tablePlacements.find((item) => item.table === table.api_name && sameScope(item.scope, scope))?.folderId);
}

/** The folder a page shows in: its table's row when that row opens it, else the page's own folder. */
export function shownFolder(page: Page, from: Page[]): string | null {
  const scope = resolvePageScope(page);
  const place: PageScope = scope.level === 'project' ? { level: 'project', projectId: scope.projectId } : { level: 'company' };
  if (page.type !== 'table' || !page.shared) return pageFolder(page);
  const code = page.query.table;
  const label = resolveTableConfig(code, place.level === 'project' ? place.projectId : null)?.label ?? code;
  if (pageForTable(code, label, from, place.level === 'project' ? place.projectId : null)?.id !== page.id) return pageFolder(page);
  const folder = tableRowFolder({ api_name: code, label }, place, from);
  return folder === 'hidden' ? pageFolder(page) : folder;
}

/** Survives open and shut, so the tree reopens exactly where it was. */
let savedScrollTop = 0;

/** Folder / section expand state across open and shut. Missing keys use the default. */
const expandedByKey: Record<string, boolean> = {};

function pageIcon(page: Page) {
  if (page.type === 'dashboard') return 'layout-dashboard';
  if (page.type === 'wiki') return 'book-open';
  return VIEW_ICON[page.view];
}

const LEVEL_TOGGLE_HINT = 'Cmd+click to open or close all at this level.';

function folderTitle(name: string, expanded: boolean) {
  return expanded
    ? `${name} folder is open. Click to collapse it. ${LEVEL_TOGGLE_HINT}`
    : `${name} folder is closed. Click to open it. ${LEVEL_TOGGLE_HINT}`;
}

function sectionTitle(label: string, expanded: boolean, detail: string) {
  return expanded
    ? `${label} is open: ${detail} Click to collapse. ${LEVEL_TOGGLE_HINT}`
    : `${label} is closed: ${detail} Click to open. ${LEVEL_TOGGLE_HINT}`;
}

function Row({
  depth,
  icon,
  label,
  active,
  holdsHere,
  expandable,
  expanded,
  count,
  onClick,
  onContextMenu,
  title,
  disabled,
}: {
  depth: number;
  icon?: string;
  label: ReactNode;
  active?: boolean;
  /** Closed folder that holds the page you are on. */
  holdsHere?: boolean;
  expandable?: boolean;
  expanded?: boolean;
  count?: number;
  onClick?: (event?: { metaKey: boolean; ctrlKey: boolean }) => void;
  onContextMenu?: (event: NavMenuEvent) => void;
  title?: string;
  disabled?: boolean;
}) {
  const lit = active || holdsHere;
  return (
    <div
      role={onClick || disabled ? 'button' : undefined}
      tabIndex={onClick || disabled ? 0 : undefined}
      aria-current={active ? 'page' : undefined}
      aria-disabled={disabled || undefined}
      aria-expanded={expandable ? expanded : undefined}
      title={title}
      onClick={onClick && !disabled ? (event) => onClick({ metaKey: event.metaKey, ctrlKey: event.ctrlKey }) : undefined}
      onContextMenu={onContextMenu}
      onKeyDown={
        onClick && !disabled
          ? (event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                onClick({ metaKey: event.metaKey, ctrlKey: event.ctrlKey });
              }
            }
          : undefined
      }
      className={`flex items-center gap-1.5 rounded-sm pr-2 text-sm ${disabled ? 'cursor-default text-fg-subtle opacity-60' : `hover:bg-row-hover ${onClick ? 'cursor-pointer' : ''} ${
        lit ? 'bg-nav-active font-medium text-fg' : 'text-fg-muted'
      } ${holdsHere ? 'sgp-nav-folder-here' : ''}`}`}
      style={{ height: 'var(--sgp-row-compact)', paddingLeft: `${0.25 + depth * 0.875}rem` }}
    >
      <span className="flex w-3 shrink-0 justify-center text-fg-subtle">
        {expandable && <Icon name={expanded ? 'chevron-down' : 'chevron-right'} size={12} />}
      </span>
      {icon && <Icon name={icon} className={`shrink-0 ${lit ? 'text-accent' : 'text-fg-subtle'}`} />}
      <span className="truncate">{label}</span>
      {count !== undefined && <span className="ml-auto text-xs text-fg-subtle">{count}</span>}
    </div>
  );
}

/** Company tables that map to a left-nav permission. */
function tableNavId(code: string): string | null {
  if (code === 'Person' || code === 'Permission' || code === 'Template' || code === 'Team') {
    return code === 'Person' || code === 'Team' ? 'people' : null;
  }
  if (code === 'Table') return 'tables';
  if (code === 'Event') return 'events';
  if (code === 'Issue') return 'issues';
  if (code === 'Project') return 'projects';
  return null;
}

const NO_OPEN_PERMISSION = 'You do not have permission to open this.';
const TEMPLATE_PROJECTS_ABOUT =
  "Template projects you are on. Design their pages and dashboards and add sample records; those records stay out of Company pages, dashboards, and every other project. Status changes made here are shown in Company's Configure, like any project's.";
const TEMPLATE_PROJECT_ABOUT =
  'Template project. Its records are samples: they stay out of Company pages, dashboards, and other projects. Its pages are what new projects start from.';

/** True when this page is company-scoped, or the viewer has permission on its project. */
function canOpenPage(page: Page, projectIds: string[]): boolean {
  if (page.type === 'wiki') {
    const scope = resolvePageScope(page);
    return scope.level !== 'project' || projectIds.includes(scope.projectId);
  }
  if (page.type !== 'table') return true;
  const projectId = pageProject(page);
  return !projectId || projectIds.includes(projectId);
}

/** A shared table page for this table. Company opens an unscoped page. A project opens a page bound to that project. */
function pageIdForTable(code: string, label: string, from: Page[], projectId: string | null): string | undefined {
  if (code === 'Permission') return PERMISSIONS_PAGE_ID;
  return pageForTable(code, label, from, projectId)?.id;
}

function folderHoldsPage(
  tables: Array<Pick<EffectiveTable, 'api_name' | 'label'>>,
  pages: Page[],
  from: Page[],
  projectId: string | null,
  activePageId: string,
): boolean {
  if (pages.some((page) => page.id === activePageId)) return true;
  return tables.some((table) => pageIdForTable(table.api_name, table.label, from, projectId) === activePageId);
}

function levelHoldsPage(level: NavLevel, from: Page[], activePageId: string): boolean {
  const projectId = level.scope.level === 'project' ? level.scope.projectId : null;
  if (folderHoldsPage(level.tables, level.pages, from, projectId, activePageId)) return true;
  if ([...level.personal, ...level.sharedWithMe].some((page) => page.id === activePageId)) return true;
  return level.folders.some(({ tables, pages }) => folderHoldsPage(tables, pages, from, projectId, activePageId));
}

function pageForTable(code: string, label: string, from: Page[], projectId: string | null): Page | undefined {
  const matches = from.filter((page) => page.type === 'table' && page.shared && page.query.table === code);
  const named = (list: Page[]) => list.find((page) => page.name === label) ?? list[0];
  if (projectId) {
    const scoped = matches.filter((page) => page.type === 'table' && pageProject(page) === projectId);
    if (scoped.length) return named(scoped);
  } else {
    const unscoped = matches.filter((page) => page.type === 'table' && !pageProject(page));
    if (unscoped.length) return named(unscoped);
  }
  return projectId ? named(matches) : undefined;
}

/**
 * Pages that are only the default view of a table already listed here. The table row opens that page, so listing the
 * page again would show two "People" / "Teams" / "Shots" rows and highlight both.
 */
function pagesNotShownAsTables(
  pages: Page[],
  tables: Array<Pick<EffectiveTable, 'api_name' | 'label'>>,
  from: Page[],
  projectId: string | null,
): Page[] {
  const opened = new Set(
    tables.flatMap((table) => {
      if (table.api_name === 'Permission') return [];
      const page = pageForTable(table.api_name, table.label, from, projectId);
      return page ? [page.id] : [];
    }),
  );
  return pages.filter((page) => !opened.has(page.id));
}

function TableRows({ tables, depth, projectId, folderId }: { tables: EffectiveTable[]; depth: number; projectId: string | null; folderId: string | null }) {
  const { activePageId, onOpenPage, navVisible, pages, projectIds, viewerId } = useContext(NavCtx);
  useTableIcons();
  const menu = useNavMenu();
  const fixed = folderId === ADMIN_FOLDER_ID ? ADMIN_FIXED : undefined;
  const holds = fixed ? null : folderId;
  return tables
    .filter((table) => {
      const navId = tableNavId(table.api_name);
      return !navId || navVisible(navId);
    })
    .map((table) => {
      // Whoever can open Permissions can give themselves any permission, so it takes the Company permission to manage them.
      if (table.api_name === 'Permission' && !companyWrites(viewerId, 'manageRoles')) return null;
      if (table.api_name === 'Permission') {
        return (
          <Row
            key={table.api_name}
            depth={depth}
            icon={tableIcon(table.api_name)}
            label={table.label}
            active={activePageId === PERMISSIONS_PAGE_ID}
            onClick={onOpenPage ? () => onOpenPage(PERMISSIONS_PAGE_ID) : undefined}
            onContextMenu={menu({ label: table.label, folderId: holds, fixed: fixed ?? 'Permissions is part of the platform.' })}
            title="Permissions. Open Project permissions, Company permissions, and People."
          />
        );
      }
      const page = pageForTable(table.api_name, table.label, pages, projectId);
      const blocked = !!page && !canOpenPage(page, projectIds);
      return (
        <Row
          key={table.api_name}
          depth={depth}
          icon={tableIcon(table.api_name)}
          label={table.label}
          active={page?.id === activePageId}
          disabled={blocked}
          onClick={page && onOpenPage && !blocked ? () => onOpenPage(page.id) : undefined}
          onContextMenu={menu({ label: table.label, folderId: holds, page, fixed })}
          title={
            blocked
              ? `${table.label}. ${NO_OPEN_PERMISSION}`
              : page
                ? `${table.label}. Open the ${page.name} page.`
                : `${table.label}. No page to open yet.`
          }
        />
      );
    });
}

function PageRows({ pages, depth, folderId = null, personal, sharedWithMe }: { pages: Page[]; depth: number; folderId?: string | null; personal?: boolean; sharedWithMe?: boolean }) {
  const { activePageId, onOpenPage, pageNames, projectIds } = useContext(NavCtx);
  const menu = useNavMenu();
  const fixed = folderId === ADMIN_FOLDER_ID ? ADMIN_FIXED : undefined;
  return pages.map((page) => {
    const blocked = !canOpenPage(page, projectIds);
    const label = pageNames?.[page.id] ?? page.name;
    return (
      <Row
        key={page.id}
        depth={depth}
        icon={pageIcon(page)}
        label={label}
        active={page.id === activePageId}
        disabled={blocked}
        onClick={onOpenPage && !blocked ? () => onOpenPage(page.id) : undefined}
        onContextMenu={menu({ label, folderId: fixed ? null : folderId, page, personal, sharedWithMe, fixed })}
        title={blocked ? `${label}. ${NO_OPEN_PERMISSION}` : sharedWithMe ? `${label}. Shared with you by its owner. Right-click to remove it from your list.` : label}
      />
    );
  });
}

function HomeRow({ depth }: { depth: number }) {
  const { activePageId, onOpenPage, navVisible } = useContext(NavCtx);
  const menu = useNavMenu();
  if (!navVisible('home')) return null;
  return (
    <Row
      depth={depth}
      icon="home"
      label="Home"
      active={activePageId === HOME_PAGE_ID}
      onClick={onOpenPage ? () => onOpenPage(HOME_PAGE_ID) : undefined}
      onContextMenu={menu({ label: 'Home', folderId: null, fixed: 'Home is part of the platform, so it cannot be moved or deleted.' })}
      title="Home: your Notes, Tasks, Timecards, and Events. Home stays first in the Company space."
    />
  );
}

function SettingsRow({ depth }: { depth: number }) {
  const menu = useNavMenu();
  const { activePageId, onOpenPage } = useContext(NavCtx);
  return (
    <Row
      depth={depth}
      icon="settings"
      label="Settings"
      active={activePageId === SETTINGS_PAGE_ID}
      onClick={onOpenPage ? () => onOpenPage(SETTINGS_PAGE_ID) : undefined}
      onContextMenu={menu({ label: 'Settings', folderId: null, fixed: ADMIN_FIXED })}
      title="Settings. Choose which tables Global Search includes, whether projects may customize their own system Status fields and Detail Pages, and the color theme."
    />
  );
}

function RecycleBinRow({ depth }: { depth: number }) {
  const { activePageId, onOpenPage, viewerId } = useContext(NavCtx);
  const { items: recycled } = useReadableRecycled(viewerId);
  const menu = useNavMenu();
  return (
    <Row
      depth={depth}
      icon="trash"
      label="Recycle bin"
      active={activePageId === RECYCLE_BIN_PAGE_ID}
      count={recycled.length || undefined}
      onClick={onOpenPage ? () => onOpenPage(RECYCLE_BIN_PAGE_ID) : undefined}
      onContextMenu={menu({ label: 'Recycle bin', folderId: null, fixed: 'Recycle bin is part of the platform, so it cannot be moved or deleted.' })}
      title={
        recycled.length
          ? `Recycle bin holds ${recycled.length} deleted ${recycled.length === 1 ? 'record' : 'records'}. Open it to restore or empty. Recycle bin stays last in the Company space.`
          : 'Recycle bin is empty. Deleted records appear here so you can restore them. Recycle bin stays last in the Company space.'
      }
    />
  );
}

function ExpandableBranch({
  expandKey,
  depth,
  icon,
  collapsedIcon,
  label,
  defaultExpanded,
  count,
  titleOpen,
  titleClosed,
  levelPeers,
  containsActive,
  onContextMenu,
  children,
}: {
  expandKey: string;
  depth: number;
  icon: string;
  collapsedIcon?: string;
  label: ReactNode;
  defaultExpanded: boolean;
  count?: number;
  titleOpen: string;
  titleClosed: string;
  /** Siblings at this depth; Cmd+click opens or closes all of them. */
  levelPeers?: ExpandPeer[];
  containsActive?: boolean;
  onContextMenu?: (event: NavMenuEvent) => void;
  children: ReactNode;
}) {
  const { isExpanded, toggleExpanded } = useContext(NavCtx);
  const isOpen = isExpanded(expandKey, defaultExpanded);
  const holdsHere = !!containsActive && !isOpen;
  return (
    <div className="flex flex-col gap-0.5">
      <Row
        depth={depth}
        icon={isOpen ? icon : (collapsedIcon ?? icon)}
        label={label}
        expandable
        expanded={isOpen}
        count={count}
        holdsHere={holdsHere}
        onClick={(event) => toggleExpanded(expandKey, defaultExpanded, event, levelPeers)}
        onContextMenu={onContextMenu}
        title={
          holdsHere
            ? `This folder is closed and holds the page you are on. Click to open it. ${LEVEL_TOGGLE_HINT}`
            : isOpen
              ? titleOpen
              : titleClosed
        }
      />
      {isOpen && children}
    </div>
  );
}

/** The contents of one level (Company or a project), starting at the given depth. */
function LevelItems({ level, depth, company }: { level: NavLevel; depth: number; company?: boolean }) {
  const { activePageId, navVisible, pages: knownPages } = useContext(NavCtx);
  const projectId = level.scope.level === 'project' ? level.scope.projectId : null;
  const showMyPages = !!company && navVisible('myPages');
  const menu = useNavMenu();

  const folders = level.folders.filter(({ folder }) => {
    if (!company) return true;
    if (folder.id === 'f-studio') {
      // Admin holds Projects, Events, People, Tables, and other admin tables.
      return (
        navVisible('people') ||
        navVisible('tables') ||
        navVisible('events') ||
        navVisible('projects')
      );
    }
    const navId = COMPANY_FOLDER_NAV[folder.id];
    return !navId || navVisible(navId);
  });

  const folderEntries = folders.flatMap(({ folder, tables, pages }) => {
    const studio = folder.id === 'f-studio';
    const visibleTables = tables.filter((table) => {
      const navId = tableNavId(table.api_name);
      if (!company || !navId) return true;
      return navVisible(navId);
    });
    const folderPages = studio
      ? pages.filter((page) => {
          if (page.name === 'Tables' || page.id === 'pg-tables') return navVisible('tables');
          return true;
        })
      : pages;
    // A table row already opens its default page, wherever the row sits; don't list that page again in a folder.
    const visiblePages = pagesNotShownAsTables(folderPages, [...visibleTables, ...level.tables, ...level.folders.flatMap((item) => (item.folder.id === folder.id ? [] : item.tables))], knownPages, projectId);
    if (studio && visibleTables.length === 0 && visiblePages.length === 0) return [];
    return [{ folder, visibleTables, visiblePages }];
  });

  const myPagesOpen = level.personal.length + level.sharedWithMe.length > 0;
  const myPagesKey = `my-pages:${company ? 'company' : level.label}`;
  const insideOf = (parentId: string | undefined) => folderEntries.filter(({ folder }) => folder.parentId === parentId);
  const folderPeers = (parentId: string | undefined): ExpandPeer[] => insideOf(parentId).map(({ folder }) => ({ key: `folder:${folder.id}`, defaultExpanded: true }));
  const levelPeers: ExpandPeer[] = [...folderPeers(undefined), ...(showMyPages ? [{ key: myPagesKey, defaultExpanded: myPagesOpen }] : [])];
  /** True when the open page is in this folder, or in any folder inside it. */
  const holdsActive = (entry: (typeof folderEntries)[number]): boolean =>
    folderHoldsPage(entry.visibleTables, entry.visiblePages, knownPages, projectId, activePageId) ||
    (entry.folder.id === ADMIN_FOLDER_ID && activePageId === SETTINGS_PAGE_ID) ||
    insideOf(entry.folder.id).some(holdsActive);

  const folderRows = (parentId: string | undefined, at: number): ReactNode =>
    insideOf(parentId).map((entry) => {
      const { folder, visibleTables, visiblePages } = entry;
      const fixed =
        folder.id === ADMIN_FOLDER_ID
          ? 'Admin is part of the platform, so it cannot be moved or deleted.'
          : folder.id === COMPANY_PAGES_FOLDER_ID
            ? 'A Company permission shows or hides Company Pages, so it cannot be moved or deleted.'
            : undefined;
      return (
        <ExpandableBranch
          key={folder.id}
          expandKey={`folder:${folder.id}`}
          depth={at}
          icon="folder-open"
          collapsedIcon="folder"
          label={folder.name}
          defaultExpanded
          levelPeers={parentId ? folderPeers(parentId) : levelPeers}
          containsActive={holdsActive(entry)}
          onContextMenu={menu({ label: folder.name, folderId: folder.id === ADMIN_FOLDER_ID ? null : folder.id, folder, fixed })}
          titleOpen={folderTitle(folder.name, true)}
          titleClosed={folderTitle(folder.name, false)}
        >
          <TableRows tables={visibleTables} depth={at + 1} projectId={projectId} folderId={folder.id} />
          {folder.id === ADMIN_FOLDER_ID && <SettingsRow depth={at + 1} />}
          {folderRows(folder.id, at + 1)}
          <PageRows pages={visiblePages} depth={at + 1} folderId={folder.id} />
          {!visibleTables.length && !visiblePages.length && !insideOf(folder.id).length && (
            <Row depth={at + 1} label="Empty folder" title={`${folder.name} is empty. Right-click it to create a page or folder here, or right-click a page and choose Move to.`} disabled />
          )}
        </ExpandableBranch>
      );
    });

  return (
    <>
      {company && <HomeRow depth={depth} />}
      {showMyPages && (
        <ExpandableBranch
          expandKey={myPagesKey}
          depth={depth}
          icon="user"
          label="My Pages"
          defaultExpanded={myPagesOpen}
          count={level.personal.length}
          levelPeers={levelPeers}
          containsActive={[...level.personal, ...level.sharedWithMe].some((page) => page.id === activePageId)}
          onContextMenu={menu({ label: 'My Pages', folderId: null, personal: true, fixed: 'My Pages is part of the platform, so it cannot be moved or deleted.' })}
          titleOpen={sectionTitle('My Pages', true, 'Your personal pages. My Pages stays second in the Company space.')}
          titleClosed={sectionTitle('My Pages', false, 'Your personal pages. My Pages stays second in the Company space.')}
        >
          <PageRows pages={level.personal} depth={depth + 1} personal />
          {level.sharedWithMe.length > 0 && (
            <ExpandableBranch
              expandKey="shared-with-me"
              depth={depth + 1}
              icon="folder-open"
              collapsedIcon="folder"
              label="Shared with Me"
              defaultExpanded
              count={level.sharedWithMe.length}
              containsActive={level.sharedWithMe.some((page) => page.id === activePageId)}
              titleOpen={sectionTitle('Shared with Me', true, 'Pages other people shared with you.')}
              titleClosed={sectionTitle('Shared with Me', false, 'Pages other people shared with you.')}
            >
              <PageRows pages={level.sharedWithMe} depth={depth + 2} sharedWithMe />
            </ExpandableBranch>
          )}
        </ExpandableBranch>
      )}
      <TableRows tables={level.tables} depth={depth} projectId={projectId} folderId={null} />
      {folderRows(undefined, depth)}
      <PageRows
        pages={pagesNotShownAsTables(
          company
            ? level.pages.filter((page) => {
                const table = page.type === 'table' ? page.query.table : null;
                if (table === 'Issue') return navVisible('issues');
                if (table === 'Event') return navVisible('events');
                return true;
              })
            : level.pages,
          [...level.tables, ...level.folders.flatMap((folder) => folder.tables)],
          knownPages,
          projectId,
        )}
        depth={depth}
      />
      {company && <RecycleBinRow depth={depth} />}
    </>
  );
}

function NavHeader({ onCollapse }: { onCollapse: () => void }) {
  return (
    <div className="flex shrink-0 items-center gap-1 border-b border-line p-2">
      <label
        className="flex min-w-0 flex-1 items-center gap-2 rounded-md border border-line bg-surface-sunken px-2 text-sm text-fg-subtle focus-within:border-accent"
        style={{ height: 'var(--sgp-row-compact)' }}
      >
        <Icon name="search" className="shrink-0" />
        <input
          aria-label="Search navigation"
          placeholder="Search navigation"
          className="min-w-0 flex-1 bg-transparent text-fg outline-none placeholder:text-fg-subtle"
        />
      </label>
      <button
        className="flex size-7 items-center justify-center rounded-md text-fg-muted hover:bg-row-hover hover:text-fg"
        title="Collapse navigation. It stays closed until you open it again."
        aria-label="Collapse navigation"
        onClick={onCollapse}
      >
        <Icon name="panel-left-close" size={15} />
      </button>
    </div>
  );
}

function NavPanel({
  onCollapse,
  viewerId,
  extraPages,
}: {
  onCollapse: () => void;
  viewerId: string;
  extraPages: Page[];
}) {
  const [memberships] = useMemberships();
  const sessionProjects = useSessionProjects();
  const archived = useArchivedProjects();
  const projectIcons = useProjectIcons();
  /** The icon set on the project's Icon field; projects without one show the Projects table icon. */
  const projectIcon = (level: NavLevel) => {
    const id = level.scope.level === 'project' ? level.scope.projectId : '';
    const icon = projectIcons[id] ?? recordById('Project', id)?.icon;
    return typeof icon === 'string' && icon ? icon : 'clapperboard';
  };
  useRecycled();
  useNavState();
  const { activePageId, navVisible, onUnarchiveProject, onNavMenu, pages: knownPages } = useContext(NavCtx);
  const nav = buildNavTree(viewerId, extraPages, {
    folders: liveFolders(),
    deletedPageIds: knownPages.filter((page) => isPageDeleted(page.id)).map((page) => page.id),
    sharedPageIds: pagesSharedWith(viewerId),
    pageFolder,
    tableFolder: (table, scope) => tableRowFolder(table, scope, knownPages),
    projectIds: projectIdsFor(viewerId, memberships),
    extraProjects: sessionProjects,
    archivedProjectIds: Object.keys(archived),
    deletedProjectIds: recycledProjectIds(),
  });
  const scrollRef = useRef<HTMLDivElement>(null);
  const spaceMenu = (scope: PageScope, spaceLabel: string) =>
    onNavMenu &&
    ((event: NavMenuEvent) => {
      event.preventDefault();
      event.stopPropagation?.();
      onNavMenu({ label: spaceLabel, scope, spaceLabel, folderId: null, ...(scope.level === 'project' ? { projectId: scope.projectId } : {}) }, event.clientX, event.clientY);
    });
  const [projectMenu, setProjectMenu] = useState<{ projectId: string; name: string; x: number; y: number } | null>(null);
  const showProjects = navVisible('projects');
  useLayoutEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = savedScrollTop;
  }, []);
  return (
    <>
      <NavHeader onCollapse={onCollapse} />
      <div
        ref={scrollRef}
        className="min-h-0 flex-1 overflow-y-auto p-2"
        onScroll={(event) => (savedScrollTop = event.currentTarget.scrollTop)}
        onContextMenu={spaceMenu({ level: 'company' }, studio.name)}
      >
        <div className="flex flex-col gap-0.5">
          <LevelItems level={nav.company} depth={0} company />
          {showProjects && (
            <>
              <span className="mt-3 px-1 pb-1 text-xs font-semibold uppercase tracking-wide text-fg-subtle">Projects</span>
              {(() => {
                const projectPeers: ExpandPeer[] = nav.projects.map((peer, index) => ({
                  key: `project:${peer.label}`,
                  defaultExpanded: index === 0,
                }));
                return nav.projects.map((level, i) => (
                  <ExpandableBranch
                    key={level.label}
                    expandKey={`project:${level.label}`}
                    depth={0}
                    icon={projectIcon(level)}
                    label={level.label}
                    defaultExpanded={i === 0}
                    levelPeers={projectPeers}
                    containsActive={levelHoldsPage(level, knownPages, activePageId)}
                    onContextMenu={spaceMenu(level.scope, level.label)}
                    titleOpen={sectionTitle(level.label, true, 'Project pages and folders.')}
                    titleClosed={sectionTitle(level.label, false, 'Project pages and folders.')}
                  >
                    <SpaceCtx.Provider value={{ scope: level.scope, label: level.label }}>
                      <LevelItems level={level} depth={1} />
                    </SpaceCtx.Provider>
                  </ExpandableBranch>
                ));
              })()}
              <ExpandableBranch
                expandKey="folder:archive"
                depth={0}
                icon="archive"
                collapsedIcon="archive"
                label="Archived"
                defaultExpanded={nav.archived.length > 0}
                count={nav.archived.length}
                containsActive={nav.archived.some((level) => levelHoldsPage(level, knownPages, activePageId))}
                titleOpen={sectionTitle('Archived', true, 'Archived projects.')}
                titleClosed={
                  nav.archived.length
                    ? sectionTitle('Archived', false, 'Archived projects.')
                    : 'Archived is empty. Archive a project from the Projects table Context menu.'
                }
              >
                {nav.archived.length === 0 ? (
                  <Row depth={1} label="No archived projects" title="Archived is empty. Archive a project from the Projects table Context menu." disabled />
                ) : (
                  nav.archived.map((level) => {
                    const projectId = level.scope.level === 'project' ? level.scope.projectId : '';
                    return (
                      <ExpandableBranch
                        key={level.label}
                        expandKey={`archived:${level.label}`}
                        depth={1}
                        icon={projectIcon(level)}
                        label={level.label}
                        defaultExpanded={false}
                        containsActive={levelHoldsPage(level, knownPages, activePageId)}
                        titleOpen={sectionTitle(level.label, true, 'Archived project. Right-click to Unarchive. Unarchive works on the project only.')}
                        titleClosed={sectionTitle(level.label, false, 'Archived project. Right-click to Unarchive. Unarchive works on the project only.')}
                        onContextMenu={
                          onUnarchiveProject && projectId
                            ? (event) => {
                                event.preventDefault();
                                event.stopPropagation?.();
                                setProjectMenu({ projectId, name: level.label, x: event.clientX, y: event.clientY });
                              }
                            : undefined
                        }
                      >
                        <SpaceCtx.Provider value={{ scope: level.scope, label: level.label, readOnly: `${level.label} is archived, so its pages and folders cannot change. Unarchive it first.` }}>
                          <LevelItems level={level} depth={2} />
                        </SpaceCtx.Provider>
                      </ExpandableBranch>
                    );
                  })
                )}
              </ExpandableBranch>
              <ExpandableBranch
                expandKey="folder:template-projects"
                depth={0}
                icon="layout-template"
                collapsedIcon="layout-template"
                label="Template projects"
                defaultExpanded={false}
                count={nav.templates.length}
                containsActive={nav.templates.some((level) => levelHoldsPage(level, knownPages, activePageId))}
                titleOpen={sectionTitle('Template projects', true, TEMPLATE_PROJECTS_ABOUT)}
                titleClosed={
                  nav.templates.length
                    ? sectionTitle('Template projects', false, TEMPLATE_PROJECTS_ABOUT)
                    : 'You are not on any template project.'
                }
              >
                {nav.templates.length === 0 ? (
                  <Row depth={1} label="No template projects" title="You are not on any template project." disabled />
                ) : (
                  nav.templates.map((level) => (
                    <ExpandableBranch
                      key={level.label}
                      expandKey={`template:${level.label}`}
                      depth={1}
                      icon={projectIcon(level)}
                      label={level.label}
                      defaultExpanded={false}
                      containsActive={levelHoldsPage(level, knownPages, activePageId)}
                      onContextMenu={spaceMenu(level.scope, level.label)}
                      titleOpen={sectionTitle(level.label, true, TEMPLATE_PROJECT_ABOUT)}
                      titleClosed={sectionTitle(level.label, false, TEMPLATE_PROJECT_ABOUT)}
                    >
                      <SpaceCtx.Provider value={{ scope: level.scope, label: level.label }}>
                        <LevelItems level={level} depth={2} />
                      </SpaceCtx.Provider>
                    </ExpandableBranch>
                  ))
                )}
              </ExpandableBranch>
            </>
          )}
        </div>
      </div>
      {projectMenu && onUnarchiveProject && (
        <div className="fixed inset-0 z-50" onMouseDown={() => setProjectMenu(null)}>
          <div
            role="menu"
            aria-label="Project actions"
            className="fixed z-50 flex w-52 flex-col rounded-md border border-line-strong bg-surface-raised p-1 text-fg"
            style={{ left: projectMenu.x, top: projectMenu.y, boxShadow: 'var(--sgp-shadow-overlay)' }}
            onMouseDown={(event) => event.stopPropagation()}
          >
            <button
              role="menuitem"
              className="flex w-full items-center gap-2 rounded-sm px-2 text-left text-sm hover:bg-row-hover disabled:cursor-default disabled:opacity-50"
              style={{ height: 'var(--sgp-row-compact)' }}
              title={archiveLockReason([projectMenu.projectId], 'unarchive') ?? `Unarchive ${projectMenu.name}. The project returns to the live Projects list.`}
              disabled={!!archiveLockReason([projectMenu.projectId], 'unarchive')}
              onClick={() => {
                onUnarchiveProject(projectMenu.projectId);
                setProjectMenu(null);
              }}
            >
              <Icon name="archive-restore" className="text-fg-subtle" /> Unarchive
            </button>
          </div>
        </div>
      )}
    </>
  );
}

/**
 * Open: the panel is part of the layout, pushes the page, and stays open until collapsed.
 * Shut: a slim rail with an open control. No pin — open and shut are the only modes.
 */
export function NavTreeSpecimen({
  activePageId,
  onOpenPage,
  onUnarchiveProject,
  onNavMenu,
  pageNames,
  viewerId = 'p01',
  ...props
}: NavBodyProps & Omit<NavContext, 'viewerId' | 'projectIds' | 'navVisible' | 'isExpanded' | 'toggleExpanded' | 'pages'> & { viewerId?: string }) {
  // Tick forces a re-render when module-level expand state changes (survives open/shut).
  const [, setTick] = useState(0);
  const [companyAssignments] = useCompanyAssignments();
  const [companyRoles] = useCompanyRoles();
  const [memberships] = useMemberships();
  const sessionProjects = useSessionProjects();
  const projectIds = projectIdsFor(viewerId, memberships);
  const navVisible = (navId: string) => companyNavVisible(viewerId, navId, companyAssignments, companyRoles);
  const isExpanded = (key: string, defaultExpanded = true) => expandedByKey[key] ?? defaultExpanded;
  const toggleExpanded = (
    key: string,
    defaultExpanded = true,
    event?: { metaKey: boolean; ctrlKey: boolean },
    peers?: ExpandPeer[],
  ) => {
    if (event && (event.metaKey || event.ctrlKey) && peers && peers.length > 0) {
      const allOpen = peers.every((peer) => expandedByKey[peer.key] ?? peer.defaultExpanded);
      for (const peer of peers) expandedByKey[peer.key] = !allOpen;
    } else {
      expandedByKey[key] = !(expandedByKey[key] ?? defaultExpanded);
    }
    setTick((n) => n + 1);
  };
  return (
    <NavCtx.Provider
      value={{
        activePageId,
        onOpenPage,
        onUnarchiveProject,
        onNavMenu,
        pageNames,
        pages: [...savedPages, ...(props.extraPages ?? defaultTablePages(sessionProjects))],
        viewerId,
        projectIds,
        navVisible,
        isExpanded,
        toggleExpanded,
      }}
    >
      <NavBody {...props} viewerId={viewerId} />
    </NavCtx.Provider>
  );
}

interface NavBodyProps {
  open: boolean;
  onToggle: () => void;
  width: number;
  onWidthChange: (width: number) => void;
  viewerId?: string;
  /** Pages saved during this session. */
  extraPages?: Page[];
}

function NavBody({
  open,
  onToggle,
  width,
  onWidthChange,
  viewerId = 'p01',
  extraPages = [],
}: NavBodyProps) {
  const startResize = (event: ReactPointerEvent<HTMLElement>) => {
    event.preventDefault();
    const startX = event.clientX;
    const startWidth = width;
    const move = (next: PointerEvent) => {
      const nextWidth = Math.min(NAV_WIDTH_MAX, Math.max(NAV_WIDTH_MIN, startWidth + (next.clientX - startX)));
      onWidthChange(nextWidth);
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  if (open) {
    return (
      <nav
        aria-label="Navigation"
        className="relative z-10 flex shrink-0 flex-col border-r border-line bg-nav"
        style={{ width }}
      >
        <NavPanel onCollapse={onToggle} viewerId={viewerId} extraPages={extraPages} />
        <PaneResizeHandle
          label="Resize navigation"
          title="Drag to resize the navigation. Double-click to reset."
          onPointerDown={startResize}
          onDoubleClick={() => onWidthChange(NAV_WIDTH_DEFAULT)}
        />
      </nav>
    );
  }

  return (
    <div className="relative z-10 flex w-10 shrink-0 flex-col items-center gap-1 border-r border-line bg-nav py-2">
      <button
        className="flex size-7 items-center justify-center rounded-md text-fg-muted hover:bg-row-hover hover:text-fg"
        title="Open navigation. It stays open until you collapse it."
        aria-label="Open navigation"
        aria-expanded={false}
        onClick={onToggle}
      >
        <Icon name="panel-left-open" size={15} />
      </button>
    </div>
  );
}
