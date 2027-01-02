import {
  tables,
  type ConditionalFormat,
  type EffectiveField,
  type LinkDisplay,
  type GroupLevel,
  type NumberDisplay,
  type StatusDisplay,
} from '@sgp/mock-data';
import { formatNumber } from './numberDisplay';
import { useContext, useEffect, useRef, useState, type MouseEvent, type ReactNode, type RefObject } from 'react';
import { canClear, CellEditor, choiceKind, choiceOptions, choiceValue, commitField, fieldEditable, fieldEditText, type FieldChange } from './cellEdit';
import { ChoiceEditor } from './ChoiceEditor';
import { IconCellEditor } from './IconCellEditor';
import { onShotSurfaceContextMenu } from './recordActions';
import { placeholderThumb } from './color';
import { AddFieldsButton, SortArrow, trackWidth, useColumnLayout } from './columns';
import { formatClass, formatsFor, kindOf, styleCss } from './conditionalFormat';
import { calculateField, formulaText, isDateResult } from './formulaValue';
import { allGroupIds, groupingResetKey, idsAtDepth, useOpenSet } from './grouping';
import type { Direction } from './directions';
import { Icon } from './Icon';
import { HeaderSelectBox, RowTypeIcon, useRowSelection } from './selection';
import { ChoicePill, isChoiceField, listIconShown } from './StatusPill';
import { useToast } from './Toast';
import { FitList } from './FitList';
import { guardUnlink, pairFieldNote } from './connections';
import { writeLockReason, type LockState } from './recordLocks';
import { applyReverseEdit, plannedReverseWrites, reverseWrites, type ReverseWrite } from './reverseLinks';
import { isRestricted } from './hiddenFields';
import { RestrictedValue } from './Restricted';
import { EditBlockContext, LinkReadContext, type EditBlock, RESTRICTED_LINK, RESTRICTED_LINK_TITLE } from './editRules';
import { derivedNote } from './subtaskStatus';
import { foldSplitCodes, queryDescription, QueryCell, QueryExpandProvider, QuerySourceContext, SplitHeaderLabel, splitColumns, type SplitField } from './queryFields';
import { canWrap } from './wrap';
import { RecordPager, useRecordPage } from './recordPages';
import { Avatar, DEFAULT_PERSON_PARTS, PersonLink, PersonParts, personText } from './people';
import { isAvatarField, isThumbnailField } from './avatars';
import { useRecordNav } from './recordNav';
import {
  linkedName,
  linkedNameList,
  linkedTable,
  projectPermissionLinks,
  linkIdsOf,
  cellText,
  formatDate,
  todoCounts,
  type RecordGroup,
  type TablePageModel,
} from './tablePage';
import { summariesFor, summaryShowsIn, type SummaryPlace, type SummaryResult } from './summaries';
import type { AnyRecord } from './records';
import { countLabel, recordLabel } from './tableKind';
import { choiceDisplay, statusDisplaysOf, type ChoiceDisplays } from './viewDisplay';

/** Default thumbnail column width; widening the column enlarges the thumbnail, and the rows grow to keep it 16:9. */
const THUMB_COLUMN = '3.5rem';

/** Starting column widths by the kind of value; a page's saved widths win. A Description field takes the spare room. */
const TYPE_WIDTH: Partial<Record<EffectiveField['type'], string>> = {
  media: THUMB_COLUMN,
  number: '4.5rem',
  duration: '4.5rem',
  date: '7rem',
  calculated: '7.5rem',
  'multi_link': '11rem',
  query: '9rem',
  todos: '7.5rem',
  checkbox: '7.5rem',
};
function startWidth(field: EffectiveField | undefined, nameField: string) {
  if (!field) return '8rem';
  if (field.api_name === 'description') return 'minmax(14rem, 1fr)';
  if (field.api_name === nameField) return '9rem';
  if ('splitOf' in field && field.splitOf) return '18rem';
  return TYPE_WIDTH[field.type] ?? '8rem';
}
const STATUS_WIDTH: Record<StatusDisplay, string> = { long: '8.5rem', short: '5rem', icon: '4rem' };

const PREVIEW_ONLY = 'Links open from the page, not from this preview.';

export function MultiLinkCell({
  field,
  ids,
  names,
  wrap,
  linkDisplay,
  owner,
}: {
  field: EffectiveField;
  ids: string[];
  names: string[];
  wrap: boolean;
  linkDisplay?: LinkDisplay;
  /** The record that holds the links, named on the list page a count opens ("Tasks linked to 010_0010"). */
  owner: string;
}) {
  const nav = useRecordNav();
  const linkRead = useContext(LinkReadContext);
  const readable = (id: string) => {
    const linkedId = field.api_name === 'project_permissions' ? (id.split(':')[1] ?? id) : id;
    const table = field.api_name === 'project_permissions' ? 'Permission' : linkedTable(field, linkedId);
    return !table || !linkRead || linkRead(table, linkedId, field);
  };
  const [loaded, setLoaded] = useState(10);
  const order = ids
    .map((id, index) => ({ id, name: readable(id) ? (names[index] ?? id) : RESTRICTED_LINK }))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  const orderedIds = order.map((item) => item.id);
  const orderedNames = order.map((item) => item.name);
  /** What this view shows for a linked person; undefined for a record of another table. */
  const parts = (id: string) => (readable(id) && linkedTable(field, id) === 'Person' ? (linkDisplay?.person ?? DEFAULT_PERSON_PARTS) : undefined);
  const drawn = orderedIds.some((id) => parts(id)?.some((part) => part === 'avatar' || part === 'initials'));
  const textOf = (id: string, name: string) => personText(name, parts(id) ?? DEFAULT_PERSON_PARTS) ?? name;
  if (linkDisplay?.countOnly && field.type === 'multi_link') {
    if (ids.length === 0) return null;
    const noun = field.label;
    return (
      <button
        type="button"
        className="truncate text-left text-accent hover:underline"
        title={`${ids.length} linked in ${noun}: ${ids.map((id, index) => (readable(id) ? names[index] : RESTRICTED_LINK)).join(', ')}. ${nav ? 'Click to open them as a list.' : PREVIEW_ONLY}`}
        onClick={(event) => {
          event.stopPropagation();
          nav?.openLinked({ field, ids, owner });
        }}
      >
        {ids.length} {noun}
      </button>
    );
  }
  const showIcon = !!linkDisplay?.icon;
  const showLink = !!linkDisplay?.hyperlink;
  const visibleIds = wrap ? orderedIds.slice(0, loaded) : orderedIds;
  const visibleNames = wrap ? orderedNames.slice(0, loaded) : orderedNames;
  const more = wrap && orderedIds.length > loaded;
  const loadMore = more ? (
    <button
      type="button"
      className="text-accent hover:underline"
      title={`${Math.min(loaded, orderedIds.length)} of ${orderedIds.length} linked records are shown. Click to show 10 more.`}
      onClick={(event) => {
        event.stopPropagation();
        setLoaded((count) => count + 10);
      }}
    >
      {Math.min(loaded, orderedIds.length)} of {orderedIds.length}
    </button>
  ) : null;
  if (!showIcon && !showLink && !drawn) {
    return wrap ? (
      <span className="min-w-0 whitespace-normal break-words">
        {visibleIds.map((id, index) => (
          <span key={id} title={readable(id) ? undefined : RESTRICTED_LINK_TITLE}>
            {index > 0 ? ', ' : ''}
            {textOf(id, visibleNames[index] ?? id)}
          </span>
        ))}
        {loadMore && <> {loadMore}</>}
      </span>
    ) : (
      <FitList names={orderedIds.map((id, index) => textOf(id, orderedNames[index] ?? id))} title={orderedNames.includes(RESTRICTED_LINK) ? RESTRICTED_LINK_TITLE : undefined} />
    );
  }
  return (
    <span
      className={`flex min-w-0 items-center gap-x-1 ${wrap ? 'flex-wrap whitespace-normal' : 'truncate'}`}
      title={orderedNames.includes(RESTRICTED_LINK) ? RESTRICTED_LINK_TITLE : orderedNames.join(', ')}
    >
      {visibleIds.map((id, index) => {
        const name = visibleNames[index] ?? id;
        const table = tables.find((item) => item.api_name === linkedTable(field, id));
        const iconName = table?.icon ?? 'box';
        const person = parts(id);
        const shown = person ? <PersonParts personId={id} name={name} parts={person} /> : name;
        const label = !readable(id) ? (
          <span className="text-fg-subtle" title={RESTRICTED_LINK_TITLE}>
            {RESTRICTED_LINK}
          </span>
        ) : showLink ? (
          <button
            type="button"
            className="inline-flex min-w-0 text-accent hover:underline"
            title={nav ? `Open ${name} (${table?.label ?? 'linked record'}) on its own page.` : `${name}. ${PREVIEW_ONLY}`}
            onClick={(event) => {
              event.stopPropagation();
              const linkedId = field.api_name === 'project_permissions' ? (id.split(':')[1] ?? id) : id;
              const target = field.api_name === 'project_permissions' ? 'Permission' : linkedTable(field, linkedId);
              if (target) nav?.openRecord(target, linkedId);
            }}
          >
            {shown}
          </button>
        ) : (
          <span className="inline-flex min-w-0">{shown}</span>
        );
        return (
          <span key={id} className="inline-flex max-w-full items-center gap-1">
            {showIcon && (
              <span className="flex shrink-0" title={readable(id) ? `${name} is a record in ${table?.label ?? 'another table'}` : RESTRICTED_LINK_TITLE}>
                <Icon name={iconName} size={12} className="text-fg-subtle" />
              </span>
            )}
            {label}
            {index < visibleIds.length - 1 && !(person && personText(name, person) === null) && <span className="text-fg-subtle">,</span>}
          </span>
        );
      })}
      {loadMore}
    </span>
  );
}

export function RecordCell({
  field,
  shot,
  nameField,
  direction,
  statusDisplay,
  onOpenRecord,
  fields,
  wrap = false,
  linkDisplay,
}: {
  field: EffectiveField;
  shot: AnyRecord;
  /** The table's name field: it reads as the record's name, a link to its detail page. */
  nameField: string;
  direction: Direction;
  statusDisplay: ChoiceDisplays;
  onOpenRecord?: (shotId: string) => void;
  /** Other fields, so a calculated field can use their formulas too. */
  fields?: EffectiveField[];
  /** The whole value shows over several lines (a view setting for text and multi-link fields). */
  wrap?: boolean;
  /** Icon / hyperlink options for multi_link fields in this view. */
  linkDisplay?: LinkDisplay;
}) {
  if (isRestricted(shot, field.api_name)) return <RestrictedValue />;
  if (field.type === 'calculated') {
    const value = calculateField(field, shot as unknown as Record<string, unknown>, fields ?? [field]);
    if (typeof value === 'number' && field.display) return <DisplayedNumber value={value} display={field.display} />;
    const dated = isDateResult(value);
    return <span className={`tabular-nums ${wrap ? 'min-w-0 whitespace-normal break-words' : 'truncate'}`}>{dated ? formatDate(value.slice(0, 10), field.dateFormat) : formulaText(value)}</span>;
  }
  if (field.type === 'number' && field.display) {
    const raw = shot[field.api_name];
    return typeof raw === 'number' ? <DisplayedNumber value={raw} display={field.display} /> : null;
  }
  if (field.type === 'query') return <QueryCell field={field} record={shot} direction={direction} statusDisplay={statusDisplay} wrap={wrap} />;
  const name = String(shot[nameField] ?? shot.id);
  if (isAvatarField(field)) {
    return shot[field.api_name] ? <Avatar personId={shot.id} name={name} /> : <span className="text-fg-subtle" title={`${name} has no avatar, so initials show instead.`}>-</span>;
  }
  if (field.type === 'media') {
    return <span className="aspect-video w-full min-w-9 rounded-sm" style={{ background: placeholderThumb(name) }} aria-label={`${name} thumbnail`} />;
  }
  const raw = shot[field.api_name];
  if (field.type === 'icon') {
    return typeof raw === 'string' && raw ? (
      <span className="flex items-center text-fg-muted" title={`${field.label}: ${raw}`}>
        <Icon name={raw} size={15} />
      </span>
    ) : (
      <span className="text-fg-subtle" title={`No ${field.label.toLowerCase()} set`}>
        -
      </span>
    );
  }
  if (field.api_name === nameField) {
    return onOpenRecord ? (
      <RecordNameLink code={name} wrap={wrap} onOpen={() => onOpenRecord(shot.id)} />
    ) : (
      <span className={`font-medium text-accent ${wrap ? 'min-w-0 whitespace-normal break-words' : 'truncate'}`}>{name}</span>
    );
  }
  if (isChoiceField(field) && Array.isArray(raw)) {
    return (
      <span className="flex min-w-0 flex-wrap items-center gap-1">
        {raw.map((code, index) => (
          <ChoicePill key={`${String(code)}-${index}`} field={field} code={String(code ?? '')} pillStyle={direction.pillStyle} display={choiceDisplay(statusDisplay, field.api_name)} showIcon={listIconShown(field, linkDisplay)} />
        ))}
      </span>
    );
  }
  if (isChoiceField(field)) return <ChoicePill field={field} code={String(raw ?? '')} pillStyle={direction.pillStyle} display={choiceDisplay(statusDisplay, field.api_name)} showIcon={listIconShown(field, linkDisplay)} />;
  if (field.type === 'todos') return <TodoCell raw={raw} />;
  if (field.type === 'multi_link') {
    if (field.api_name === 'project_permissions') {
      const links = projectPermissionLinks(shot.id);
      return <MultiLinkCell field={field} ids={links.map((item) => item.id)} names={links.map((item) => item.name)} wrap={wrap} linkDisplay={linkDisplay} owner={name} />;
    }
    const ids = linkIdsOf(shot, field);
    return <MultiLinkCell field={field} ids={ids} names={linkedNameList(field, ids, shot)} wrap={wrap} linkDisplay={linkDisplay} owner={name} />;
  }
  if (field.type === 'link' && typeof raw === 'string' && raw && (linkDisplay?.icon || linkDisplay?.hyperlink)) {
    return <MultiLinkCell field={field} ids={[raw]} names={linkedNameList(field, [raw])} wrap={wrap} linkDisplay={linkDisplay} owner={name} />;
  }
  if (field.type === 'link' && typeof raw === 'string' && raw) {
    return <MultiLinkCell field={field} ids={[raw]} names={linkedNameList(field, [raw])} wrap={wrap} linkDisplay={linkDisplay} owner={name} />;
  }
  if (field.type === 'person' && typeof raw === 'string' && raw) return <PersonLink personId={raw} parts={linkDisplay?.person} />;
  const numeric = field.type === 'number' || field.type === 'duration' || field.type === 'date' || field.type === 'datetime';
  return (
    <span className={`${wrap ? 'min-w-0 whitespace-normal break-words' : 'truncate'} ${numeric ? 'tabular-nums' : ''}`}>
      {cellText(field, shot, statusDisplay, fields)}
    </span>
  );
}

/** A to-do list field: how many items are still open; the full list on hover. */
function TodoCell({ raw }: { raw: unknown }) {
  const items = Array.isArray(raw) ? (raw as Array<{ done?: boolean; text?: string }>) : [];
  const { open, total } = todoCounts(items);
  if (total === 0) return <span className="text-fg-subtle">-</span>;
  return (
    <span
      className={`flex items-center gap-1 text-xs tabular-nums ${open === 0 ? 'text-fg-subtle' : 'text-fg'}`}
      title={items.map((item) => `${item.done ? '[x]' : '[ ]'} ${item.text ?? ''}`).join('\n')}
    >
      <Icon name={open === 0 ? 'circle-check' : 'list-todo'} size={13} />
      {open === 0 ? 'All done' : `${open} of ${total} open`}
    </span>
  );
}

/** A formatted number. Accounting keeps the currency symbol at the left edge and the amount at the right. */
function DisplayedNumber({ value, display }: { value: number; display: NumberDisplay }) {
  const text = formatNumber(value, display);
  if (display.style === 'accounting') {
    const [symbol, ...rest] = text.split(' ');
    return (
      <span className="flex w-full justify-between gap-2 tabular-nums">
        <span>{symbol}</span>
        <span>{rest.join(' ')}</span>
      </span>
    );
  }
  return <span className="tabular-nums">{text}</span>;
}

/** One summary: its short name and value, or for a status breakdown a bar in the status colors. Hover for the working. */
export function SummaryValue({ summary, fill = false }: { summary: SummaryResult; fill?: boolean }) {
  if (summary.segments) {
    const total = summary.segments.reduce((sum, segment) => sum + segment.count, 0);
    return (
      <span
        className={`flex h-1.5 overflow-hidden rounded-full bg-line ${fill ? 'w-full' : 'w-24'}`}
        role="img"
        aria-label={summary.title}
        title={summary.title}
      >
        {summary.segments.map((segment) => (
          <span key={segment.code} className="h-full" style={{ width: `${(segment.count / Math.max(total, 1)) * 100}%`, background: segment.color }} />
        ))}
      </span>
    );
  }
  return (
    <span className={`flex items-baseline gap-1.5 ${fill ? 'min-w-0' : 'shrink-0'}`} title={summary.title}>
      {summary.short && <span className={`text-xs text-fg-subtle ${fill ? 'min-w-0 shrink-[1000] truncate' : 'shrink-0'}`}>{summary.short}</span>}
      <span className={`font-mono text-xs font-semibold tabular-nums ${fill ? 'min-w-0 truncate' : 'whitespace-nowrap'}`}>{summary.text}</span>
    </span>
  );
}

/** A single click opens the record. A second click, arriving as a double-click, cancels that and lets the cell edit. */
export function RecordNameLink({ code, onOpen, wrap = false, title }: { code: string; onOpen: () => void; wrap?: boolean; title?: string }) {
  const openTimer = useRef(0);
  return (
    <button
      className={`min-w-0 text-left font-medium text-accent hover:underline ${wrap ? 'whitespace-normal break-words' : 'truncate'}`}
      title={title}
      onClick={(event) => {
        event.stopPropagation();
        window.clearTimeout(openTimer.current);
        if (event.detail > 1) return;
        openTimer.current = window.setTimeout(onOpen, 250);
      }}
      onDoubleClick={(event) => {
        event.preventDefault();
        window.clearTimeout(openTimer.current);
      }}
    >
      {code}
    </button>
  );
}

type Flash = { tone: 'ok' | 'bad'; n: number };

/**
 * Double-click editing shared by the table, cards, kanban cards, and thumbnails: one cell at a time, Enter, Tab, or
 * clicking away saves, Escape cancels, a green or red flash shows the result, and a locked record says so on itself.
 */
export function useInlineEdit({
  rootRef,
  shots,
  lockOf,
  onEditRecord,
  onToggleLock,
  nameField,
  table,
  editBlock: editBlockOverride,
  selectedIds,
  recordType,
}: {
  /** Tab moves between cells inside this element only. */
  rootRef: RefObject<HTMLElement | null>;
  shots: AnyRecord[];
  /** The table's name field, which every cell reads as the record's name. */
  nameField: string;
  /** Table code, so Event system fields stay read-only. */
  table?: string;
  /** Records selected on this view. Two or more make a field edit apply to all of them. */
  selectedIds?: string[];
  /** The table label used in a multi-record edit header, for example "Shots". */
  recordType?: string;
  lockOf?: (shotId: string) => LockState;
  /** Absent for viewers who can only read records. */
  onEditRecord?: (shotId: string, patch: Partial<AnyRecord>) => void;
  /** Absent for viewers who cannot lock or unlock records. */
  onToggleLock?: (shotId: string) => void;
  /** Permission conditions for a surface outside the page's own table (a record's detail page). Absent: the page's. */
  editBlock?: EditBlock | null;
}) {
  // A field can show twice on one card (header and body), so the open editor is pinned to one place: its slot.
  const [editing, setEditing] = useState<{ shotId: string; api_name: string; slot: string; ids: string[] } | null>(null);
  const [flashes, setFlashes] = useState<Record<string, Flash>>({});
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({});
  const [lockedNotice, setLockedNotice] = useState<{ shotId: string; n: number; message?: string } | null>(null);
  const toast = useToast();
  const pageEditBlock = useContext(EditBlockContext);
  const allOf = useContext(QuerySourceContext)?.allOf;
  // A unique value is checked against the whole table, not just the records a search or filter leaves showing.
  const allRecordsHere = () => (table ? allOf?.(table) : undefined) ?? shots;
  const editBlock = editBlockOverride === undefined ? pageEditBlock : editBlockOverride;
  const isLocked = (shotId: string) => (lockOf?.(shotId) ?? 'open') !== 'open';
  const blockOf = (shotId: string, field: EffectiveField) => {
    const record = shots.find((shot) => shot.id === shotId);
    return record && editBlock ? editBlock(record, field) : null;
  };
  const markFlash = (key: string, tone: Flash['tone'], reason?: string) => {
    setFlashes((all) => ({ ...all, [key]: { tone, n: (all[key]?.n ?? 0) + 1 } }));
    if (tone === 'bad' && reason) {
      setRejectReasons((all) => ({ ...all, [key]: reason }));
      window.setTimeout(() => {
        setRejectReasons((all) => {
          if (all[key] !== reason) return all;
          const { [key]: _gone, ...rest } = all;
          return rest;
        });
      }, 2600);
    } else {
      setRejectReasons((all) => {
        if (!(key in all)) return all;
        const { [key]: _gone, ...rest } = all;
        return rest;
      });
    }
  };

  /** Whether a record (or one field of it) can change now; otherwise the toast says why. */
  const canChange = (shotId: string, field?: EffectiveField) => {
    if (!onEditRecord) {
      toast.show(VIEW_ONLY, 'eye');
      return false;
    }
    if (isLocked(shotId)) {
      setLockedNotice((current) => ({ shotId, n: (current?.n ?? 0) + 1 }));
      return false;
    }
    const derived = field ? derivedNote({ id: shotId }, field) : null;
    if (derived) {
      setLockedNotice((current) => ({ shotId, n: (current?.n ?? 0) + 1, message: derived }));
      return false;
    }
    const blocked = field ? blockOf(shotId, field) : null;
    if (blocked) {
      toast.show(blocked, 'lock');
      return false;
    }
    return true;
  };

  const mayChange = (shotId: string, field: EffectiveField) => {
    if (!onEditRecord || isLocked(shotId)) return false;
    if (derivedNote({ id: shotId }, field)) return false;
    if (blockOf(shotId, field)) return false;
    return fieldEditable(field, table) || field.api_name === 'locked';
  };
  const editIds = (shotId: string) => {
    if (!selectedIds || selectedIds.length < 2 || !selectedIds.includes(shotId)) return [shotId];
    return selectedIds;
  };
  const headingFor = (field: EffectiveField, ids: string[]) =>
    ids.length > 1 ? `Edit ${field.label} on the ${ids.length} selected ${recordType ?? 'records'}` : undefined;

  const startEdit = (shotId: string, field: EffectiveField, slot: string) => {
    // The lock itself stays editable on a locked record; only the system's lock is fixed.
    if (field.api_name === 'locked') {
      if (!onToggleLock) return;
      const blocked = blockOf(shotId, field);
      if (blocked) {
        toast.show(blocked, 'lock');
        return;
      }
      if (lockOf?.(shotId) === 'system') {
        setLockedNotice((current) => ({ shotId, n: (current?.n ?? 0) + 1 }));
        return;
      }
      setEditing({ shotId, api_name: field.api_name, slot, ids: [shotId] });
      return;
    }
    if (!fieldEditable(field, table) || !canChange(shotId, field)) return;
    const ids = editIds(shotId).filter((id) => id === shotId || mayChange(id, field));
    setEditing({ shotId, api_name: field.api_name, slot, ids: ids.length > 1 ? ids : [shotId] });
  };

  /** The link values an edit would write, on whichever side keeps them. */
  const linkWritesOf = (id: string, result: FieldChange): ReverseWrite[] => {
    if (!result.reverse) return table ? [{ table, id, patch: result.patch }] : [];
    const writes = reverseWrites(result.reverse.record, result.reverse.field, result.reverse.ids);
    return 'move' in writes ? [] : writes;
  };
  /** Why a lock on another record stops this edit: it would link to that record or unlink it. */
  const lockReasonOf = (id: string, result: FieldChange) =>
    writeLockReason(result.reverse ? plannedReverseWrites(result.reverse.record, result.reverse.field, result.reverse.ids) : table ? [{ table, id, patch: result.patch }] : []);
  const saveEdit = (id: string, field: EffectiveField, result: FieldChange) => {
    if (result.reverse) applyReverseEdit(result.reverse.record, result.reverse.field, result.reverse.ids);
    else onEditRecord?.(id, result.patch);
    markFlash(`${id}:${field.api_name}`, 'ok');
  };

  const finishEdit = (shot: AnyRecord, field: EffectiveField, slot: string, value: string | string[], how: 'save' | 'cancel', tab: -1 | 0 | 1) => {
    const key = `${shot.id}:${field.api_name}`;
    const cellKey = `${key}:${slot}`;
    if (how === 'cancel') {
      setEditing(null);
      return;
    }
    if (field.api_name === 'locked') {
      setEditing(null);
      if ((value === 'locked') !== isLocked(shot.id)) {
        onToggleLock?.(shot.id);
        markFlash(key, 'ok');
      }
      return;
    }
    const targets = editing?.ids?.length ? editing.ids : [shot.id];
    if (targets.length > 1) {
      let peers = allRecordsHere();
      const edits: Array<{ id: string; result: FieldChange }> = [];
      for (const id of targets) {
        const record = peers.find((item) => item.id === id);
        if (!record) continue;
        const result = commitField(field, value, record, peers, lockOf?.(id) ?? 'open', table);
        if (!result.ok) {
          markFlash(`${id}:${field.api_name}`, 'bad', result.reason);
          continue;
        }
        if (!result.changed) continue;
        const locked = lockReasonOf(id, result);
        if (locked) {
          markFlash(`${id}:${field.api_name}`, 'bad', locked);
          continue;
        }
        edits.push({ id, result });
        peers = peers.map((item) => (item.id === id ? { ...item, ...result.patch } : item));
      }
      setEditing(null);
      guardUnlink(edits.flatMap(({ id, result }) => linkWritesOf(id, result)), () => {
        for (const { id, result } of edits) saveEdit(id, field, result);
      });
      return;
    }
    const result = commitField(field, value, shot, allRecordsHere(), lockOf?.(shot.id) ?? 'open', table);
    if (!result.ok) {
      markFlash(key, 'bad', result.reason);
      setEditing(null);
      return;
    }
    const lockedLink = result.changed ? lockReasonOf(shot.id, result) : undefined;
    if (lockedLink) {
      markFlash(key, 'bad', lockedLink);
      setEditing(null);
      return;
    }
    // An edit that would unlink a connection waits for the warning's answer, so the editor closes instead of moving on.
    const asked = result.changed && !guardUnlink(linkWritesOf(shot.id, result), () => saveEdit(shot.id, field, result));
    if (tab === 0 || asked) {
      setEditing(null);
      return;
    }
    const root = rootRef.current ?? document;
    const cells = [...root.querySelectorAll<HTMLElement>('[data-edit-cell]')].filter(
      (cell) => cell.dataset.editCell === cellKey || !isLocked(cell.dataset.shotId ?? ''),
    );
    const index = cells.findIndex((cell) => cell.dataset.editCell === cellKey);
    const next = cells[index + tab];
    if (next?.dataset.shotId && next.dataset.field) setEditing({ shotId: next.dataset.shotId, api_name: next.dataset.field, slot: next.dataset.slot ?? 'cell', ids: [next.dataset.shotId] });
    else setEditing(null);
  };

  return {
    canChange,
    /**
     * For the record itself (row, card, or thumbnail caption): a double-click that lands on padding, an icon, or a
     * field that is never edited in place still says a locked record is locked. Editable cells handle their own.
     */
    onRecordDoubleClick: (shotId: string, event: MouseEvent) => {
      const target = event.target as Element;
      if (target.closest('input, textarea') || (target.closest('button, a') && !target.closest('[data-field]'))) return;
      if (onEditRecord && isLocked(shotId)) setLockedNotice((current) => ({ shotId, n: (current?.n ?? 0) + 1 }));
    },
    /** Flash a record's field, for changes made outside the editor (such as a kanban drop). */
    flash: markFlash,
    toast: toast.element,
    /** The locked notice for this record, drawn over the record itself (render it inside the record's `relative` box). */
    lockedNotice: (shotId: string, wide = false) =>
      lockedNotice?.shotId === shotId ? (
        <LockedNotice
          key={lockedNotice.n}
          wide={wide}
          system={lockOf?.(shotId) === 'system'}
          message={lockedNotice.message}
          icon={lockedNotice.message ? 'info' : undefined}
          onDone={() => setLockedNotice(null)}
        />
      ) : null,
    /** Props for an EditableCell showing this field of this record, in one place on the surface (its slot). */
    cellProps: (shot: AnyRecord, field: EffectiveField, slot = 'cell') => ({
      slot,
      nameField,
      table,
      editing: editing?.shotId === shot.id && editing.api_name === field.api_name && editing.slot === slot,
      blocked: onEditRecord && fieldEditable(field, table) && editBlock ? (editBlock(shot, field) ?? undefined) : undefined,
      derived:
        derivedNote(shot, field) ??
        pairFieldNote(table, field.api_name) ??
        (table === 'Event' && field.system ? 'Event fields are written by the system. Nobody can edit them.' : undefined),
      flash: flashes[`${shot.id}:${field.api_name}`],
      rejectReason: rejectReasons[`${shot.id}:${field.api_name}`],
      heading: editing?.shotId === shot.id && editing.api_name === field.api_name && editing.slot === slot ? headingFor(field, editing.ids) : undefined,
      onEdit: () => startEdit(shot.id, field, slot),
      onCommit: (value: string | string[], how: 'save' | 'cancel', tab: -1 | 0 | 1) => finishEdit(shot, field, slot, value, how, tab),
    }),
  };
}

/**
 * A grey film over one record with the locked message, so the answer sits on the record that was touched.
 * It fades after a moment; a click dismisses it sooner.
 */
export function LockedNotice({
  onDone,
  wide = false,
  system = false,
  message,
  icon = 'lock',
}: {
  onDone: () => void;
  wide?: boolean;
  system?: boolean;
  /** Replaces the locked message, for a value the record works out for itself. */
  message?: string;
  icon?: string;
}) {
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    const timer = window.setTimeout(() => done.current(), 2600);
    return () => window.clearTimeout(timer);
  }, []);
  return (
    <span
      role="status"
      className={`sgp-locked-notice absolute inset-0 z-20 flex items-center gap-1.5 rounded-[inherit] bg-canvas/75 px-2 text-sm font-medium text-fg ${
        wide ? 'justify-start' : 'justify-center text-center'
      }`}
      onMouseDown={(event) => event.stopPropagation()}
      onClick={(event) => {
        event.stopPropagation();
        onDone();
      }}
      onDoubleClick={(event) => event.stopPropagation()}
    >
      {/* A wide row can scroll sideways, so its message stays at the visible left edge. */}
      <span className={`flex items-center gap-1.5 ${wide ? 'sticky left-10' : ''}`}>
        <Icon name={icon} size={13} className="shrink-0" />
        {message ?? lockedMessage(system)}
      </span>
    </span>
  );
}

/** What a locked record says when someone tries to change it, and beside its fields on a detail page. */
export function lockedMessage(system: boolean) {
  return system ? 'System-locked records are read-only.' : 'Record is locked. Contact your admin to unlock it.';
}

/** The Locked field's value as text. A lock the system set reads System lock, so it is told apart from a person's. */
export function lockText(state: LockState | undefined) {
  return state === 'system' ? 'System lock' : state === 'locked' ? 'Locked' : 'Unlocked';
}

/** The Locked field's value: an icon and its text, in the same type and color as any other field. */
function LockValue({ state }: { state: LockState }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-1">
      <Icon name={state === 'open' ? 'lock-open' : 'lock'} size={13} className="shrink-0" />
      <span className="truncate">{lockText(state)}</span>
    </span>
  );
}

export function EditableCell({
  field,
  shot,
  nameField,
  direction,
  statusDisplay,
  onOpenRecord,
  fields,
  table,
  alignEnd = false,
  inline = false,
  wrap = false,
  linkDisplay,
  lock,
  children,
  slot = 'cell',
  editing,
  blocked,
  derived,
  flash,
  rejectReason,
  heading,
  onEdit,
  onCommit,
}: {
  field: EffectiveField;
  shot: AnyRecord;
  nameField: string;
  direction: Direction;
  statusDisplay: ChoiceDisplays;
  onOpenRecord?: (shotId: string) => void;
  fields?: EffectiveField[];
  /** Table code for Event read-only system fields. */
  table?: string;
  alignEnd?: boolean;
  /** Sits in a line of other values (a card header or body) instead of filling a table cell. */
  inline?: boolean;
  /** The view wraps this field: the whole value shows over several lines. */
  wrap?: boolean;
  linkDisplay?: LinkDisplay;
  /** The record's lock, shown when this is the Locked field. */
  lock?: LockState;
  /** Replaces the plain value, for example a status pill that changes with the card's width. */
  children?: ReactNode;
  /** Which place on the surface this cell is, when the same field shows more than once on a record. */
  slot?: string;
  editing: boolean;
  /** Why the viewer cannot change this value here: a condition on their permission. */
  blocked?: string;
  /** Why nobody sets this value by hand: the record works it out (a parent task's status). */
  derived?: string;
  flash?: Flash;
  /** Why the last edit was refused. Shown at once, and kept as the cell tooltip while it is up. */
  rejectReason?: string;
  /** When this edit applies to several selected records. */
  heading?: string;
  onEdit: () => void;
  onCommit: (value: string | string[], how: 'save' | 'cancel', tab: -1 | 0 | 1) => void;
}) {
  const isLock = field.api_name === 'locked';
  const editable = fieldEditable(field, table);
  const kind = isLock ? 'single' : choiceKind(field, table);
  const cellRef = useRef<HTMLSpanElement>(null);
  const options = () =>
    isLock
      ? LOCK_CHOICES
      : choiceOptions(field, shot).map((option) =>
          isChoiceField(field) ? { ...option, node: <ChoicePill field={field} code={option.id} pillStyle={direction.pillStyle} display="long" showIcon={listIconShown(field, linkDisplay)} /> } : option,
        );
  const restricted = isRestricted(shot, field.api_name);
  const value =
    restricted ? (
      <RestrictedValue />
    ) : field.api_name === 'locked' ? (
      <LockValue state={lock ?? 'open'} />
    ) : (
      children ?? (
        <RecordCell
          field={field}
          shot={shot}
          nameField={nameField}
          direction={direction}
          statusDisplay={statusDisplay}
          onOpenRecord={onOpenRecord}
          fields={fields}
          wrap={wrap}
          linkDisplay={linkDisplay}
        />
      )
    );
  return (
    <span
      ref={cellRef}
      className={`relative flex min-w-0 items-center ${inline ? 'max-w-full' : 'h-full flex-1'} ${inline && editing && !kind ? 'min-w-28' : ''} ${alignEnd ? 'justify-end text-right' : ''}`}
      data-edit-cell={editable ? `${shot.id}:${field.api_name}:${slot}` : undefined}
      data-slot={slot}
      data-shot-id={shot.id}
      data-field={field.api_name}
      title={rejectReason ?? (isLock && lock === 'system' ? 'Locked by the system. This cannot be unlocked.' : blocked ?? undefined)}
      onDoubleClick={(event) => {
        if (!editable && !isLock) return;
        event.preventDefault();
        event.stopPropagation();
        onEdit();
      }}
    >
      {editing && kind ? (
        <>
          {value}
          <ChoiceEditor
            anchorRef={cellRef}
            options={options()}
            value={isLock ? [lock && lock !== 'open' ? 'locked' : 'open'] : choiceValue(field, shot)}
            multiple={kind === 'multi'}
            chip={field.type === 'link' || field.type === 'person'}
            canRemove={kind === 'multi' || canClear(field)}
            heading={heading}
            onCommit={onCommit}
          />
        </>
      ) : editing && field.type === 'icon' ? (
        <>
          {value}
          <IconCellEditor anchorRef={cellRef} value={String(shot[field.api_name] ?? '')} heading={heading} onCommit={onCommit} />
        </>
      ) : editing ? (
        <CellEditor value={fieldEditText(field, shot)} numeric={field.type === 'number'} date={field.type === 'date'} heading={heading} onCommit={onCommit} />
      ) : (
        value
      )}
      {derived && !editing && !restricted && <span className="absolute inset-0" title={derived} aria-label={derived} />}
      {flash && (
        <span
          key={flash.n}
          aria-hidden
          className="sgp-cell-flash absolute inset-0"
          style={{ background: flash.tone === 'ok' ? 'var(--sgp-color-success)' : 'var(--sgp-color-danger)' }}
        />
      )}
      {rejectReason ? (
        <span
          role="tooltip"
          className="absolute left-0 top-full z-20 mt-1 whitespace-nowrap rounded-md border border-line-strong bg-surface-raised px-2 py-1 text-xs text-fg"
          style={{ boxShadow: 'var(--sgp-shadow-overlay)' }}
        >
          {rejectReason}
        </span>
      ) : null}
    </span>
  );
}

export const VIEW_ONLY = 'You can view these records but not edit them.';

/** The Locked field's pick list: a double-click opens it, so a stray click never changes a lock. */
const LOCK_CHOICES = [
  { id: 'locked', label: 'Locked', node: <LockValue state="locked" /> },
  { id: 'open', label: 'Unlocked', node: <LockValue state="open" /> },
];

export function TableGrid({
  direction,
  statusDisplay: statusDisplayOverride,
  onColumnContextMenu,
  onOpenRecord,
  model,
  columnOrder,
  columnWidths = {},
  onColumnOrder,
  onColumnWidth,
  formats = [],
  recordActions,
  lockOf,
  onToggleLock,
  onEditRecord,
  sort = [],
  wrapFields = [],
  linkDisplay,
  onSortColumn,
  onAddFields,
}: {
  direction: Direction;
  statusDisplay?: ChoiceDisplays;
  onColumnContextMenu?: (event: MouseEvent, field: EffectiveField) => void;
  onOpenRecord?: (shotId: string) => void;
  model: TablePageModel;
  /** Column codes in display order; defaults to the saved page's order. */
  columnOrder?: string[];
  columnWidths?: Record<string, number>;
  onColumnOrder?: (order: string[]) => void;
  onColumnWidth?: (code: string, width: number, pinned: Record<string, number>) => void;
  /** The page's conditional formats, in order. */
  formats?: ConditionalFormat[];
  recordActions?: { onRecords: (event: MouseEvent, shots: AnyRecord[]) => void; onBlank: (event: MouseEvent) => void };
  lockOf?: (shotId: string) => 'open' | 'locked' | 'system';
  /** Absent when the viewer cannot change locks. A system lock never toggles. */
  onToggleLock?: (shotId: string) => void;
  /** Absent when the viewer can only read records; double-clicking then explains why nothing opens. */
  onEditRecord?: (shotId: string, patch: Partial<AnyRecord>) => void;
  /** The page sort; the header shows an arrow (and its level when there are several). */
  sort?: GroupLevel[];
  /** Text and multi-link fields this table view wraps. */
  wrapFields?: string[];
  /** Icon / hyperlink options per multi_link field in this view. */
  linkDisplay?: Record<string, LinkDisplay>;
  /** A click on a column header: sort by it, or reverse it. */
  onSortColumn?: (code: string) => void;
  /** The eye after the last header: opens Configure > Display for the Table view. */
  onAddFields?: () => void;
}) {
  const { settings, groups, allRecords } = model;
  const tableRef = useRef<HTMLDivElement>(null);
  const selection = useRowSelection(allRecords.map((s) => s.id));
  const edit = useInlineEdit({
    rootRef: tableRef,
    shots: allRecords,
    nameField: model.kind.nameField,
    table: model.kind.table,
    lockOf,
    onEditRecord,
    onToggleLock,
    selectedIds: allRecords.filter((shot) => selection.isSelected(shot.id)).map((shot) => shot.id),
    recordType: model.kind.label,
  });
  const querySource = useContext(QuerySourceContext) ?? { table: model.kind.table, projectId: model.projectId };
  const columns: SplitField[] = (columnOrder ? columnOrder.map(model.fieldByCode).filter((f): f is EffectiveField => !!f) : model.columns).flatMap((field) =>
    splitColumns(field, querySource, allRecords),
  );
  const statusDisplay = statusDisplayOverride ?? statusDisplaysOf(settings);
  const fieldOf = (code: string) => columns.find((c) => c.api_name === code);
  const widthOf = (code: string) =>
    trackWidth(columnWidths, code, isChoiceField(fieldOf(code)) ? STATUS_WIDTH[choiceDisplay(statusDisplay, code)] : startWidth(fieldOf(code), model.kind.nameField));
  const layout = useColumnLayout({
    tableRef,
    order: columns.map((c) => c.api_name),
    onOrder: onColumnOrder ? (order) => onColumnOrder(foldSplitCodes(order)) : undefined,
    onWidth: onColumnWidth,
    flexible: columns.filter((c) => widthOf(c.api_name).includes('fr')).map((c) => c.api_name),
  });
  const template = `1.75rem ${columns.map((c) => widthOf(c.api_name)).join(' ')}${onAddFields ? ' 2rem' : ''}`;
  // A split query field's columns sit under one header row that names the query field once, across its neighbors.
  const splitRuns: Array<{ key: string; parent: string; start: number; span: number; label: string; field?: EffectiveField }> = [];
  columns.forEach((col, index) => {
    const parent = col.splitOf?.api_name;
    if (!parent || !col.splitOf) return;
    const last = splitRuns[splitRuns.length - 1];
    if (last && last.parent === parent && last.start + last.span === index + 2) last.span += 1;
    else splitRuns.push({ key: `${parent}:${index}`, parent, start: index + 2, span: 1, label: col.splitOf.label, field: model.fieldByCode(parent) });
  });
  const headerRows = splitRuns.length > 0 ? 2 : 1;
  const thumbColumn = columns.find(isThumbnailField);
  const thumbTrack = thumbColumn ? trackWidth(columnWidths, thumbColumn.api_name, THUMB_COLUMN) : '0px';
  // Cells have 0.5rem padding on each side; the thumbnail fills the rest at 16:9 with 2px above and below.
  const baseRowHeight = `max(var(--sgp-row-compact), calc((${thumbTrack} - 1rem) * 9 / 16 + 4px))`;
  // A wrapping column lets a row grow past one line; otherwise every row keeps the same height.
  const wrapped = (col: EffectiveField) => canWrap(col) && wrapFields.includes(col.api_name);
  // Query cells open their linked records in place, so those rows can grow too.
  const wraps = columns.some((col) => wrapped(col) || col.type === 'query');
  const recordRowHeight = wraps ? { minHeight: baseRowHeight } : { height: baseRowHeight };
  const cellLine = direction.gridLines === 'full' ? 'border-r border-line' : '';
  const headerText = direction.headerCase === 'upper' ? 'text-xs uppercase tracking-wide' : 'text-sm';
  /** Numbers, and calculated fields that give a number, sit on the right, header and cells alike. */
  const numeric = (code: string) => {
    const field = model.fieldByCode(code) ?? model.fields.find((item) => item.api_name === code);
    return kindOf(field, model.fields) === 'number';
  };
  const align = (code: string) => (numeric(code) ? 'justify-end text-right' : '');
  /** Sub-rows sit under a parent shown on this page; the parent link alone does not indent a row whose parent is filtered out. */
  const parentField = model.kind.parentField;
  const recordIds = new Set(allRecords.map((record) => record.id));
  const rowHeight = { height: 'var(--sgp-row-compact)' };

  /** The Total row and group rows each lay out around the summaries that show in them. */
  const rowLayout = (place: SummaryPlace) => {
    const first = columns.findIndex((c) => summaryShowsIn(model, c.api_name, place));
    return {
      place,
      any: first >= 0,
      labelSpan: 1 + (first >= 0 ? first : columns.length),
      trailing: first >= 0 ? columns.slice(first) : [],
      // A summary in the first three columns leaves no room for the row's name, so the name gets a line of its own above them.
      stacked: first >= 0 && first <= 2,
    };
  };
  const totalLayout = rowLayout('total');
  const groupLayout = rowLayout('groups');
  const twoLines = { gridTemplateRows: 'var(--sgp-row-compact) var(--sgp-row-compact)' };

  const summaryCells = (rows: AnyRecord[], layout: ReturnType<typeof rowLayout>) => {
    const summaries = summariesFor(model, rows, layout.place);
    return layout.trailing.map((col) => {
      const summary = summaries.find((s) => s.field.api_name === col.api_name);
      return (
        <span key={col.api_name} className={`flex h-full min-w-0 items-center overflow-hidden px-2 ${cellLine} ${align(col.api_name)}`}>
          {summary && <SummaryValue summary={summary} fill />}
        </span>
      );
    });
  };

  const [openGroups, toggleGroup] = useOpenSet(allGroupIds(groups), groupingResetKey(model.grouping));
  const { pageCount, safePage, setPage, onThisPage, groupOnPage } = useRecordPage(allRecords, groups, model.grouping, model.kind.parentField);
  const linkRead = useContext(LinkReadContext);
  const cannotRead = (id: string) => !!linkRead && !!model.kind.table && !linkRead(model.kind.table, id);
  let rowIndex = 0;

  return (
    <QueryExpandProvider recordIds={allRecords.map((record) => record.id)}>
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
    <div
      className="min-w-0 flex-1 overflow-auto bg-surface"
      data-record-surface
      {...selection.containerProps}
      onContextMenu={recordActions ? (event) => onShotSurfaceContextMenu(event, allRecords, selection.isSelected, recordActions) : undefined}
    >
      <div ref={tableRef} className="relative min-w-max" role="table" aria-label={model.kind.label}>
        {layout.overlay}
        {splitRuns.length > 0 && (
          <div
            className={`sticky top-0 z-20 grid items-center border-b border-line bg-surface-sunken font-medium text-fg-muted ${headerText}`}
            style={{ gridTemplateColumns: template, ...rowHeight }}
            role="row"
            data-block
          >
            {splitRuns.map((run) => (
              <span
                key={run.key}
                role="columnheader"
                aria-colspan={run.span}
                aria-label={run.label}
                data-split-group={run.parent}
                className="relative flex h-full min-w-0 items-center gap-1 border-x border-line px-2"
                style={{ gridColumn: `${run.start} / span ${run.span}` }}
                title={`${run.label}. Query field, split into one column for each value. Drag the right edge to resize every column in this group. ${run.field ? queryDescription(run.field, querySource) : ''} Right-click for options.`}
                onContextMenu={(event) => {
                  if (!onColumnContextMenu || !run.field) return;
                  event.preventDefault();
                  onColumnContextMenu(event, run.field);
                }}
              >
                <span title="Query field" className="flex shrink-0">
                  <Icon name="sigma" size={12} className="text-fg-subtle" />
                </span>
                <span className="truncate">{run.label}</span>
                {layout.groupHandle(
                  run.label,
                  columns.slice(run.start - 2, run.start - 2 + run.span).map((col) => col.api_name),
                  run.parent,
                )}
              </span>
            ))}
          </div>
        )}
        <div
          className={`sticky z-20 grid items-center border-b border-line-strong bg-surface-sunken font-medium text-fg-muted ${headerText}`}
          style={{ gridTemplateColumns: template, top: splitRuns.length > 0 ? 'var(--sgp-row-compact)' : 0, ...rowHeight }}
          role="row"
          data-block
        >
          <span className={`flex h-full items-center justify-center ${cellLine}`}>
            <HeaderSelectBox state={selection.header} onClick={selection.onHeaderClick} count={selection.count} />
          </span>
          {columns.map((col) => (
            <span
              key={col.api_name}
              {...layout.headerProps(col.api_name, col.label, col.type === 'media' ? undefined : onSortColumn)}
              className={`relative flex h-full min-w-0 cursor-grab items-center gap-1 px-2 hover:bg-row-hover ${cellLine} ${align(col.api_name)} ${
                layout.movingCode === col.api_name ? 'opacity-50' : ''
              }`}
              role="columnheader"
              aria-label={col.label}
              title={`${col.label}. ${col.type === 'calculated' ? 'Calculated field. ' : ''}${
                col.type === 'query' ? `Query field. ${queryDescription(col, querySource)} ${col.query?.show.kind === 'summary' && col.query.show.summary === 'breakdown' ? 'Sorting uses the share at the furthest status. ' : ''}` : ''
              }${
                onSortColumn && col.type !== 'media'
                  ? col.type === 'query' && col.query?.show.kind === 'summary' && col.query.show.summary === 'breakdown'
                    ? 'Click to sort by how far along the status bar is (empty first when ascending). Drag'
                    : 'Click to sort (empty first when ascending, last when descending). Drag'
                  : 'Drag'
              } to move, right-click for options`}
              onContextMenu={(event) => {
                if (!onColumnContextMenu) return;
                event.preventDefault();
                onColumnContextMenu(event, col);
              }}
            >
              {col.type === 'calculated' && <Icon name="square-function" size={12} className="shrink-0 text-fg-subtle" />}
              {col.type === 'query' && !col.splitOf && (
                <span title="Query field" className="flex shrink-0">
                  <Icon name="sigma" size={12} className="text-fg-subtle" />
                </span>
              )}
              {col.type === 'media' ? (
                <Icon name="image" size={13} className="mx-auto shrink-0 text-fg-subtle" />
              ) : col.splitOf ? (
                <SplitHeaderLabel splitOf={col.splitOf} direction={direction} />
              ) : (
                <span className="truncate">{col.label}</span>
              )}
              <SortArrow sort={sort} code={col.api_name} />
              {layout.handle(col.api_name, col.label)}
            </span>
          ))}
          {onAddFields && (
            <span className="flex h-full items-center justify-center">
              <AddFieldsButton onClick={onAddFields} />
            </span>
          )}
        </div>

        {totalLayout.any && (
          <div
            className="sticky z-10 grid items-center border-b border-line-strong bg-surface-sunken text-sm"
            style={{ gridTemplateColumns: template, top: `calc(var(--sgp-row-compact) * ${headerRows})`, ...(totalLayout.stacked ? twoLines : rowHeight) }}
            aria-label="Totals"
            data-block
          >
            <span
              className="flex h-full min-w-0 items-center gap-2 overflow-hidden px-2 font-semibold whitespace-nowrap"
              style={{ gridColumn: totalLayout.stacked ? '1 / -1' : `1 / span ${totalLayout.labelSpan}` }}
            >
              Total
              <span className="text-xs font-normal text-fg-subtle">{countLabel(model.kind, allRecords.length)} on all pages</span>
            </span>
            {totalLayout.stacked && <span style={{ gridColumn: `1 / span ${totalLayout.labelSpan}` }} />}
            {summaryCells(allRecords, totalLayout)}
          </div>
        )}

        {(groups.length === 0 ? [{ id: 'all', label: '', detail: '', depth: 0, rows: allRecords, children: [] } satisfies RecordGroup] : groups.filter((group) => pageCount === 1 || groupOnPage(group))).map(function renderGroup(group) {
          const open = group.id === 'all' || openGroups.has(group.id);
          const shotRow = (shot: (typeof allRecords)[number]) => {
              const selected = selection.isSelected(shot.id);
              const parentId = parentField ? shot[parentField] : undefined;
              const sub = typeof parentId === 'string' && recordIds.has(parentId);
              const zebra = direction.zebra && rowIndex++ % 2 === 1;
              const format = formatsFor(formats, shot as unknown as Record<string, unknown>, model.fields);
              return (
                <div
                  key={shot.id}
                  role="row"
                  aria-selected={selected}
                  data-shot-id={shot.id}
                  onClick={(event) => selection.onRowClick(shot.id, event)}
                  onDoubleClick={(event) => edit.onRecordDoubleClick(shot.id, event)}
                  onMouseDown={selection.onRowMouseDown}
                  {...selection.itemProps(shot.id)}
                  className={`relative grid cursor-default ${wraps ? 'items-stretch' : 'items-center'} border-b border-line text-md ${
                    selected ? 'bg-row-selected' : zebra ? 'bg-row-alt hover:bg-row-hover' : 'hover:bg-row-hover'
                  } ${formatClass(format.row)}`}
                  style={{ gridTemplateColumns: template, ...recordRowHeight, ...styleCss(format.row) }}
                >
                  <span className={`flex h-full items-center justify-center ${cellLine}`}>
                    <RowTypeIcon icon={model.kind.icon} selected={selected} label={cannotRead(shot.id) ? RESTRICTED_LINK : recordLabel(model.kind, shot)} />
                  </span>
                  {edit.lockedNotice(shot.id, true)}
                  {columns.map((col) => (
                    <span
                      key={col.api_name}
                      data-col={col.api_name}
                      className={`flex h-full min-w-0 items-center overflow-hidden px-2 ${wrapped(col) ? 'py-1' : ''} ${cellLine} ${align(col.api_name)} ${formatClass(format.cells[col.api_name])}`}
                      style={styleCss(format.cells[col.api_name])}
                      role="cell"
                    >
                      {sub && col.api_name === model.kind.nameField && (
                        <span className="flex shrink-0 items-center pr-1 text-fg-subtle" title={`A sub-row of ${linkedName(model.fieldByCode(parentField!) ?? col, String(parentId))}`}>
                          <Icon name="corner-down-right" size={12} />
                        </span>
                      )}
                      {cannotRead(shot.id) ? (
                        col.api_name === model.kind.nameField ? (
                          <span className="text-fg-subtle" title={RESTRICTED_LINK_TITLE}>
                            {RESTRICTED_LINK}
                          </span>
                        ) : null
                      ) : (
                      <EditableCell
                        field={col}
                        shot={shot}
                        direction={direction}
                        statusDisplay={statusDisplay}
                        onOpenRecord={onOpenRecord}
                        fields={model.fields}
                        alignEnd={numeric(col.api_name)}
                        wrap={wrapped(col)}
                        linkDisplay={linkDisplay?.[col.api_name]}
                        lock={lockOf?.(shot.id)}
                        {...edit.cellProps(shot, col)}
                      />
                      )}
                    </span>
                  ))}
                </div>
              );
            };
          return (
          <div key={group.id} role="rowgroup">
            {group.id !== 'all' && (
            <div
              className="grid items-center border-b border-line bg-surface-raised text-sm"
              style={{
                gridTemplateColumns: template,
                ...(groupLayout.stacked ? twoLines : rowHeight),
              }}
              data-block
            >
              <span
                className="flex h-full min-w-0 items-center gap-2 overflow-hidden px-2 whitespace-nowrap"
                style={{ gridColumn: groupLayout.stacked || !groupLayout.any ? '1 / -1' : `1 / span ${groupLayout.labelSpan}`, paddingLeft: `${0.5 + group.depth * 0.875}rem` }}
                title={`${group.label}${group.detail ? ` ${group.detail}` : ''}, ${countLabel(model.kind, group.rows.length)}`}
              >
                <button
                  className="flex size-5 shrink-0 items-center justify-center rounded-sm text-fg-subtle hover:bg-row-hover hover:text-fg"
                  aria-label={open ? `Collapse ${group.label}` : `Expand ${group.label}`}
                  aria-expanded={open}
                  title="Collapse or expand. Cmd+click to collapse or expand every group at this level."
                  onClick={(event) => toggleGroup(group.id, event, idsAtDepth(groups, group.depth))}
                >
                  <Icon name={open ? 'chevron-down' : 'chevron-right'} size={12} />
                </button>
                <span className="shrink-0 font-semibold">{group.label}</span>
                {group.detail && <span className="min-w-0 truncate text-fg-muted">{group.detail}</span>}
                <span className="shrink-0 text-xs text-fg-subtle">{countLabel(model.kind, group.rows.length)}</span>
              </span>
              {groupLayout.stacked && <span style={{ gridColumn: `1 / span ${groupLayout.labelSpan}` }} />}
              {groupLayout.any && summaryCells(group.rows, groupLayout)}
            </div>
            )}
            {open && (group.children.length > 0 ? group.children.filter((child) => pageCount === 1 || groupOnPage(child)).map(renderGroup) : onThisPage(group.rows).map(shotRow))}
          </div>
          );
        })}
      </div>
    </div>
      <RecordPager pageCount={pageCount} safePage={safePage} setPage={setPage} />
      {edit.toast}
    </div>
    </QueryExpandProvider>
  );
}
