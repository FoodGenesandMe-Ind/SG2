import { createContext, useContext, useEffect, useState } from 'react';
import type { RecordGroup } from './tablePage';
import type { AnyRecord } from './records';

/** Records shown on one page of a table, cards, thumbnails, or gantt. */
export const PAGE_SIZE = 50;

/** A record just created on this page: the view showing it scrolls to it and flashes it, or says where it went. */
export interface NewRecordSignal {
  id: string;
  /** Changes with every new record, so each is shown once. */
  n: number;
  /** The record is not on the page in view: its place in the sort order (null when the page's filters leave it out). */
  onOffPage: (position: number | null, total: number) => void;
}

export const NewRecordContext = createContext<NewRecordSignal | null>(null);
const shownSignals = new Set<number>();

/** Scrolls the record into view, then flashes it green, the same flash as a saved cell. */
export function flashRecordElement(id: string) {
  const all = [...document.querySelectorAll<HTMLElement>(`[data-shot-id="${CSS.escape(id)}"]`)];
  const element = all.find((item) => !all.some((other) => other !== item && other.contains(item)));
  if (!element) return false;
  const box = element.getBoundingClientRect();
  let scroller: HTMLElement | null = element.parentElement;
  while (scroller && !(scroller.scrollHeight > scroller.clientHeight && /auto|scroll/.test(getComputedStyle(scroller).overflowY))) scroller = scroller.parentElement;
  const view = scroller?.getBoundingClientRect() ?? { top: 0, bottom: window.innerHeight };
  const inView = box.top >= view.top && box.bottom <= view.bottom;
  if (!inView) element.scrollIntoView({ block: 'center', behavior: 'smooth' });
  window.setTimeout(
    () => {
      if (getComputedStyle(element).position === 'static') element.style.position = 'relative';
      const flash = document.createElement('span');
      flash.className = 'sgp-cell-flash absolute inset-0 rounded-[inherit]';
      flash.style.background = 'var(--sgp-color-success)';
      flash.setAttribute('aria-hidden', 'true');
      element.appendChild(flash);
      flash.addEventListener('animationend', () => flash.remove());
    },
    inView ? 0 : 450,
  );
  return true;
}

/** For views without pages (kanban): flash a new record once it is drawn. */
export function useNewRecordFlash() {
  const created = useContext(NewRecordContext);
  useEffect(() => {
    if (!created || shownSignals.has(created.n)) return;
    shownSignals.add(created.n);
    requestAnimationFrame(() => {
      if (!flashRecordElement(created.id)) created.onOffPage(null, 0);
    });
  });
}

/** Pages of records in display order. A parent and its sub-rows stay on the same page. */
export function pageRecords(records: AnyRecord[], groups: RecordGroup[], parentField?: string) {
  const ordered: AnyRecord[] = [];
  const walk = (group: RecordGroup) => {
    if (group.children.length) group.children.forEach(walk);
    else ordered.push(...group.rows);
  };
  if (groups.length) groups.forEach(walk);
  else ordered.push(...records);
  const orderedIds = new Set(ordered.map((record) => record.id));
  const childrenOf = new Map<string, AnyRecord[]>();
  if (parentField) {
    for (const record of ordered) {
      const parentId = record[parentField];
      if (typeof parentId === 'string' && orderedIds.has(parentId)) childrenOf.set(parentId, [...(childrenOf.get(parentId) ?? []), record]);
    }
  }
  const units = ordered
    .filter((record) => {
      const parentId = parentField ? record[parentField] : undefined;
      return !(typeof parentId === 'string' && orderedIds.has(parentId));
    })
    .map((record) => [record, ...(childrenOf.get(record.id) ?? [])]);
  const pages: AnyRecord[][] = [];
  let bucket: AnyRecord[] = [];
  for (const unit of units) {
    if (bucket.length && bucket.length + unit.length > PAGE_SIZE) {
      pages.push(bucket);
      bucket = [];
    }
    bucket.push(...unit);
  }
  if (bucket.length || pages.length === 0) pages.push(bucket);
  return { pages, ordered };
}

export function useRecordPage(records: AnyRecord[], groups: RecordGroup[], grouping: unknown, parentField?: string) {
  const [page, setPage] = useState(0);
  const created = useContext(NewRecordContext);
  const { pages, ordered } = pageRecords(records, groups, parentField);
  const pageCount = Math.max(1, pages.length);
  const safePage = Math.min(page, pageCount - 1);
  const pageIds = new Set((pages[safePage] ?? []).map((record) => record.id));
  // A record just added keeps the page in view; a new sort, filter, or grouping goes back to page 1.
  const recordKey = ordered
    .filter((record) => record.id !== created?.id)
    .map((record) => record.id)
    .join(',');
  useEffect(() => {
    setPage(0);
  }, [recordKey, grouping]);
  useEffect(() => {
    if (!created || shownSignals.has(created.n)) return;
    shownSignals.add(created.n);
    const index = ordered.findIndex((record) => record.id === created.id);
    if (index < 0) created.onOffPage(null, ordered.length);
    else if (pageCount === 1 || pageIds.has(created.id)) requestAnimationFrame(() => flashRecordElement(created.id));
    else created.onOffPage(index + 1, ordered.length);
  });
  const onThisPage = (rows: AnyRecord[]) => (pageCount > 1 ? rows.filter((record) => pageIds.has(record.id)) : rows);
  const groupOnPage = (group: RecordGroup): boolean =>
    pageCount === 1 || group.rows.some((record) => pageIds.has(record.id)) || group.children.some(groupOnPage);
  return { pageCount, safePage, setPage, onThisPage, groupOnPage };
}

/** Page N of M, Previous, and Next. Hidden when every record fits on one page. */
export function RecordPager({
  pageCount,
  safePage,
  setPage,
}: {
  pageCount: number;
  safePage: number;
  setPage: (page: number) => void;
}) {
  if (pageCount <= 1) return null;
  return (
    <div className="flex shrink-0 items-center justify-end gap-3 border-t border-line bg-surface px-3 py-1.5 text-sm">
      <span className="tabular-nums text-fg-muted">
        Page {safePage + 1} of {pageCount}
      </span>
      <button
        type="button"
        className="text-accent hover:underline disabled:text-fg-subtle disabled:no-underline"
        disabled={safePage === 0}
        title={safePage === 0 ? 'This is the first page.' : 'Show the previous 50 records.'}
        onClick={() => setPage(Math.max(0, safePage - 1))}
      >
        Previous
      </button>
      <button
        type="button"
        className="text-accent hover:underline disabled:text-fg-subtle disabled:no-underline"
        disabled={safePage >= pageCount - 1}
        title={safePage >= pageCount - 1 ? 'This is the last page.' : 'Show the next 50 records.'}
        onClick={() => setPage(Math.min(pageCount - 1, safePage + 1))}
      >
        Next
      </button>
    </div>
  );
}
