import { buildNavTree, type EffectiveTable, type NavLevel, type Page } from '@sgp/mock-data';
import { createContext, useContext, useLayoutEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './Icon';
import { COMPANY_FOLDER_NAV, companyNavVisible } from './roles';
import { VIEW_ICON } from './shotsPage';

export type NavMode = 'docked' | 'undocked';

interface NavContext {
  activePageId: string;
  onOpenPage?: (pageId: string) => void;
  pageNames?: Record<string, string>;
  viewerId: string;
}

const NavCtx = createContext<NavContext>({ activePageId: '', viewerId: 'p01' });

/** Survives docking and undocking, so the tree reopens exactly where it was. */
let savedScrollTop = 0;

function pageIcon(page: Page) {
  return page.type === 'dashboard' ? 'layout-dashboard' : VIEW_ICON[page.view];
}

function Row({
  depth,
  icon,
  label,
  active,
  expandable,
  expanded,
  count,
  strong,
  onClick,
  title,
}: {
  depth: number;
  icon?: string;
  label: ReactNode;
  active?: boolean;
  expandable?: boolean;
  expanded?: boolean;
  count?: number;
  strong?: boolean;
  onClick?: () => void;
  title?: string;
}) {
  return (
    <div
      role={onClick ? 'link' : undefined}
      tabIndex={onClick ? 0 : undefined}
      aria-current={active ? 'page' : undefined}
      title={title}
      onClick={onClick}
      className={`flex items-center gap-1.5 rounded-sm pr-2 text-sm hover:bg-row-hover ${onClick ? 'cursor-pointer' : ''} ${
        active ? 'bg-nav-active font-medium text-fg' : strong ? 'font-semibold text-fg' : 'text-fg-muted'
      }`}
      style={{ height: 'var(--sgp-row-compact)', paddingLeft: `${0.25 + depth * 0.875}rem` }}
    >
      <span className="flex w-3 shrink-0 justify-center text-fg-subtle">
        {expandable && <Icon name={expanded ? 'chevron-down' : 'chevron-right'} size={12} />}
      </span>
      {icon && <Icon name={icon} className={`shrink-0 ${active ? 'text-accent' : 'text-fg-subtle'}`} />}
      <span className="truncate">{label}</span>
      {count !== undefined && <span className="ml-auto text-xs text-fg-subtle">{count}</span>}
    </div>
  );
}

/** Company tables that map to a left-nav permission. */
function tableNavId(code: string): string | null {
  if (code === 'Person' || code === 'PermissionSet' || code === 'Template' || code === 'PipelineStep' || code === 'Department') {
    return code === 'Person' ? 'users' : null;
  }
  if (code === 'Table') return 'tables';
  if (code === 'Event') return 'events';
  if (code === 'Issue') return 'issues';
  if (code === 'Project') return 'projects';
  return null;
}

function TableRows({ tables, depth, viewerId }: { tables: EffectiveTable[]; depth: number; viewerId: string }) {
  return tables
    .filter((table) => {
      const navId = tableNavId(table.code);
      return !navId || companyNavVisible(viewerId, navId);
    })
    .map((table) => <Row key={table.code} depth={depth} icon={table.icon} label={table.label} title={table.label} />);
}

function PageRows({ pages, depth }: { pages: Page[]; depth: number }) {
  const { activePageId, onOpenPage, pageNames } = useContext(NavCtx);
  return pages.map((page) => (
    <Row
      key={page.id}
      depth={depth}
      icon={pageIcon(page)}
      label={pageNames?.[page.id] ?? page.name}
      active={page.id === activePageId}
      onClick={onOpenPage ? () => onOpenPage(page.id) : undefined}
      title={pageNames?.[page.id] ?? page.name}
    />
  ));
}

function CompanySystemDestinations({ depth, viewerId }: { depth: number; viewerId: string }) {
  const items = [
    { id: 'inbox', icon: 'inbox', label: 'Inbox', title: 'Inbox: notes addressed to you' },
    { id: 'tasks', icon: 'square-check', label: 'Tasks', title: 'Tasks: your tasks across projects' },
    { id: 'timecards', icon: 'clock', label: 'Timecards', title: 'Timecards: your time entries' },
  ] as const;
  return (
    <>
      {items.map(
        (item) =>
          companyNavVisible(viewerId, item.id) && (
            <Row key={item.id} depth={depth} icon={item.icon} label={item.label} title={item.title} />
          ),
      )}
    </>
  );
}

/** The contents of one level (Company or a project), starting at the given depth. */
function LevelItems({ level, depth, company }: { level: NavLevel; depth: number; company?: boolean }) {
  const { viewerId } = useContext(NavCtx);
  const showMyPages = !company || companyNavVisible(viewerId, 'myPages');

  const folders = level.folders.filter(({ folder }) => {
    if (!company) return true;
    if (folder.id === 'f-studio') {
      // Studio admin holds Users, Tables, and other admin tables; show when any of those are allowed.
      return companyNavVisible(viewerId, 'users') || companyNavVisible(viewerId, 'tables');
    }
    const navId = COMPANY_FOLDER_NAV[folder.id];
    return !navId || companyNavVisible(viewerId, navId);
  });

  return (
    <>
      {company && <CompanySystemDestinations depth={depth} viewerId={viewerId} />}
      <TableRows tables={level.tables} depth={depth} viewerId={viewerId} />
      {folders.map(({ folder, tables, pages }) => {
        const studio = folder.id === 'f-studio';
        const visibleTables = tables.filter((table) => {
          const navId = tableNavId(table.code);
          if (!company || !navId) return true;
          return companyNavVisible(viewerId, navId);
        });
        const visiblePages = studio
          ? pages.filter((page) => {
              if (page.name === 'Tables' || page.id === 'pg-tables') return companyNavVisible(viewerId, 'tables');
              return true;
            })
          : pages;
        if (studio && visibleTables.length === 0 && visiblePages.length === 0) return null;
        return (
          <div key={folder.id} className="flex flex-col gap-0.5">
            <Row
              depth={depth}
              icon="folder-open"
              label={folder.name}
              expandable
              expanded
              title={`${folder.name} folder`}
            />
            <TableRows tables={visibleTables} depth={depth + 1} viewerId={viewerId} />
            <PageRows pages={visiblePages} depth={depth + 1} />
          </div>
        );
      })}
      <PageRows
        pages={
          company
            ? level.pages.filter((page) => {
                const table = page.type === 'table' ? page.query.table : null;
                if (table === 'Issue') return companyNavVisible(viewerId, 'issues');
                if (table === 'Event') return companyNavVisible(viewerId, 'events');
                return true;
              })
            : level.pages
        }
        depth={depth}
      />
      {level.multiProject && companyNavVisible(viewerId, 'companyPages') && (
        <>
          <Row depth={depth} icon="layers" label="Multi-project pages" expandable expanded title="Pages that span projects" />
          <PageRows pages={level.multiProject} depth={depth + 1} />
        </>
      )}
      {showMyPages && (
        <>
          <Row
            depth={depth}
            icon="user"
            label="My Pages"
            expandable
            expanded={level.personal.length > 0}
            count={level.personal.length}
            title="My Pages: your personal pages"
          />
          <PageRows pages={level.personal} depth={depth + 1} />
        </>
      )}
    </>
  );
}

function NavHeader({ mode, onToggleDock }: { mode: NavMode; onToggleDock: () => void }) {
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
        title={mode === 'docked' ? 'Undock navigation' : 'Dock navigation'}
        aria-label={mode === 'docked' ? 'Undock navigation' : 'Dock navigation'}
        onClick={onToggleDock}
      >
        <Icon name={mode === 'docked' ? 'panel-left-close' : 'pin'} size={15} />
      </button>
    </div>
  );
}

function NavPanel({
  mode,
  onToggleDock,
  viewerId,
  extraPages,
}: {
  mode: NavMode;
  onToggleDock: () => void;
  viewerId: string;
  extraPages: Page[];
}) {
  const nav = buildNavTree(viewerId, extraPages);
  const scrollRef = useRef<HTMLDivElement>(null);
  const showProjects = companyNavVisible(viewerId, 'projects');
  useLayoutEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = savedScrollTop;
  }, []);
  return (
    <>
      <NavHeader mode={mode} onToggleDock={onToggleDock} />
      <div
        ref={scrollRef}
        className="min-h-0 flex-1 overflow-y-auto p-2"
        onScroll={(event) => (savedScrollTop = event.currentTarget.scrollTop)}
      >
        <div className="flex flex-col gap-0.5">
          <LevelItems level={nav.company} depth={0} company />
          {showProjects && (
            <>
              <span className="mt-3 px-1 pb-1 text-xs font-semibold uppercase tracking-wide text-fg-subtle">Projects</span>
              {nav.projects.map((level, i) => (
                <div key={level.label} className="flex flex-col gap-0.5">
                  <Row depth={0} icon="clapperboard" label={level.label} expandable expanded={i === 0} strong />
                  {i === 0 && <LevelItems level={level} depth={1} />}
                </div>
              ))}
            </>
          )}
        </div>
      </div>
    </>
  );
}

/**
 * Docked: the panel is part of the layout and pushes content over.
 * Undocked: a slim rail; opening it floats the panel over the content until it is dismissed or docked again.
 */
export function NavTreeSpecimen({
  activePageId,
  onOpenPage,
  pageNames,
  viewerId = 'p01',
  ...props
}: NavBodyProps & Omit<NavContext, 'viewerId'> & { viewerId?: string }) {
  return (
    <NavCtx.Provider value={{ activePageId, onOpenPage, pageNames, viewerId }}>
      <NavBody {...props} viewerId={viewerId} />
    </NavCtx.Provider>
  );
}

interface NavBodyProps {
  mode: NavMode;
  overlayOpen: boolean;
  onToggleDock: () => void;
  onToggleOverlay: () => void;
  viewerId?: string;
  /** Pages saved during this session. */
  extraPages?: Page[];
  /**
   * Host after `main` for the undocked panel. Portaling here keeps sticky gantt
   * headers from painting over the nav (Chrome sticky compositing).
   */
  overlayHost?: HTMLElement | null;
}

function NavOverlay({
  onToggleDock,
  viewerId,
  extraPages,
}: {
  onToggleDock: () => void;
  viewerId: string;
  extraPages: Page[];
}) {
  return (
    <nav
      aria-label="Navigation"
      className="pointer-events-auto absolute top-0 bottom-0 left-10 z-50 isolate flex w-64 flex-col border-r border-line-strong bg-nav"
      style={{ boxShadow: 'var(--sgp-shadow-overlay)', transform: 'translateZ(0)' }}
    >
      <NavPanel mode="undocked" onToggleDock={onToggleDock} viewerId={viewerId} extraPages={extraPages} />
    </nav>
  );
}

function NavBody({
  mode,
  overlayOpen,
  onToggleDock,
  onToggleOverlay,
  viewerId = 'p01',
  extraPages = [],
  overlayHost = null,
}: NavBodyProps) {
  if (mode === 'docked') {
    return (
      <nav aria-label="Navigation" className="flex w-64 shrink-0 flex-col border-r border-line bg-nav">
        <NavPanel mode={mode} onToggleDock={onToggleDock} viewerId={viewerId} extraPages={extraPages} />
      </nav>
    );
  }

  const overlay =
    overlayOpen &&
    (overlayHost ? (
      createPortal(
        <NavOverlay onToggleDock={onToggleDock} viewerId={viewerId} extraPages={extraPages} />,
        overlayHost,
      )
    ) : (
      <NavOverlay onToggleDock={onToggleDock} viewerId={viewerId} extraPages={extraPages} />
    ));

  return (
    <>
      <div className="flex w-10 shrink-0 flex-col items-center gap-1 border-r border-line bg-nav py-2">
        <button
          className={`flex size-7 items-center justify-center rounded-md hover:bg-row-hover hover:text-fg ${
            overlayOpen ? 'bg-nav-active text-fg' : 'text-fg-muted'
          }`}
          title="Show navigation"
          aria-label="Show navigation"
          aria-expanded={overlayOpen}
          onClick={onToggleOverlay}
        >
          <Icon name="panel-left-open" size={15} />
        </button>
      </div>
      {overlay}
    </>
  );
}
