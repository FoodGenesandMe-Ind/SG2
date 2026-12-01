import { resolveTableConfig, type GroupLevel } from '@sgp/mock-data';
import { useRef, useState } from 'react';

export interface GroupBucket {
  key: string;
  label: string;
  detail: string;
  sort: number | string;
}

export interface DataGroup<T> {
  id: string;
  label: string;
  detail: string;
  depth: number;
  rows: T[];
  children: DataGroup<T>[];
}

const NOT_GROUPABLE = new Set(['media', 'multi-entity', 'todos']);

export function isGroupable(type: string) {
  return !NOT_GROUPABLE.has(type);
}

/** A page's grouping is its saved query's, whatever the table. */
export function groupingFromQuery(query: { table: string; groupBy?: string; grouping?: GroupLevel[] }): GroupLevel[] {
  if (query.grouping?.length) return query.grouping;
  return query.groupBy ? [{ field: query.groupBy, direction: 'asc' }] : [];
}

export function groupingLabel(levels: GroupLevel[] | undefined, labelOf: (field: string) => string) {
  return (levels ?? []).map((level) => labelOf(level.field)).join(', ');
}

/** Stable key for expand/collapse state: grouping fields only, not which groups currently have rows. */
export function groupingResetKey(levels: GroupLevel[] | undefined) {
  return (levels ?? []).map((level) => `${level.field}:${level.direction}`).join('\n') || 'flat';
}

const NOT_TASK_GROUPS = new Set(['id', 'projectId', 'parentTaskId', 'createdAt', 'createdById', 'updatedAt', 'updatedById']);

/** Fields a gantt of tasks can group by: the Task table's own groupable fields. `linkLabel` names the record the tasks belong to. */
export function taskGroupFields(linkLabel: string, projectId: string | null) {
  return (resolveTableConfig('Task', projectId)?.fields ?? [])
    .filter((field) => !field.hidden && isGroupable(field.type) && !NOT_TASK_GROUPS.has(field.code))
    .map((field) => ({ code: field.code, label: field.code === 'entityId' ? linkLabel : field.label }));
}

function compare(a: number | string, b: number | string) {
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a).localeCompare(String(b), undefined, { numeric: true });
}

/** Drop groups (and nested children) that have no records. Empty groups are never shown. */
export function omitEmptyGroups<T>(groups: DataGroup<T>[]): DataGroup<T>[] {
  return groups
    .map((group) => ({ ...group, children: omitEmptyGroups(group.children) }))
    .filter((group) => group.rows.length > 0);
}

/** Stack records by each level in order. Empty levels mean no groups. A blank value is its own group, named None, and sorts last when ascending. Groups with no records are omitted. */
export function groupByLevels<T>(
  items: T[],
  levels: GroupLevel[],
  valueOf: (item: T, field: string) => GroupBucket,
  parentId = '',
  depth = 0,
): DataGroup<T>[] {
  if (levels.length === 0) return [];
  const [level, ...rest] = levels;
  const map = new Map<string, { bucket: GroupBucket; items: T[] }>();
  for (const item of items) {
    const bucket = valueOf(item, level.field);
    const existing = map.get(bucket.key);
    if (existing) existing.items.push(item);
    else map.set(bucket.key, { bucket, items: [item] });
  }
  const sorted = [...map.values()].sort((a, b) => compare(a.bucket.sort, b.bucket.sort) || a.bucket.label.localeCompare(b.bucket.label));
  if (level.direction === 'desc') sorted.reverse();
  return omitEmptyGroups(
    sorted.map(({ bucket, items: rows }) => {
      const id = `${parentId}${level.field}:${bucket.key}`;
      return {
        id,
        label: bucket.label,
        detail: bucket.detail,
        depth,
        rows,
        children: groupByLevels(rows, rest, valueOf, `${id}/`, depth + 1),
      };
    }),
  );
}

export function allGroupIds<T>(groups: DataGroup<T>[]): string[] {
  return groups.flatMap((group) => [group.id, ...allGroupIds(group.children)]);
}

/** Every group at one depth, including groups under a collapsed parent. */
export function idsAtDepth<T>(groups: DataGroup<T>[], depth: number): string[] {
  const ids: string[] = [];
  const walk = (list: DataGroup<T>[], at: number) => {
    for (const group of list) {
      if (at === depth) ids.push(group.id);
      else walk(group.children, at + 1);
    }
  };
  walk(groups, 0);
  return ids;
}

/**
 * Open ids for groups or cards. Resets only when resetKey changes (e.g. grouping fields),
 * so filtering the page does not wipe expand/collapse. Newly seen default-open ids are adopted
 * without clearing ids the user already toggled.
 */
export function useOpenSet(defaultOpenIds: string[], resetKey: string) {
  const [open, setOpen] = useState(() => new Set(defaultOpenIds));
  const prevKey = useRef(resetKey);
  const seenDefaults = useRef(new Set(defaultOpenIds));
  if (prevKey.current !== resetKey) {
    prevKey.current = resetKey;
    seenDefaults.current = new Set(defaultOpenIds);
    setOpen(new Set(defaultOpenIds));
  } else {
    const fresh = defaultOpenIds.filter((id) => !seenDefaults.current.has(id));
    if (fresh.length > 0) {
      for (const id of fresh) seenDefaults.current.add(id);
      setOpen((current) => {
        const next = new Set(current);
        for (const id of fresh) next.add(id);
        return next;
      });
    }
  }
  const toggle = (id: string, event?: { metaKey: boolean; ctrlKey: boolean }, allIds?: string[]) => {
    if (event && (event.metaKey || event.ctrlKey) && allIds) {
      setOpen((current) => (allIds.every((item) => current.has(item)) ? new Set([...current].filter((item) => !allIds.includes(item))) : new Set([...current, ...allIds])));
      return;
    }
    setOpen((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  return [open, toggle] as const;
}
