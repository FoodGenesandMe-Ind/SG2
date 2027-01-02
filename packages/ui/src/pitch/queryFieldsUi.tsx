import { choiceOptions, resolveTableConfig, type EffectiveField, type QueryDef, type QueryShow, type SummaryKind } from '@sgp/mock-data';
import { createContext, useContext, useMemo, useState, type MouseEvent, type ReactNode } from 'react';
import { placeholderThumb } from './color';
import type { Direction } from './directions';
import { FilterGroupsEditor } from './filterEditor';
import { mentionsThisRecord } from './filterMatch';
import { fieldTypeLabel } from './fieldTypeLabel';
import { HopSelect } from './hopPicker';
import { Icon } from './Icon';
import { LinkReadContext, RESTRICTED_LINK, RESTRICTED_LINK_TITLE } from './editRules';
import { isRestricted } from './hiddenFields';
import { Avatar, PersonLink } from './people';
import { isAvatarField } from './avatars';
import { RestrictedValue } from './Restricted';
import {
  defaultQuery,
  evaluateQuery,
  fieldsFor,
  foldSplitCodes,
  queryableTableCodes,
  queryDescription,
  queryFromTab,
  querySortValue,
  splitColumns,
  splitParent,
  summaryKinds,
  thisRecordLabel,
  linkBack,
  type SplitField,
} from './queryEngine';
import { relatedField, withRelatedValues } from './relatedFields';
import { nameKey, recordName, recordNameLabel, type AnyRecord } from './records';
import { FitList } from './FitList';
import { ChoicePill, isChoiceField, StatusPill } from './StatusPill';
import type { SummaryResult } from './summaries';
import { singularLabel } from './tableKind';
import { cellText } from './tablePage';
import { choiceDisplay, type ChoiceDisplays } from './viewDisplay';

/**
 * Where query fields read linked records: the page's table, records with this session's edits, and how to open one.
 * Without a provider, the shipped records are used and links do not open.
 */
export interface QuerySource {
  table: string;
  projectId: string | null;
  records?: (table: string) => AnyRecord[];
  /** Every record of a table, whatever this page's filters and search show. Unique values are checked against these. */
  allOf?: (table: string) => AnyRecord[];
  fieldsOf?: (table: string) => EffectiveField[] | undefined;
  onOpen?: (table: string, id: string) => void;
}

export const QuerySourceContext = createContext<QuerySource | null>(null);

/** Open/closed overrides for query cells in one view. Cmd+click opens or closes every cell in that column. */
type QueryExpandApi = {
  recordIds: string[];
  isOpen: (fieldCode: string, record_id: string, fallback: boolean) => boolean;
  toggle: (fieldCode: string, record_id: string, fallback: boolean, event: { metaKey: boolean; ctrlKey: boolean }) => void;
};

const QueryExpandContext = createContext<QueryExpandApi | null>(null);

export function QueryExpandProvider({ recordIds, children }: { recordIds: string[]; children: ReactNode }) {
  const [overrides, setOverrides] = useState(() => new Map<string, boolean>());
  const idsKey = recordIds.join('\0');
  const api = useMemo<QueryExpandApi>(() => {
    const ids = idsKey ? idsKey.split('\0') : [];
    const keyOf = (fieldCode: string, record_id: string) => `${fieldCode}\0${record_id}`;
    return {
      recordIds: ids,
      isOpen: (fieldCode, record_id, fallback) => {
        const key = keyOf(fieldCode, record_id);
        return overrides.has(key) ? overrides.get(key)! : fallback;
      },
      toggle: (fieldCode, record_id, fallback, event) => {
        setOverrides((current) => {
          const next = new Map(current);
          const openOf = (id: string) => {
            const key = keyOf(fieldCode, id);
            return next.has(key) ? next.get(key)! : fallback;
          };
          if (event.metaKey || event.ctrlKey) {
            const open = !ids.every(openOf);
            for (const id of ids) next.set(keyOf(fieldCode, id), open);
            return next;
          }
          const key = keyOf(fieldCode, record_id);
          next.set(key, !openOf(record_id));
          return next;
        });
      },
    };
  }, [idsKey, overrides]);
  return <QueryExpandContext.Provider value={api}>{children}</QueryExpandContext.Provider>;
}

export {
  defaultQuery,
  foldSplitCodes,
  queryDescription,
  querySortValue,
  splitColumns,
  splitParent,
  type SplitField,
};

function useQuerySource(table?: string): QuerySource | null {
  const context = useContext(QuerySourceContext);
  if (!table) return context;
  return { ...(context ?? { projectId: null }), table };
}

function QueryDetailRow({
  table,
  row,
  fields,
  shown,
  direction,
  statusDisplay,
  projectId = null,
  onOpen,
}: {
  table: string;
  row: AnyRecord;
  fields: EffectiveField[];
  shown: string[];
  direction: Direction;
  statusDisplay: ChoiceDisplays;
  projectId?: string | null;
  onOpen?: (table: string, id: string) => void;
}) {
  const linkRead = useContext(LinkReadContext);
  if (linkRead && !linkRead(table, row.id)) {
    return (
      <li className="flex min-w-0 items-center gap-2 text-sm">
        <span className="text-fg-subtle" title={RESTRICTED_LINK_TITLE}>
          {RESTRICTED_LINK}
        </span>
      </li>
    );
  }
  const name = recordName(table, row);
  return (
    <li className="flex min-w-0 items-center gap-2 text-sm">
      {onOpen ? (
        <button
          className="min-w-0 truncate text-left text-accent hover:underline"
          title={`Open ${name}`}
          onClick={(event) => {
            event.stopPropagation();
            onOpen(table, row.id);
          }}
        >
          {name}
        </button>
      ) : (
        <span className="min-w-0 truncate">{name}</span>
      )}
      {shown.map((code) => {
        // A field reached through a link (assigned_to.email) is read from the linked record.
        const def = code.includes('.') ? relatedField(code, fields, projectId) : fields.find((item) => item.api_name === code);
        if (!def) return null;
        const record = def.related ? withRelatedValues(row, [def]) : row;
        if (isRestricted(record, code)) return <RestrictedValue key={code} />;
        const raw = record[code];
        if (!Array.isArray(raw) && isChoiceField(def)) return <ChoicePill key={code} field={def} code={String(raw ?? '')} pillStyle={direction.pillStyle} display={choiceDisplay(statusDisplay, code)} />;
        if (def.type === 'person' && typeof raw === 'string' && raw) return <PersonLink key={code} personId={raw} />;
        const text = cellText(def, record, statusDisplay, fields);
        return text ? (
          <span key={code} className="shrink-0 truncate text-fg-muted" title={`${def.label}: ${text}`}>
            {text}
          </span>
        ) : null;
      })}
    </li>
  );
}

function SummaryFace({ summary, rows }: { summary: SummaryResult | null; rows: AnyRecord[] }) {
  if (summary?.segments) {
    return (
      <span className="flex h-1.5 w-full min-w-10 overflow-hidden rounded-full bg-line" role="img" aria-label={summary.title || 'No records'}>
        {summary.segments.map((segment) => (
          <span key={segment.code} className="h-full" style={{ width: `${(segment.count / Math.max(rows.length, 1)) * 100}%`, background: segment.color }} title={`${segment.label}: ${segment.count}`} />
        ))}
      </span>
    );
  }
  return <span className="truncate font-mono text-xs font-semibold tabular-nums">{summary?.text ?? String(rows.length)}</span>;
}

function QueryList({
  rows,
  table,
  fields,
  shown,
  direction,
  statusDisplay,
  projectId,
  onOpen,
  wrap,
  noun,
  excludes,
}: {
  rows: AnyRecord[];
  table: string;
  fields: EffectiveField[];
  shown: string[];
  direction: Direction;
  statusDisplay: ChoiceDisplays;
  projectId?: string | null;
  onOpen?: (table: string, id: string) => void;
  wrap: boolean;
  noun: string;
  /** What the viewer cannot read, in words, or empty. */
  excludes: string;
}) {
  const [loaded, setLoaded] = useState(10);
  const nameOf = (row: AnyRecord) => recordName(table, row);
  const ordered = [...rows].sort((a, b) => nameOf(a).localeCompare(nameOf(b), undefined, { numeric: true }));
  if (!wrap) {
    const names = ordered.map(nameOf);
    return (
      <span className="min-w-0" title={`${names.join(', ')}${excludes ? `. ${excludes}` : ''}`}>
        <FitList names={names} title={excludes ? `${names.join(', ')}. ${excludes}` : undefined} />
      </span>
    );
  }
  const visible = ordered.slice(0, loaded);
  return (
    <ul className="flex min-w-0 flex-col gap-0.5 py-1" aria-label={`Linked ${noun}`}>
      {visible.map((row) => (
        <QueryDetailRow key={row.id} table={table} row={row} fields={fields} shown={shown} direction={direction} statusDisplay={statusDisplay} projectId={projectId} onOpen={onOpen} />
      ))}
      {ordered.length > loaded && (
        <li>
          <button
            type="button"
            className="text-accent hover:underline"
            title={`${Math.min(loaded, ordered.length)} of ${ordered.length} linked records are shown. Click to show 10 more.`}
            onClick={(event) => {
              event.stopPropagation();
              setLoaded((count) => count + 10);
            }}
          >
            {Math.min(loaded, ordered.length)} of {ordered.length}
          </button>
        </li>
      )}
      {excludes && <li className="text-sm text-fg-subtle">{excludes}</li>}
    </ul>
  );
}

interface QueryCellProps {
  field: EffectiveField;
  record: AnyRecord;
  table?: string;
  direction: Direction;
  statusDisplay: ChoiceDisplays;
}

/** A query field's value. A summary opens the records under it. One record links to that record. Zero reads 0. */
export function QueryCell({ field, record, table, direction, statusDisplay: displays, wrap = true }: QueryCellProps & { wrap?: boolean }) {
  // What a query shows follows the query field, never the page's own Status field.
  const statusDisplay = choiceDisplay(displays, field.api_name);
  const source = useQuerySource(table);
  const expand = useContext(QueryExpandContext);
  const [localOpen, setLocalOpen] = useState<boolean | null>(null);
  if (!source || !field.query?.show) return <span className="text-fg-subtle">-</span>;
  if (field.query.splitBy && !field.query.splitValue) return <QueryStrip field={field} record={record} table={table} direction={direction} statusDisplay={statusDisplay} />;
  const show = field.query.show;
  const { table: linkedTable, rows, linkedFields, linkedField, summary, noun, one, oneRestricted, restricted, excludes } = evaluateQuery(field, record, source);
  const described = queryDescription(field, source);
  if (show.kind === 'one_record') {
    if (oneRestricted) return <RestrictedValue title={RESTRICTED_LINK_TITLE} />;
    if (!one) return <span className="text-fg-subtle" title={`No matching ${noun}. ${described}`}>–</span>;
    if (linkedField && isRestricted(one, linkedField.api_name)) return <RestrictedValue />;
    const name = recordName(linkedTable, one);
    const media = linkedField?.type === 'media';
    const text = !media && show.showField && linkedField ? cellText(linkedField, one, statusDisplay, linkedFields) || name : name;
    return (
      <button
        type="button"
        className="flex min-w-0 items-center gap-1 text-left text-accent hover:underline"
        title={`${name}. ${described} Click to open it.`}
        onClick={(event) => {
          event.stopPropagation();
          source.onOpen?.(linkedTable, one.id);
        }}
        onDoubleClick={(event) => event.stopPropagation()}
      >
        {linkedField && isAvatarField(linkedField) ? <Avatar personId={one.id} name={name} /> : media ? <span className="aspect-video w-16 shrink-0 rounded-sm" style={{ background: placeholderThumb(name) }} aria-label={`${name} thumbnail`} /> : <span className="truncate">{text}</span>}
      </button>
    );
  }
  /** Nothing to show: either nothing matched, or nothing that matched can be read. */
  const nothing = restricted > 0 ? <RestrictedValue title={`${excludes} ${described}`} /> : <span className="text-fg-subtle" title={`No matching ${noun}. ${described}`}>–</span>;
  if (show.kind === 'list') {
    if (rows.length === 0) return nothing;
    const shown = field.query.detailFields ?? [];
    return <QueryList rows={rows} table={linkedTable} fields={linkedFields} shown={shown} direction={direction} statusDisplay={statusDisplay} projectId={source.projectId} onOpen={source.onOpen} wrap={wrap} noun={noun} excludes={excludes} />;
  }
  const countable = show.summary === 'record_count' || show.summary === 'percentage' || show.summary === 'breakdown';
  if (rows.length === 0 && !countable) return nothing;
  const fallback = !!field.query.expanded;
  const expanded = expand ? expand.isOpen(field.api_name, record.id, fallback) : (localOpen ?? fallback);
  const shown = field.query.detailFields ?? [show.field];
  const toggle = (event: MouseEvent) => {
    event.stopPropagation();
    if (expand) expand.toggle(field.api_name, record.id, fallback, event);
    else setLocalOpen(!expanded);
  };
  return (
    <span className="flex min-w-0 flex-1 flex-col gap-1 py-1">
      <button
        type="button"
        className="flex min-w-0 items-center gap-1 text-left text-accent hover:underline"
        aria-expanded={expanded}
        title={`${summary?.title ?? described}${excludes ? ` ${excludes}` : ''} Click to ${expanded ? 'hide' : 'show'} ${rows.length === 1 ? `the ${singularLabel(noun)}` : `the ${rows.length} ${noun}`}. Cmd+click to ${expanded ? 'hide' : 'show'} every row in this column.`}
        onClick={toggle}
        onDoubleClick={(event) => event.stopPropagation()}
      >
        <Icon name={expanded ? 'chevron-down' : 'chevron-right'} size={12} className="shrink-0 text-fg-subtle" />
        <SummaryFace summary={summary} rows={rows} />
      </button>
      {expanded && (
        <ul className="flex min-w-0 flex-col gap-0.5 border-l border-line pl-2" aria-label={`Linked ${noun}`}>
          {rows.length === 0 && !excludes && <li className="text-sm text-fg-subtle">No matching {noun}.</li>}
          {rows.map((row) => (
            <QueryDetailRow key={row.id} table={linkedTable} row={row} fields={linkedFields} shown={shown} direction={direction} statusDisplay={statusDisplay} projectId={source.projectId} onOpen={source.onOpen} />
          ))}
          {excludes && <li className="text-sm text-fg-subtle">{excludes}</li>}
        </ul>
      )}
    </span>
  );
}

/**
 * The header of one split column: the value it counts. Plain text by default; a Status or a List with an icon can show it as
 * a pill (full or short name) or only its icon, set on the query field.
 */
export function SplitHeaderLabel({ splitOf, direction }: { splitOf: NonNullable<SplitField['splitOf']>; direction: Direction }) {
  if (splitOf.header === 'name') return <span className="truncate">{splitOf.valueLabel}</span>;
  return <StatusPill code={splitOf.valueCode} value={splitOf.look} pillStyle={direction.pillStyle} display={splitOf.header} />;
}

/** A split query field outside the table: one small summary per value, in a row. */
export function QueryStrip({ field, record, table, direction, statusDisplay: displays }: QueryCellProps) {
  const statusDisplay = choiceDisplay(displays, field.api_name);
  const source = useQuerySource(table);
  const [opened, setOpened] = useState<string | null>(null);
  if (!source) return null;
  const columns = splitColumns(field, source, [record]);
  const current = columns.find((column) => column.api_name === opened);
  return (
    <span className="flex min-w-0 flex-col gap-1">
      <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
        {columns.map((column) => {
          const { summary, rows, noun, excludes } = evaluateQuery(column, record, source);
          const look = column.splitOf;
          return (
            <button
              key={column.api_name}
              type="button"
              className={`flex items-center gap-1 rounded-sm px-0.5 text-xs hover:bg-row-hover ${opened === column.api_name ? 'bg-accent-subtle' : ''}`}
              aria-expanded={opened === column.api_name}
              title={`${look?.label ?? field.label}${look?.valueLabel ? `: ${look.valueLabel}` : ''}. Query field. ${summary?.title ?? `${rows.length} ${noun}.`}${excludes ? ` ${excludes}` : ''} Click to ${opened === column.api_name ? 'hide' : 'show'} them.`}
              onClick={(event) => {
                event.stopPropagation();
                setOpened(opened === column.api_name ? null : column.api_name);
              }}
            >
              <span title="Query field" className="flex shrink-0">
                <Icon name="sigma" size={12} className="text-fg-subtle" />
              </span>
              <span className="text-fg-muted">{look?.valueLabel}</span>
              <span className="font-mono font-semibold text-accent tabular-nums">{summary?.segments ? rows.length : (summary?.text ?? rows.length)}</span>
            </button>
          );
        })}
      </span>
      {current?.query && <QueryCell key={current.api_name} field={{ ...current, query: { ...current.query, expanded: true } }} record={record} table={table} direction={direction} statusDisplay={statusDisplay} />}
    </span>
  );
}

const height = { height: 'var(--sgp-row-compact)' };
const control = 'min-w-0 rounded-md border border-line-strong bg-surface-sunken px-2 text-sm text-fg outline-none focus:border-accent';

function showKey(show: QueryShow) {
  return show.kind === 'summary' ? `summary:${show.summary}` : show.kind;
}

/** What a query field reads and how it shows. */
export function QueryOptions({
  table,
  projectId = null,
  fields,
  label,
  query,
  canManage,
  disabledReason,
  onChange,
}: {
  table: string;
  projectId?: string | null;
  fields?: EffectiveField[];
  label: string;
  query: QueryDef;
  canManage: boolean;
  disabledReason?: string;
  onChange: (query: QueryDef) => void;
}) {
  const ownerFields = fields ?? resolveTableConfig(table, projectId)?.fields ?? [];
  const linkedFields = fieldsFor(query.table, { table, projectId });
  const summaryShow = query.show.kind === 'summary' ? query.show : undefined;
  const summarized = summaryShow
    ? linkedFields.find((field) => field.api_name === summaryShow.field) ?? (summaryShow.field.includes('.') ? relatedField(summaryShow.field, linkedFields, projectId) : undefined)
    : undefined;
  const choiceFields = linkedFields.filter(isChoiceField);
  const splitField = choiceFields.find((field) => field.api_name === query.splitBy);
  const who = thisRecordLabel(table);
  const locked = !canManage ? (disabledReason ?? 'Changing this needs permission to manage fields and settings') : undefined;
  const tabs = resolveTableConfig(table, projectId)?.detailTabs ?? [];
  const options = summaryKinds(summarized, linkedFields);
  const shown = query.detailFields ?? (query.show.kind === 'summary' ? [query.show.field] : []);
  const sortLevel = query.sort?.[0];
  const sameOnEveryRow = !mentionsThisRecord(query.filterGroups ?? []);
  const setShow = (show: QueryShow) => onChange({ ...query, show });

  return (
    <section className="flex flex-col gap-3" aria-label={`What ${label} shows`}>
      <p className="text-sm text-fg">{queryDescription({ api_name: '', label, type: 'query', query, hidden: false }, { table, projectId })}</p>
      {sameOnEveryRow && <p className="text-sm text-fg-muted">This shows the same result on every row. Add a filter for This {who} so each row reads its own records.</p>}
      <label className="flex flex-col gap-1 text-sm">
        <span className="text-fg-muted">Records from</span>
        <select
          className={control}
          style={height}
          value={query.table}
          disabled={!!locked}
          title={locked ?? `The table ${label} reads records from.`}
          onChange={(event) => {
            const nextTable = event.target.value;
            const back = linkBack(table, nextTable, projectId);
            const nextFields = resolveTableConfig(nextTable, projectId)?.fields ?? [];
            const status = nextFields.find((field) => field.type === 'status');
            onChange({
              table: nextTable,
              filterGroups: [{ id: `fg-q-${Date.now()}`, match: 'all', filters: back ? [back] : [] }],
              groupMatch: 'all',
              show: { kind: 'summary', field: status?.api_name ?? 'id', summary: 'record_count' },
            });
          }}
        >
          {queryableTableCodes().map((code) => (
            <option key={code} value={code}>
              {resolveTableConfig(code, projectId)?.label ?? code}
            </option>
          ))}
        </select>
      </label>
      {tabs.length > 0 && (
        <div className="flex flex-col gap-1">
          <span className="text-sm text-fg-muted">Start from a link</span>
          <div className="flex flex-wrap gap-1">
            {tabs.map((tab) => (
              <button
                key={tab.label}
                type="button"
                className="rounded-md border border-line-strong px-2 text-sm hover:bg-row-hover disabled:opacity-40"
                style={height}
                disabled={!!locked}
                title={`Fill the filters from the ${tab.label} link on this ${who}. You can change them after.`}
                onClick={() => {
                  const next = queryFromTab(table, tab, projectId);
                  const show: QueryShow =
                    query.show.kind === 'summary' && next.show.kind === 'summary' ? { ...query.show, field: next.show.field } : query.show;
                  onChange({ ...query, table: next.table, filterGroups: next.filterGroups, groupMatch: 'all', show });
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="flex flex-col gap-1">
        <span className="text-sm text-fg-muted">Where</span>
        <FilterGroupsEditor
          table={query.table}
          fields={linkedFields}
          projectId={projectId}
          groupMatch={query.groupMatch ?? 'all'}
          groups={query.filterGroups ?? []}
          thisRecord={{ label: who, table, fields: ownerFields }}
          locked={!!locked}
          onChange={(next) => onChange({ ...query, filterGroups: next.groups, groupMatch: next.groupMatch })}
        />
      </div>
      <label className="flex flex-col gap-1 text-sm">
        <span className="text-fg-muted">Show as</span>
        <select
          className={control}
          style={height}
          value={showKey(query.show)}
          disabled={!!locked}
          title={locked ?? 'How the matching records are shown.'}
          onChange={(event) => {
            const next = event.target.value;
            if (next === 'one_record') {
              const date = linkedFields.find((field) => field.type === 'date');
              setShow({ kind: 'one_record', sort: [{ field: date?.api_name ?? linkedFields[0]?.api_name ?? 'id', direction: 'desc' }] });
            } else if (next === 'list') setShow({ kind: 'list' });
            else {
              const kind = next.slice('summary:'.length) as Exclude<SummaryKind, 'none'>;
              const fieldCode = summarized?.api_name ?? linkedFields.find((item) => item.type === 'status')?.api_name ?? 'id';
              const picked = linkedFields.find((item) => item.api_name === fieldCode);
              const value = kind === 'percentage' && picked && isChoiceField(picked) ? choiceOptions(picked).at(-1)?.code : undefined;
              setShow({ kind: 'summary', field: fieldCode, summary: kind, value });
            }
          }}
        >
          <optgroup label="Summary">
            {options.map((option) => (
              <option key={option.kind} value={`summary:${option.kind}`}>
                {option.label}
              </option>
            ))}
          </optgroup>
          <option value="one_record">One record</option>
          <option value="list">List</option>
        </select>
      </label>
      {query.show.kind === 'summary' && (
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-fg-muted">Field to sum up</span>
          <HopSelect
            fields={linkedFields.filter((field) => field.type !== 'query')}
            projectId={projectId}
            value={query.show.field}
            ariaLabel="Field to sum up"
            className={`${control} w-full`}
            disabled={!!locked}
            title={locked ?? 'The field this summary reads. Open a link to use one of its fields.'}
            leaf={(field) => field.type !== 'query'}
            onChange={(code) => {
              const next = linkedFields.find((field) => field.api_name === code) ?? relatedField(code, linkedFields, projectId);
              const allowed = next ? summaryKinds(next, linkedFields).some((option) => query.show.kind === 'summary' && option.kind === query.show.summary) : false;
              const summary = query.show.kind === 'summary' && allowed ? query.show.summary : 'record_count';
              const value = summary === 'percentage' && next && isChoiceField(next) ? choiceOptions(next).at(-1)?.code : undefined;
              setShow({ kind: 'summary', field: code, summary, value });
            }}
          />
        </label>
      )}
      {query.show.kind === 'summary' && query.show.summary === 'percentage' && summarized && isChoiceField(summarized) && (
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-fg-muted">Value counted</span>
          <select
            className={control}
            style={height}
            value={query.show.value ?? ''}
            disabled={!!locked}
            title={locked ?? `Only records whose ${summarized.label} is exactly this value count toward the share.`}
            onChange={(event) => {
              if (query.show.kind === 'summary') setShow({ ...query.show, value: event.target.value });
            }}
          >
            {choiceOptions(summarized).map((value) => (
              <option key={value.code} value={value.code}>
                {value.label}
              </option>
            ))}
          </select>
        </label>
      )}
      {query.show.kind === 'one_record' && (
        <>
          <div className="flex gap-2">
            <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm">
              <span className="text-fg-muted">Pick the record by</span>
              <HopSelect
                fields={linkedFields}
                projectId={projectId}
                value={query.show.sort[0]?.field ?? ''}
                ariaLabel="Order for the one record"
                className={`${control} w-full`}
                disabled={!!locked}
                title={locked ?? 'The field that decides which record is first.'}
                onChange={(code) => {
                  if (query.show.kind !== 'one_record') return;
                  setShow({ kind: 'one_record', sort: [{ field: code, direction: query.show.sort[0]?.direction ?? 'desc' }], showField: query.show.showField });
                }}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-fg-muted">Direction</span>
              <select
                className={control}
                style={height}
                value={query.show.sort[0]?.direction ?? 'desc'}
                disabled={!!locked}
                title={locked ?? 'Newest or largest first is descending.'}
                onChange={(event) => {
                  if (query.show.kind !== 'one_record') return;
                  setShow({ kind: 'one_record', sort: [{ field: query.show.sort[0]?.field ?? 'id', direction: event.target.value as 'asc' | 'desc' }], showField: query.show.showField });
                }}
              >
                <option value="desc">Descending</option>
                <option value="asc">Ascending</option>
              </select>
            </label>
          </div>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-fg-muted">Show its</span>
            <HopSelect
              fields={linkedFields}
              projectId={projectId}
              value={query.show.showField ?? linkedFields.find((field) => field.api_name === 'name' || field.api_name === 'code')?.api_name ?? ''}
              ariaLabel="Field of the one record"
              className={`${control} w-full`}
              disabled={!!locked}
              title={locked ?? 'The field of that record the cell shows. The cell is a link to the record.'}
              onChange={(code) => {
                if (query.show.kind !== 'one_record') return;
                setShow({ ...query.show, showField: code });
              }}
            />
          </label>
        </>
      )}
      <label className="flex flex-col gap-1 text-sm">
        <span className="text-fg-muted">One column per value of</span>
        <select
          className={control}
          style={height}
          value={query.splitBy ?? ''}
          disabled={!!locked || choiceFields.length === 0}
          title={locked ?? (choiceFields.length === 0 ? 'The linked table has no list or status field to split by.' : `Split ${label} into one column for each value, for example one per Stage.`)}
          onChange={(event) => onChange({ ...query, splitBy: event.target.value || undefined, splitValues: undefined })}
        >
          <option value="">No split: one column</option>
          {choiceFields.map((field) => (
            <option key={field.api_name} value={field.api_name}>
              {field.label} {fieldTypeLabel(field)}
            </option>
          ))}
        </select>
      </label>
      {splitField && <p className="text-sm text-fg-muted">A column shows for each {splitField.label} value the linked records use, in the order of {splitField.label}.</p>}
      {query.show.kind !== 'one_record' && (
        <fieldset className="flex flex-col gap-1 text-sm" disabled={!!locked}>
          <legend className="mb-1 text-fg-muted">Listed when it opens. {recordNameLabel(query.table)} is always listed.</legend>
          {linkedFields
            .filter((field) => field.api_name !== nameKey(query.table))
            .map((field) => {
              const on = shown.includes(field.api_name);
              return (
                <label key={field.api_name} className="flex items-center gap-2" title={locked ?? (on ? `${field.label} shows in the list. Click to leave it out.` : `Click to show ${field.label} in the list.`)}>
                  <input
                    type="checkbox"
                    className="accent-[var(--sgp-color-accent)]"
                    checked={on}
                    onChange={() => onChange({ ...query, detailFields: on ? shown.filter((code) => code !== field.api_name) : [...shown, field.api_name] })}
                  />
                  {field.label}
                  <span className="text-fg-subtle">{fieldTypeLabel(field)}</span>
                </label>
              );
            })}
        </fieldset>
      )}
      {query.show.kind !== 'one_record' && (
        <div className="flex flex-col gap-1">
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-fg-muted">List order</span>
            <HopSelect
              fields={linkedFields}
              projectId={projectId}
              value={sortLevel?.field ?? linkedFields[0]?.api_name ?? ''}
              ariaLabel="List order"
              className={`${control} w-full`}
              disabled={!!locked}
              title={locked ?? 'The order the records are listed in when this opens.'}
              onChange={(code) => onChange({ ...query, sort: [{ field: code, direction: sortLevel?.direction ?? 'asc' }] })}
            />
          </label>
          {sortLevel && (
            <label className="flex items-center gap-2 text-sm">
              <span className="text-fg-muted">Direction</span>
              <select className={control} style={height} value={sortLevel.direction} disabled={!!locked} title={locked ?? 'Ascending or descending'} onChange={(event) => onChange({ ...query, sort: [{ field: sortLevel.field, direction: event.target.value as 'asc' | 'desc' }] })}>
                <option value="asc">Ascending</option>
                <option value="desc">Descending</option>
              </select>
              <button type="button" className="text-sm text-accent hover:underline" title="List the records in the order they were made in." onClick={() => onChange({ ...query, sort: undefined })}>
                Use the order they were made in
              </button>
            </label>
          )}
        </div>
      )}
      {query.show.kind === 'summary' && (
        <label className="flex items-center gap-2 text-sm" title={locked ?? (query.expanded ? 'Every row shows its list. Click so rows show only the summary until it is clicked.' : 'Rows show only the summary until it is clicked. Click to show the list on every row.')}>
          <input type="checkbox" className="accent-accent" checked={!!query.expanded} disabled={!!locked} onChange={() => onChange({ ...query, expanded: !query.expanded || undefined })} />
          Show the list on every row
        </label>
      )}
    </section>
  );
}
