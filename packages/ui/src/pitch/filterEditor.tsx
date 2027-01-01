import {
  choiceLabel,
  choiceOptions as fieldChoices,
  sequences,
  type EffectiveField,
  type Filter,
  type FilterGroup,
  type FilterMatch,
  type FilterOp,
} from '@sgp/mock-data';
import { formatDate, parseDateText } from './dates';
import { DatePicker } from './DatePicker';
import { filterFieldOf, filterMenu, filterProblem, holdsNoValue, ID_FIELD, opLabel, operatorsFor, shapeOf, type FilterShape } from './filterFields';
import { isQueryToken, lacksValue } from './filterMatch';
import { HopSelect } from './hopPicker';
import { Icon } from './Icon';
import { parseNumberText } from './numberDisplay';
import { idsOfValue, recordName, recordsOf, tableLabel, type AnyRecord } from './records';
import { recycledProjectIds } from './recycleStore';
import { ChoiceEditor, type ChoiceOption } from './ChoiceEditor';
import { FieldReadContext, LinkReadContext, RESTRICTED_LINK, type LinkRead } from './editRules';
import { liveRecordsFor } from './reverseLinks';
import { ChoicePill } from './StatusPill';
import { useContext, useRef, useState } from 'react';

function liveProjects() {
  const deleted = new Set(recycledProjectIds());
  return recordsOf('Project').filter((item) => !item.is_template && !item.archived_at && !deleted.has(item.id));
}

const height = { height: 'var(--sgp-row-compact)' };
export const filterControl = 'min-w-0 rounded-md border border-line-strong bg-surface-sunken px-2 text-sm text-fg outline-none focus:border-accent disabled:cursor-default disabled:opacity-60';

/** The tables a link can point at, by label. */
function tablesOf(shape: FilterShape): string[] {
  return [...shape.tables].sort((a, b) => tableLabel(a).localeCompare(tableLabel(b)));
}

/** The records a filter's value is picked from. `by` says what the filter keeps: the record's id, or its name as text. */
export interface PickSource {
  tables: string[];
  by: 'id' | 'name';
}

/** Set for a link, a person, an ID, and a table's name field. Any other field has no records to pick from. */
export function pickSource(shape: FilterShape): PickSource | null {
  if (!shape.tables.length) return null;
  return { tables: shape.tables, by: shape.kind === 'text' ? 'name' : 'id' };
}

/** A picked value in words: the record's name. A record the viewer cannot read has no name to them. */
export function pickedLabel(source: PickSource, value: string, linkRead?: LinkRead | null): string {
  if (source.by === 'name') return value;
  for (const table of source.tables) {
    const record = liveRecordsFor(table).find((item) => item.id === value);
    if (record) return linkRead && !linkRead(table, value) ? RESTRICTED_LINK : recordName(table, record);
  }
  return value;
}

/** What the list offers: the project's records and company ones, or every project's on a company page. */
function pickOptions(source: PickSource, projectId: string | null, linkRead: LinkRead | null): ChoiceOption[] {
  const options = new Map<string, ChoiceOption>();
  for (const table of source.tables) {
    const projects = table === 'Project' ? new Set(liveProjects().map((item) => item.id)) : null;
    for (const record of liveRecordsFor(table)) {
      if (projects && !projects.has(record.id)) continue;
      if (projectId && record.project != null && record.project !== projectId) continue;
      if (linkRead && !linkRead(table, record.id)) continue;
      const label = recordName(table, record);
      const id = source.by === 'name' ? label : record.id;
      if (options.has(id)) continue;
      // The same name can be in several projects, so a company page says which one. A name filter matches them all.
      const project = !projectId && source.by === 'id' && typeof record.project === 'string' ? recordsOf('Project').find((item) => item.id === record.project)?.name : undefined;
      const detail = [source.tables.length > 1 ? tableLabel(table) : undefined, project].filter(Boolean).join(' · ');
      options.set(id, { id, label, keywords: typeof record.name === 'string' && record.name !== label ? record.name : undefined, detail: detail || undefined });
    }
  }
  return [...options.values()];
}

/** A filter's value in words, as a cell would show it. */
export function filterValueText(shape: FilterShape, value: string | number, linkRead?: LinkRead | null): string {
  if (shape.kind === 'number') return shape.percent ? `${percentText(value)}%` : String(value);
  if (shape.kind === 'date') return formatDate(String(value));
  if (shape.kind === 'checkbox') return value === 'true' ? 'Yes' : 'No';
  if (shape.kind === 'choice') return choiceLabel(shape.by, String(value)) || String(value);
  const source = pickSource(shape);
  return source ? pickedLabel(source, String(value), linkRead) : String(value);
}

/** What a filter starts from in an editor that fills values in. */
function defaultFilterValue(field: EffectiveField | undefined, shape: FilterShape | undefined, projectId: string | null): Filter['value'] {
  if (!field || !shape) return '';
  if (field.api_name === 'project') return projectId ?? liveProjects()[0]?.id ?? '';
  if (field.api_name === 'sequence' || field.related?.field === 'sequence') {
    const list = sequences.filter((item) => !projectId || item.project === projectId);
    return list[0]?.id ?? '';
  }
  if (shape.kind === 'choice') return fieldChoices(shape.by)[0]?.code ?? '';
  if (shape.kind === 'number') return 0;
  if (shape.kind === 'checkbox') return 'true';
  return '';
}

function newGroupId() {
  return `fg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

/** The record a filter can point at. */
export interface ThisRecord {
  label: string;
  /** The table that record is in. */
  table: string;
  fields: EffectiveField[];
  /** The record that is open, on a detail page. A query field is read for many records, so it has none. */
  open?: { table: string; name: string; record: AnyRecord };
}

/**
 * Filter groups for a page query or a query field. The field menu opens links to any depth.
 * `thisRecord` adds "This Shot" (and "This Shot's Assets") as values, for a query field or a detail page's tab.
 */
export function FilterGroupsEditor({
  table,
  fields,
  projectId,
  groupMatch,
  groups,
  onChange,
  thisRecord,
  locked,
  guided,
}: {
  /** The table being filtered. */
  table: string;
  fields: EffectiveField[];
  projectId: string | null;
  groupMatch: FilterMatch;
  groups: FilterGroup[];
  onChange: (next: { groupMatch: FilterMatch; groups: FilterGroup[] }) => void;
  /** Set on a query field: filters can point at the record the field is read for. */
  thisRecord?: ThisRecord;
  locked?: boolean;
  /**
   * Creating a query: nothing is chosen ahead of time. The operator appears after the field, and the value after the
   * operator. A filter counts only once each of those is chosen.
   */
  guided?: boolean;
}) {
  const match = groupMatch === 'any' ? 'any' : 'all';
  const [opChosen, setOpChosen] = useState<Record<string, true>>({});
  /** What a field was compared with before "is a record in" or "is empty", so going back does not lose it. */
  const [beforeSwitch, setBeforeSwitch] = useState<Record<string, { field: string; value: Filter['value'] }>>({});
  const opKey = (groupId: string, index: number) => `${groupId}:${index}`;
  /** The value a filter keeps when its operator changes: a table for "is a record in", a list for "is any of", else one value. */
  const valueForOp = (op: FilterOp, filter: Filter, field: EffectiveField | undefined, shape: FilterShape, key: string): Filter['value'] => {
    if (op === 'is_null' || op === 'is_not_null') return undefined;
    const owner = thisRecord?.table;
    if (op === 'is_type') {
      if (filter.op === 'is_type') return filter.value;
      const choices = tablesOf(shape);
      return owner && isQueryToken(filter.value) && choices.includes(owner) ? owner : choices[0];
    }
    let value = filter.value;
    if (holdsNoValue(filter.op)) {
      const before = beforeSwitch[key];
      if (before && before.field === filter.field && before.value !== undefined && before.value !== '') value = before.value;
      else value = owner && shape.kind === 'link' && shape.tables.includes(owner) ? { token: 'this_record' } : undefined;
    }
    // Part of a name is not a record, so "contains Hana" does not become "is Hana".
    const source = filter.op === 'contains' && op !== 'contains' ? pickSource(shape) : null;
    if (source && !source.tables.some((code) => liveRecordsFor(code).some((record) => recordName(code, record) === value))) return undefined;
    value ??= guided ? undefined : defaultFilterValue(field, shape, projectId);
    if (isQueryToken(value) || value === '' || value === undefined || value === null) return value;
    const several = op === 'in' || op === 'not_in';
    if (several) return Array.isArray(value) ? value : [String(value)];
    return Array.isArray(value) ? (value[0] ?? '') : value;
  };
  const blankFilter = (): Filter => ({ field: '', op: 'is' });
  const canRead = useContext(FieldReadContext);
  const all = fields.some((field) => field.api_name === 'id') ? fields : [ID_FIELD, ...fields];
  // A query field's own filters leave query fields out, so two of them can never wait for each other.
  const menu = filterMenu({ table, fields: all, projectId, canRead, noQueries: !!thisRecord && !thisRecord.open });
  const { roots } = menu;
  const shapeFor = (code: string) => {
    const field = filterFieldOf(code, all, projectId);
    return { field, shape: field && shapeOf(field, table, projectId) };
  };
  /** A filter on a field just picked. When values are filled in, it starts from the field's first operator. */
  const startFilter = (code: string): Filter => {
    const { field, shape } = shapeFor(code);
    const op = (!guided && shape && operatorsFor(shape)[0]) || 'is';
    return { field: code, op, value: guided || holdsNoValue(op) ? undefined : defaultFilterValue(field, shape, projectId) };
  };
  const setGroups = (next: FilterGroup[]) => onChange({ groupMatch: match, groups: next });
  const patchGroup = (index: number, patch: Partial<FilterGroup>) => setGroups(groups.map((group, groupIndex) => (groupIndex === index ? { ...group, ...patch } : group)));
  const setFilter = (groupIndex: number, filterIndex: number, patch: Partial<Filter>) => {
    patchGroup(groupIndex, { filters: groups[groupIndex]!.filters.map((filter, index) => (index === filterIndex ? { ...filter, ...patch } : filter)) });
  };

  return (
    <div className="flex flex-col gap-3" role="list" aria-label="Filter groups">
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-1.5 text-sm text-fg">
          <span className="text-fg-muted">Match</span>
          <span className="relative inline-flex w-[5.5rem]">
          <select
            className={`${filterControl} w-[5.5rem]`}
            style={height}
            value={match}
            disabled={locked}
            aria-label="Match groups"
            title={match === 'all' ? 'A record must match every filter group. Switch to any to match one group.' : 'A record must match any filter group. Switch to all to require every group.'}
            onChange={(event) => {
              onChange({ groupMatch: event.target.value as FilterMatch, groups });
            }}
          >
            <option value="all">all</option>
            <option value="any">any</option>
          </select>
          </span>
          <span className="text-fg-muted">of these groups</span>
        </label>
        <button
          type="button"
          className="ml-auto flex items-center gap-1 rounded-md px-2 text-sm text-accent hover:bg-row-hover disabled:opacity-40"
          style={height}
          disabled={locked}
          title={match === 'all' ? 'Add a filter group. With Match all, a record must match every group.' : 'Add a filter group. With Match any, a record must match at least one group.'}
          onClick={() => {
            const field = roots.find(menu.usable);
            setGroups([...groups, { id: newGroupId(), match: 'all', filters: guided ? [blankFilter()] : field ? [startFilter(field.api_name)] : [] }]);
          }}
        >
          <Icon name="plus" size={14} />
          Add group
        </button>
      </div>
      {groups.length === 0 && <p className="text-sm text-fg-subtle">No filters yet. Every record in the table is included{thisRecord && !thisRecord.open ? ', so each row shows the same result' : ''}.</p>}
      {groups.map((group, groupIndex) => (
        <div key={group.id}>
          {groupIndex > 0 && (
            <p className="mb-2 text-center text-xs font-medium uppercase tracking-wide text-fg-subtle" aria-hidden>
              {match === 'any' ? 'or' : 'and'}
            </p>
          )}
          <div className="rounded-md border border-line bg-surface-sunken/40 p-3" role="listitem" aria-label={`Filter group ${groupIndex + 1}`}>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-1.5 text-sm text-fg">
                <span className="text-fg-muted">Match</span>
                <span className="relative inline-flex w-[5.5rem]">
                <select
                  className={`${filterControl} w-[5.5rem]`}
                  style={height}
                  value={group.match}
                  disabled={locked}
                  aria-label={`Group ${groupIndex + 1} match`}
                  title={group.match === 'all' ? `Group ${groupIndex + 1} matches all of its filters. Click to switch to any.` : `Group ${groupIndex + 1} matches any of its filters. Click to switch to all.`}
                  onChange={(event) => {
                    patchGroup(groupIndex, { match: event.target.value as FilterMatch });
                  }}
                >
                  <option value="all">all</option>
                  <option value="any">any</option>
                </select>
                </span>
                <span className="text-fg-muted">of these filters</span>
              </label>
              <button
                type="button"
                className="ml-auto flex items-center gap-1 rounded-md px-2 text-sm text-accent hover:bg-row-hover disabled:opacity-40"
                style={height}
                disabled={locked}
                title={`Add a filter to group ${groupIndex + 1}`}
                onClick={() => {
                  const first = roots.find(menu.usable);
                  if (!guided && !first) return;
                  const next = guided || !first ? blankFilter() : startFilter(first.api_name);
                  patchGroup(groupIndex, { filters: [...group.filters, next] });
                }}
              >
                <Icon name="plus" size={14} />
                Add filter
              </button>
              <button
                type="button"
                className="rounded-md px-2 text-sm text-fg-muted hover:bg-row-hover hover:text-fg disabled:opacity-40"
                style={height}
                disabled={locked}
                aria-label={`Remove group ${groupIndex + 1}`}
                title={`Remove group ${groupIndex + 1}`}
                onClick={() => setGroups(groups.filter((_, index) => index !== groupIndex))}
              >
                <Icon name="x" size={14} />
              </button>
            </div>
            {group.filters.length === 0 && <p className="text-sm text-fg-subtle">No filters in this group yet.</p>}
            <div className="flex flex-col gap-2">
              {group.filters.map((filter, filterIndex) => {
                const { field, shape } = shapeFor(filter.field);
                const ops = shape ? operatorsFor(shape) : [];
                const key = opKey(group.id, filterIndex);
                // Guided create asks for op then value. Filters that already have a value (saved query, link-back
                // default) keep their operator visible — otherwise Configure shows "Pick how it compares…" forever.
                const seeded = filter.op === 'is_null' || filter.op === 'is_not_null' || filter.value !== undefined;
                const operatorReady = !guided || !!opChosen[key] || seeded;
                const fits = ops.includes(filter.op);
                // A filter still being chosen is not a mistake. One that cannot work says so beside it.
                const problem = filter.field && operatorReady && !(fits && lacksValue(filter)) ? filterProblem(filter, field, table, projectId) : undefined;
                return (
                  <div key={`${group.id}-${filterIndex}`} className="flex flex-wrap items-center gap-2">
                    <span className="relative inline-flex w-[12rem]">
                    <HopSelect
                      fields={all}
                      menu={menu}
                      projectId={projectId}
                      value={filter.field}
                      placeholder="Pick a field…"
                      ariaLabel={`Group ${groupIndex + 1} filter ${filterIndex + 1} field`}
                      className={`${filterControl} w-[12rem]`}
                      disabled={locked}
                      title={`Field for group ${groupIndex + 1} filter ${filterIndex + 1}. Open a link to use one of its fields, or a query field to use one of its values.`}
                      onChange={(code) => {
                        setOpChosen((current) => {
                          const next = { ...current };
                          delete next[key];
                          return next;
                        });
                        setFilter(groupIndex, filterIndex, startFilter(code));
                      }}
                    />
                    </span>
                    {!!filter.field && shape && ops.length > 0 && (
                      <span className="relative inline-flex w-[9rem]">
                      <select
                        className={`${filterControl} w-[9rem]`}
                        style={height}
                        value={operatorReady ? filter.op : ''}
                        disabled={locked}
                        aria-label={`Group ${groupIndex + 1} filter ${filterIndex + 1} operator`}
                        title={operatorReady ? `Operator for group ${groupIndex + 1} filter ${filterIndex + 1}` : 'Pick how this field is compared.'}
                        onChange={(event) => {
                          const op = event.target.value as FilterOp;
                          if (!op) return;
                          setOpChosen((current) => ({ ...current, [key]: true }));
                          // Guided blank filters clear the value until the user picks one. Do not wipe a seeded value
                          // (saved query or This-record link-back) when the operator changes — that blocked Update field.
                          const before = beforeSwitch[key];
                          const keepValue = !guided || filter.value !== undefined || (before?.field === filter.field && before.value !== undefined);
                          if (holdsNoValue(op) && !holdsNoValue(filter.op)) setBeforeSwitch((current) => ({ ...current, [key]: { field: filter.field, value: filter.value } }));
                          setFilter(groupIndex, filterIndex, {
                            op,
                            value: keepValue || op === 'is_type' ? valueForOp(op, filter, field, shape, key) : undefined,
                          });
                        }}
                      >
                        {!operatorReady && (
                          <option value="" disabled>
                            Pick how it compares…
                          </option>
                        )}
                        {operatorReady && !fits && <option value={filter.op}>{opLabel(filter.op)}</option>}
                        {ops.map((op) => (
                          <option key={op} value={op}>
                            {opLabel(op, shape.kind)}
                          </option>
                        ))}
                      </select>
                      </span>
                    )}
                    {!!filter.field && shape && operatorReady && fits && filter.op !== 'is_null' && filter.op !== 'is_not_null' && (
                      <FilterValue
                        field={field}
                        shape={shape}
                        filter={filter}
                        projectId={projectId}
                        locked={!!locked}
                        label={`Group ${groupIndex + 1} filter ${filterIndex + 1}`}
                        thisRecord={thisRecord}
                        pending={guided && filter.value === undefined}
                        onChange={(value) => {
                          // "This Shot" is one record and "This Shot's Assets" are several. "Is not" stays "is not".
                          const not = filter.op === 'is_not' || filter.op === 'not_in';
                          if (isQueryToken(value) && (value.field || field?.type === 'multi_link')) setFilter(groupIndex, filterIndex, { value, op: not ? 'not_in' : 'in' });
                          else if (isQueryToken(value)) setFilter(groupIndex, filterIndex, { value, op: not ? 'is_not' : 'is' });
                          else setFilter(groupIndex, filterIndex, { value });
                        }}
                      />
                    )}
                    {problem && <span className="text-xs text-danger">{problem}</span>}
                    <button
                      type="button"
                      className="rounded-md px-2 text-sm text-fg-muted hover:bg-row-hover hover:text-fg disabled:opacity-40"
                      style={height}
                      disabled={locked}
                      aria-label={`Remove group ${groupIndex + 1} filter ${filterIndex + 1}`}
                      title={`Remove group ${groupIndex + 1} filter ${filterIndex + 1}`}
                      onClick={() => {
                        const nextFilters = group.filters.filter((_, index) => index !== filterIndex);
                        if (!nextFilters.length) setGroups(groups.filter((_, index) => index !== groupIndex));
                        else patchGroup(groupIndex, { filters: nextFilters });
                      }}
                    >
                      <Icon name="x" size={14} />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function FilterValue({
  field,
  shape,
  filter,
  projectId,
  locked,
  label,
  thisRecord,
  pending,
  onChange,
}: {
  field: EffectiveField | undefined;
  shape: FilterShape;
  filter: Filter;
  projectId: string | null;
  locked: boolean;
  label: string;
  thisRecord?: ThisRecord;
  /** Nothing chosen yet: the control asks for a value instead of showing a default. */
  pending?: boolean;
  onChange: (value: Filter['value']) => void;
}) {
  const title = `Value for ${label}`;
  if (filter.op === 'is_type') {
    return (
      <span className="relative inline-flex w-[12rem]">
        <select
          className={`${filterControl} w-[12rem]`}
          style={height}
          value={typeof filter.value === 'string' ? filter.value : ''}
          disabled={locked}
          aria-label={`${label} table`}
          title={`Matches when ${field?.label ?? 'the link'} points at any record in this table.`}
          onChange={(event) => onChange(event.target.value)}
        >
          {tablesOf(shape).map((code) => (
            <option key={code} value={code}>
              {tableLabel(code)}
            </option>
          ))}
        </select>
      </span>
    );
  }
  const multi = filter.op === 'in' || filter.op === 'not_in';
  // The open record is a choice only where the field can hold it, and its links only where they lead to this table.
  const linkish = shape.kind === 'link' || shape.kind === 'id';
  const links =
    thisRecord && shape.kind === 'id'
      ? thisRecord.fields.filter((item) => !item.related && (item.type === 'person' ? shape.tables.includes('Person') : (item.type === 'link' || item.type === 'multi_link') && !!item.linkTo?.some((code) => shape.tables.includes(code))))
      : [];
  const canBeThis = !!thisRecord && linkish && shape.tables.includes(thisRecord.table);
  if (thisRecord && linkish && (canBeThis || links.length > 0 || isQueryToken(filter.value))) {
    const token = isQueryToken(filter.value) ? filter.value : undefined;
    const tokenKey = pending ? '__unset' : token ? (token.field ? `field:${token.field}` : 'this') : '';
    return (
      <span className="flex min-w-0 flex-wrap items-center gap-1">
        <span className="relative inline-flex w-[11rem]">
        <select
          className={`${filterControl} w-[11rem]`}
          style={height}
          value={tokenKey}
          disabled={locked}
          aria-label={`${label} record`}
          title={pending ? `Pick what this compares with, or This ${thisRecord.label}.` : tokenKey && tokenKey !== '__unset' ? `Compared with ${thisRecord.label}. Choose "A value" to type one instead.` : `Choose This ${thisRecord.label} to compare with the record that is open.`}
          onChange={(event) => {
            const next = event.target.value;
            if (next === 'this') onChange({ token: 'this_record' });
            else if (next.startsWith('field:')) onChange({ token: 'this_record', field: next.slice('field:'.length) });
            else if (next === '__unset') onChange(undefined);
            else onChange(pending ? '' : defaultFilterValue(field, shape, projectId));
          }}
        >
          {pending && <option value="__unset">Pick what it compares with…</option>}
          <option value="">A value</option>
          {(canBeThis || tokenKey === 'this') && <option value="this">This {thisRecord.label}</option>}
          {links.map((item) => (
            <option key={item.api_name} value={`field:${item.api_name}`}>
              This {thisRecord.label}&apos;s {item.label}
            </option>
          ))}
        </select>
        </span>
        {tokenKey ? null : <ScalarValue shape={shape} filter={{ ...filter, value: isQueryToken(filter.value) ? '' : filter.value }} projectId={projectId} locked={locked} label={label} title={title} multi={multi} onChange={onChange} />}
      </span>
    );
  }
  return <ScalarValue shape={shape} filter={filter} projectId={projectId} locked={locked} label={label} title={title} multi={multi} pending={pending} onChange={onChange} />;
}

/** A filter's picked values as bricks. Click to add, replace, or remove them in the pick list a cell uses. */
function BrickPick({
  shape,
  value,
  multi,
  projectId,
  locked,
  label,
  title,
  onChange,
}: {
  shape: FilterShape;
  value: Filter['value'];
  multi: boolean;
  projectId: string | null;
  locked: boolean;
  label: string;
  title: string;
  onChange: (value: Filter['value']) => void;
}) {
  const anchor = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const linkRead = useContext(LinkReadContext);
  const source = pickSource(shape);
  const chosen = idsOfValue(value);
  const pill = (code: string) => <ChoicePill field={shape.by} code={code} pillStyle="icon" display="long" />;
  const options = (): ChoiceOption[] => {
    if (!source) return fieldChoices(shape.by).map((item) => ({ id: item.code, label: item.label, node: pill(item.code) }));
    const offered = pickOptions(source, projectId, linkRead);
    const ids = new Set(offered.map((option) => option.id));
    return [...offered, ...chosen.filter((id) => !ids.has(id)).map((id) => ({ id, label: pickedLabel(source, id, linkRead) }))];
  };
  return (
    <>
      <button
        ref={anchor}
        type="button"
        className={`${filterControl} flex min-h-[var(--sgp-row-compact)] w-[14rem] flex-wrap items-center gap-1 py-0.5 text-left`}
        disabled={locked}
        aria-label={`${label} value`}
        aria-haspopup="dialog"
        aria-expanded={open}
        title={title}
        onClick={() => setOpen(true)}
      >
        {chosen.length === 0 && <span className="text-fg-subtle">Type to find</span>}
        {chosen.map((id) => (
          <span key={id} className="max-w-full truncate rounded-sm bg-accent-subtle px-1.5">
            {source ? pickedLabel(source, id, linkRead) : pill(id)}
          </span>
        ))}
      </button>
      {open && (
        <ChoiceEditor
          anchorRef={anchor}
          options={options()}
          value={chosen}
          multiple={multi}
          chip
          onCommit={(next, how) => {
            setOpen(false);
            anchor.current?.focus();
            if (how === 'save' && JSON.stringify(idsOfValue(next)) !== JSON.stringify(chosen)) onChange(next.length ? next : undefined);
          }}
        />
      )}
    </>
  );
}

/** A share without its % sign, and without the noise of dividing: 0.07 is 7. */
function percentText(value: string | number): string {
  return typeof value === 'number' ? String(Number((value * 100).toFixed(10))) : value;
}

/** A number, or a percentage typed with or without its % sign. */
function NumberValue({ shape, value, locked, label, title, onChange }: { shape: FilterShape; value: Filter['value']; locked: boolean; label: string; title: string; onChange: (value: Filter['value']) => void }) {
  const read = (text: string): Filter['value'] => {
    if (!text.trim()) return '';
    const number = parseNumberText(text);
    if (number === null) return text;
    return shape.percent && !text.includes('%') ? Number((number / 100).toFixed(12)) : number;
  };
  const stored = typeof value === 'number' || typeof value === 'string' ? value : '';
  const [typed, setTyped] = useState('');
  // What was typed stays as typed ("1.50") while it still means the filter's value.
  const text = typed && read(typed) === stored ? typed : shape.percent ? percentText(stored) : String(stored);
  return (
    <span className="flex items-center gap-1.5">
      <input
        type="text"
        inputMode="decimal"
        className={`${filterControl} w-[8rem]`}
        style={height}
        value={text}
        disabled={locked}
        aria-label={`${label} value`}
        aria-invalid={typeof stored === 'string' && stored !== ''}
        title={title}
        onChange={(event) => {
          setTyped(event.target.value);
          onChange(read(event.target.value));
        }}
      />
      {shape.percent && !text.includes('%') && <span className="text-sm text-fg-muted">%</span>}
    </span>
  );
}

/** A day, typed or picked from the calendar a date cell uses. */
function DateValue({ value, locked, label, title, onChange }: { value: Filter['value']; locked: boolean; label: string; title: string; onChange: (value: Filter['value']) => void }) {
  const anchor = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);
  const stored = typeof value === 'string' ? value : '';
  const text = draft ?? (parseDateText(stored) ? formatDate(stored) : stored);
  return (
    <>
      <input
        ref={anchor}
        type="text"
        className={`${filterControl} w-[10rem]`}
        style={height}
        value={text}
        placeholder="DD-Mon-YYYY"
        disabled={locked}
        aria-label={`${label} value`}
        aria-invalid={!!stored && !parseDateText(stored)}
        title={title}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onBlur={() => {
          setOpen(false);
          setDraft(null);
        }}
        onKeyDown={(event) => {
          if (event.key !== 'Enter' && event.key !== 'Escape') return;
          if (event.key === 'Escape' && open) event.stopPropagation();
          setOpen(false);
          setDraft(null);
        }}
        onChange={(event) => {
          setDraft(event.target.value);
          onChange(parseDateText(event.target.value) ?? event.target.value);
        }}
      />
      {open && (
        <DatePicker
          anchorRef={anchor}
          value={parseDateText(text)}
          onPick={(iso) => {
            setDraft(null);
            setOpen(false);
            onChange(iso);
          }}
        />
      )}
    </>
  );
}

/** Text, or several texts with commas between them. */
function TextValue({ value, multi, locked, label, title, onChange }: { value: Filter['value']; multi: boolean; locked: boolean; label: string; title: string; onChange: (value: Filter['value']) => void }) {
  const read = (text: string): Filter['value'] => {
    if (!multi) return text;
    const items = text.split(',').map((item) => item.trim()).filter(Boolean);
    return items.length ? items : undefined;
  };
  const [typed, setTyped] = useState('');
  const stored = Array.isArray(value) ? value.join(', ') : typeof value === 'string' ? value : '';
  // A comma just typed has no text after it yet, so what was typed is kept while it means the same list.
  const text = typed && JSON.stringify(read(typed)) === JSON.stringify(value) ? typed : stored;
  return (
    <input
      type="text"
      className={`${filterControl} w-[12rem]`}
      style={height}
      value={text}
      disabled={locked}
      aria-label={`${label} value`}
      title={multi ? `${title}. Put a comma between values.` : title}
      onChange={(event) => {
        setTyped(event.target.value);
        onChange(read(event.target.value));
      }}
    />
  );
}

function ScalarValue({
  shape,
  filter,
  projectId,
  locked,
  label,
  title,
  multi,
  pending,
  onChange,
}: {
  shape: FilterShape;
  filter: Filter;
  projectId: string | null;
  locked: boolean;
  label: string;
  title: string;
  multi: boolean;
  pending?: boolean;
  onChange: (value: Filter['value']) => void;
}) {
  const first = Array.isArray(filter.value) ? filter.value[0] : filter.value;
  const oneValue = typeof first === 'string' ? first : '';
  if (shape.kind === 'number') return <NumberValue shape={shape} value={filter.value} locked={locked} label={label} title={title} onChange={onChange} />;
  if (shape.kind === 'date') return <DateValue value={filter.value} locked={locked} label={label} title={title} onChange={onChange} />;
  if (shape.kind === 'link' && !multi && shape.tables.length === 1 && shape.tables[0] === 'Project') {
    return (
      <span className="relative inline-flex w-[14rem]">
        <select className={`${filterControl} w-[14rem]`} style={height} value={oneValue} disabled={locked} aria-label={`${label} value`} title={title} onChange={(event) => onChange(event.target.value)}>
          {!oneValue && <option value="">Pick a project…</option>}
          {liveProjects().map((item) => (
            <option key={item.id} value={item.id}>
              {String(item.name ?? item.id)}
            </option>
          ))}
        </select>
      </span>
    );
  }
  if (shape.kind === 'choice' && !multi) {
    return (
      <span className="relative inline-flex w-[12rem]">
        <select className={`${filterControl} w-[12rem]`} style={height} value={oneValue} disabled={locked} aria-label={`${label} value`} title={pending ? 'Pick the value this counts.' : title} onChange={(event) => onChange(event.target.value)}>
          {!oneValue && <option value="">Pick a value…</option>}
          {fieldChoices(shape.by).map((item) => (
            <option key={item.code} value={item.code}>
              {item.label}
            </option>
          ))}
        </select>
      </span>
    );
  }
  if (shape.kind === 'choice' || (pickSource(shape) && filter.op !== 'contains')) {
    return <BrickPick shape={shape} value={filter.value} multi={multi} projectId={projectId} locked={locked} label={label} title={title} onChange={onChange} />;
  }
  if (shape.kind === 'checkbox') {
    return (
      <span className="relative inline-flex w-[8rem]">
        <select className={`${filterControl} w-[8rem]`} style={height} value={oneValue} disabled={locked} aria-label={`${label} value`} title={title} onChange={(event) => onChange(event.target.value)}>
          {!oneValue && <option value="">Pick a value…</option>}
          <option value="true">Yes</option>
          <option value="false">No</option>
        </select>
      </span>
    );
  }
  return <TextValue value={filter.value} multi={multi} locked={locked} label={label} title={title} onChange={onChange} />;
}
