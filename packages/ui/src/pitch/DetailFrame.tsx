import { permissionsFor, tables, type TablePage } from '@sgp/mock-data';
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { DetailTabs } from './detailParts';
import { addTab, deleteTab, saveTab, draftLayoutOf, homeTabs, infoTab, newTabPage, startQuery, tabScope, tabsOf, useTabState, type DetailTab } from './detailTabStore';
import type { Direction } from './directions';
import { ContextMenu, CreatePlaceDialog, DeletePlaceDialog, MenuDivider, MenuItem } from './pageActions';
import { RowResizeHandle } from './paneResize';
import { queryableTableCodes, thisRecordLabel } from './queryEngine';
import { tableLabel, type AnyRecord } from './records';
import { readsLinked, TabPage, tabRows, type TabMenuProps } from './TabPage';
import { useTabHost } from './tabHost';
import { labelInText } from './tableKind';

const MIN_CARD = 72;
const MIN_BODY = 160;
const INFO = 'info';

/** The top card's height, kept per detail page for the browser session. Null is its natural height. */
function useCardHeight(key: string) {
  const [height, setHeight] = useState<number | null>(() => {
    const saved = typeof sessionStorage === 'undefined' ? NaN : Number(sessionStorage.getItem(key) ?? NaN);
    return Number.isFinite(saved) ? saved : null;
  });
  useEffect(() => {
    if (typeof sessionStorage === 'undefined') return;
    if (height === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, String(height));
  }, [key, height]);
  return [height, setHeight] as const;
}

/**
 * The body of every detail page: a card about the record, then its tabs. Tabs are made by people. Each one is a page
 * whose query runs for the record that is open. The line under the tabs drags to share the height between the two.
 */
export function DetailFrame({
  home,
  table,
  record,
  projectId,
  direction,
  tab,
  onTab,
  card,
  info,
}: {
  /** The person whose Home this is. Home tabs are theirs alone. */
  home?: string;
  table: string;
  record: AnyRecord;
  projectId: string | null;
  direction: Direction;
  tab: string | undefined;
  onTab: (tab: string) => void;
  card: ReactNode;
  /** The tab that lists the record's own fields. */
  info: (tab: DetailTab, menu: TabMenuProps, saveHidden: (showHidden: boolean) => void) => ReactNode;
}) {
  const host = useTabHost();
  useTabState();
  const owner = home ? homeTabs(home) : table;
  const scope = tabScope(owner, projectId);
  const tabs = tabsOf(owner, scope);
  const noun = thisRecordLabel(table);
  const placeLabel = home ? 'Home' : `${noun} detail page`;

  const cardRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const [cardHeight, setCardHeight] = useCardHeight(`sgp.detailCard.${home ? 'Home' : table}`);
  const [menu, setMenu] = useState<{ x: number; y: number; tab?: DetailTab } | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<DetailTab | null>(null);

  const startResize = (event: ReactPointerEvent<HTMLElement>) => {
    event.preventDefault();
    const start = cardRef.current?.offsetHeight ?? MIN_CARD;
    const room = headerRef.current?.parentElement?.clientHeight ?? 0;
    const strip = (headerRef.current?.offsetHeight ?? 0) - start;
    const most = Math.max(MIN_CARD, room - strip - MIN_BODY);
    const startY = event.clientY;
    const move = (next: PointerEvent) => setCardHeight(Math.round(Math.min(most, Math.max(MIN_CARD, start + next.clientY - startY))));
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const mayChange = home ? home === host.viewerId : permissionsFor(host.viewerId).creates_shared_pages;
  const blocked = scope.blocked ?? (mayChange ? undefined : 'Your permission does not include changing shared pages and tabs.');
  /** Who sees a change to these tabs. */
  const reach = home ? 'Only your Home page changes.' : scope.projectId ? `It applies to every ${noun} in this project.` : `It applies to every ${noun}, in every project.`;

  // Events follow what the other tabs show, so those are read first.
  const pages = tabs.filter((item) => item.kind === 'records').map((item) => ({ tab: item, layout: draftLayoutOf(scope, item) }));
  const rowsByTab = new Map<string, AnyRecord[]>();
  for (const { tab: item, layout } of pages) if (!readsLinked(layout)) rowsByTab.set(item.id, tabRows(item, layout, record, projectId, host));
  const linked = new Set<string>();
  for (const { tab: item } of pages) {
    const rows = rowsByTab.get(item.id) ?? [];
    for (const row of rows) linked.add(row.id);
    if (item.page!.query.table !== 'Task' || !rows.length) continue;
    // A task's sub-tasks belong to it, so their history counts too.
    const shown = new Set(rows.map((row) => row.id));
    for (const task of host.recordsOf('Task')) if (typeof task.parent_task === 'string' && shown.has(task.parent_task)) linked.add(task.id);
  }
  const linkedIds = [...linked];
  for (const { tab: item, layout } of pages) if (readsLinked(layout)) rowsByTab.set(item.id, tabRows(item, layout, record, projectId, host, linkedIds));

  const active = tabs.find((item) => item.id === tab) ?? tabs[0];
  const menuFor = (item: DetailTab): TabMenuProps => ({
    ...host.placesFor(projectId),
    noun: 'Tab',
    pageName: item.label,
    shared: !home,
    ownerId: home ?? host.viewerId,
    viewerId: host.viewerId,
    configureBlocked: blocked ?? (item.kind === 'info' ? `This tab lists the fields of the ${noun} that is open, so it has no query or views to configure.` : undefined),
    saveBlocked: blocked,
    onDelete: () => setDeleting(item),
    deleteBlocked: blocked,
    onSavePage: (page: TablePage) => host.savePage(page),
  });

  const create = {
    icon: 'plus',
    label: 'Create new tab',
    title: `Create a tab on this page. ${reach}`,
    blocked,
    onClick: () => {
      setMenu(null);
      setCreating(true);
    },
  };

  const choices = [
    ...(tabs.some((item) => item.kind === 'info') || home ? [] : [{ value: INFO, label: infoTab(table).label, note: `Lists the fields of the ${noun} that is open.` }]),
    ...[...new Set([...queryableTableCodes(), 'Event'])]
      .filter((code) => tables.some((item) => item.api_name === code))
      .map((code) => ({
        value: code,
        label: host.tableLabelOf(code),
        note: startQuery(table, code).linked
          ? `Starts with the ${labelInText(tableLabel(code))} linked to the ${noun} that is open. Change its query in Tab > Configure > Database.`
          : `Nothing links ${tableLabel(code)} to a ${noun}, so it starts with every record. Set its query in Tab > Configure > Database.`,
      }))
      .sort((a, b) => a.label.localeCompare(b.label)),
  ];

  return (
    <>
      <div ref={headerRef} className="relative flex shrink-0 flex-col border-b border-line px-4 pt-3">
        <div ref={cardRef} className="flex shrink-0 flex-col gap-3 overflow-y-auto pb-3" style={cardHeight === null ? undefined : { height: cardHeight }}>
          {card}
        </div>
        {tabs.length ? (
          <DetailTabs
            tabs={tabs.map((item) => {
              const count = rowsByTab.get(item.id)?.length;
              return {
                id: item.id,
                label: item.label,
                count,
                title: `${item.label}${count === undefined ? `: the fields of this ${noun}` : `: ${count} ${count === 1 ? 'record' : 'records'}`}. Right-click to create or delete a tab.`,
              };
            })}
            tab={active?.id ?? ''}
            onTab={onTab}
            onContextMenu={(event, id) => {
              event.preventDefault();
              event.stopPropagation();
              setMenu({ x: event.clientX, y: event.clientY, tab: tabs.find((item) => item.id === id) });
            }}
          />
        ) : (
          <div className="flex items-center" style={{ height: 'calc(var(--sgp-row-compact) + 0.5rem)' }}>
            <button type="button" className="text-sm text-accent hover:underline disabled:cursor-default disabled:opacity-50 disabled:hover:no-underline" disabled={!!blocked} title={blocked ?? create.title} onClick={create.onClick}>
              + Create new tab
            </button>
          </div>
        )}
        <RowResizeHandle
          label="Resize the top card"
          title="Drag to share the height between the top card and the tabs. Double-click to reset."
          onPointerDown={startResize}
          onDoubleClick={() => setCardHeight(null)}
        />
      </div>
      <div className="flex min-h-0 flex-1 flex-col overflow-auto">
        {active?.kind === 'info' &&
          info(active, menuFor(active), (showHidden) => host.undoableSave(`${active.label} tab`, () => saveTab(owner, scope, active.id, { showHidden })))}
        {active?.kind === 'records' && (
          <TabPage
            key={`${scope.key}|${active.id}`}
            owner={owner}
            ownerTable={table}
            scope={scope}
            tab={active}
            record={record}
            projectId={projectId}
            rows={rowsByTab.get(active.id) ?? []}
            linkedIds={linkedIds}
            direction={direction}
            menu={menuFor(active)}
            takenTabNames={tabs.filter((item) => item.id !== active.id).map((item) => item.label)}
          />
        )}
      </div>
      {menu && (
        <ContextMenu x={menu.x} y={menu.y} label={menu.tab ? `${menu.tab.label} tab actions` : 'Tab actions'} onClose={() => setMenu(null)}>
          <MenuItem action={create} />
          {menu.tab && (
            <>
              <MenuDivider />
              <MenuItem
                action={{
                  icon: 'trash',
                  label: 'Delete tab',
                  title: `Delete the ${menu.tab.label} tab. You are asked first, and no records are deleted.`,
                  blocked,
                  danger: true,
                  onClick: () => {
                    setDeleting(menu.tab!);
                    setMenu(null);
                  },
                }}
              />
            </>
          )}
        </ContextMenu>
      )}
      {creating && (
        <CreatePlaceDialog
          noun="tab"
          about={`A tab is a page inside this ${home ? 'page' : 'detail page'}: a query, with its own fields and views. ${reach}`}
          taken={tabs.map((item) => item.label)}
          takenNote="Tab name already taken on this page."
          tables={choices}
          onClose={() => setCreating(false)}
          onCreate={({ name, table: shows }) => {
            setCreating(false);
            host.undoableSave(
              placeLabel,
              () => {
                const id = shows === INFO ? addTab(owner, scope, { ...infoTab(table), label: name }) : addTab(owner, scope, { label: name, kind: 'records', page: newTabPage(name, name, shows, startQuery(table, shows).groups) });
                onTab(id);
              },
              `created the ${name} tab`,
            );
          }}
        />
      )}
      {deleting && (
        <DeletePlaceDialog
          noun="tab"
          name={deleting.label}
          detail={`${home ? 'Only your Home page loses this tab.' : scope.projectId ? `Every ${noun} in this project loses this tab, for everyone.` : `Every ${noun} in every project loses this tab, for everyone.`} You can undo this right after.`}
          onClose={() => setDeleting(null)}
          onConfirm={() => {
            const gone = deleting;
            setDeleting(null);
            const at = tabs.findIndex((item) => item.id === gone.id);
            const next = tabs[at + 1] ?? tabs[at - 1];
            host.undoableSave(
              placeLabel,
              () => {
                deleteTab(owner, scope, gone.id);
                if (gone.id === active?.id && next) onTab(next.id);
              },
              `deleted the ${gone.label} tab`,
            );
          }}
        />
      )}
    </>
  );
}
