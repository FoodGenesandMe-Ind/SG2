import {
  choiceOptions,
  resolveTableConfig,
  type EffectiveField,
  type FilterGroup,
  type FilterMatch,
  type QueryDef,
  type QueryShow,
  type StatusDisplay,
  type SummaryKind,
} from '@sgp/mock-data';
import { Fragment, useState, type ReactNode } from 'react';
import { FieldRow, PlaceList, type ListPlace } from './fieldRows';
import { FilterGroupsEditor } from './filterEditor';
import { filterFieldOf, filterProblem } from './filterFields';
import { mentionsThisRecord } from './filterMatch';
import { FlipList } from './FlipList';
import { fieldSystemName } from './formulaEditor';
import { HopSelect } from './hopPicker';
import { Icon } from './Icon';
import { fieldsFor, linkBack, queryableTableCodes, queryFromTab, splitHeaderChoices, summaryKinds, thisRecordLabel } from './queryEngine';
import { fieldsWithReverse, hopChildren, hopLink, relatedField } from './relatedFields';
import { nameKey } from './records';
import { isChoiceField } from './StatusPill';

const height = { height: 'var(--sgp-row-compact)' };
const control = 'min-w-0 rounded-md border border-line-strong bg-surface-sunken px-2 text-sm text-fg outline-none focus:border-accent';

/** A query being built. Later steps stay empty until the one before them is chosen. */
export interface QueryDraft {
  /** How creation starts. Absent until step 1 is chosen. */
  path?: 'quick' | 'scratch';
  /** When path is quick: the detail-tab label that filled the filters. */
  quickTab?: string;
  table: string;
  filterGroups: FilterGroup[];
  groupMatch: FilterMatch;
  result?: 'summary' | 'one_record' | 'list';
  summaryField?: string;
  summaryKind?: Exclude<SummaryKind, 'none'>;
  summaryValue?: string;
  sortField?: string;
  sortDirection?: 'asc' | 'desc';
  showField?: string;
  /** Fields listed beside the record name when a summary or list opens. Absent until chosen. */
  detailFields?: string[];
  /** List or Status field: one column per value. Absent: one column. */
  splitBy?: string;
  /** With splitBy: only these values, in this order. Absent: every value the linked records use, in the project's order. */
  splitValues?: string[];
  /** With splitBy on a Status or a List where a value has an icon: how each column header names its value. Absent: plain name. */
  splitHeader?: StatusDisplay;
}

export function emptyQueryDraft(): QueryDraft {
  return { table: '', filterGroups: [], groupMatch: 'all' };
}

function filtersReady(draft: QueryDraft) {
  const filters = draft.filterGroups.flatMap((group) => group.filters);
  const fields = fieldsWithReverse(draft.table, null);
  return filters.length > 0 && filters.every((filter) => !filterProblem(filter, filterFieldOf(filter.field, fields, null), draft.table, null));
}

function clearShow(draft: QueryDraft): QueryDraft {
  return {
    ...draft,
    result: undefined,
    summaryField: undefined,
    summaryKind: undefined,
    summaryValue: undefined,
    sortField: undefined,
    sortDirection: undefined,
    showField: undefined,
    detailFields: undefined,
    splitBy: undefined,
    splitValues: undefined,
    splitHeader: undefined,
  };
}

/** The next thing a new query field still needs, or '' when it can be added. */
export function queryDraftHint(draft: QueryDraft | null, projectId: string | null = null): string {
  if (!draft?.path) return 'Choose Quick Start Examples or Build from scratch.';
  if (draft.path === 'quick' && !draft.table) return 'Pick a link to start from.';
  if (!draft.table) return 'Pick the table this field reads from.';
  if (!filtersReady(draft)) return 'Finish the filter: pick its field, how it compares, and the value.';
  if (!draft.result) return 'Pick what the field shows.';
  if (draft.result === 'summary') {
    if (!draft.summaryField) return 'Pick the field to sum up.';
    if (!draft.summaryKind) return 'Pick how that field is summarized.';
    if (draft.summaryKind === 'percentage') {
      const linked = fieldsFor(draft.table, { table: draft.table, projectId });
      const field = linked.find((item) => item.api_name === draft.summaryField) ?? (draft.summaryField.includes('.') ? relatedField(draft.summaryField, linked, projectId) : undefined);
      if (field && isChoiceField(field) && !draft.summaryValue) return 'Pick the value the percentage counts.';
    }
  }
  if (draft.result === 'one_record') {
    if (!draft.sortField) return 'Pick the field that decides which record is first.';
    if (!draft.sortDirection) return 'Pick ascending or descending.';
    // Absent showField means the record's name — that is a complete choice.
  }
  return '';
}

export function queryDraftReady(draft: QueryDraft | null, projectId: string | null = null) {
  return !!draft && queryDraftHint(draft, projectId) === '';
}

export function queryFromDraft(draft: QueryDraft): QueryDef {
  const show: QueryShow =
    draft.result === 'one_record'
      ? { kind: 'one_record', sort: [{ field: draft.sortField ?? 'id', direction: draft.sortDirection ?? 'desc' }], showField: draft.showField }
      : draft.result === 'list'
        ? { kind: 'list' }
        : { kind: 'summary', field: draft.summaryField ?? 'id', summary: draft.summaryKind ?? 'record_count', value: draft.summaryValue };
  const detailFields =
    draft.result === 'one_record'
      ? undefined
      : (draft.detailFields ?? (draft.result === 'summary' && draft.summaryField ? [draft.summaryField] : []));
  return {
    table: draft.table,
    filterGroups: draft.filterGroups,
    groupMatch: draft.groupMatch,
    show,
    detailFields,
    splitBy: draft.splitBy || undefined,
    splitValues: draft.splitBy ? draft.splitValues : undefined,
    splitHeader: draft.splitBy && draft.splitHeader ? draft.splitHeader : undefined,
  };
}

/** Rebuild the create/edit steps from a saved query so the numbered form stays as left. */
export function draftFromQuery(query: QueryDef, path: QueryDraft['path'] = 'scratch', quickTab?: string): QueryDraft {
  const show = query.show;
  const base: QueryDraft = {
    path,
    quickTab,
    table: query.table,
    filterGroups: query.filterGroups ?? [],
    groupMatch: query.groupMatch ?? 'all',
    detailFields: query.detailFields,
    splitBy: query.splitBy,
    splitValues: query.splitValues,
    splitHeader: query.splitHeader === 'name' ? undefined : query.splitHeader,
  };
  if (!show) return base;
  if (show.kind === 'list') return { ...base, result: 'list' };
  if (show.kind === 'one_record') {
    return {
      ...base,
      result: 'one_record',
      sortField: show.sort[0]?.field,
      sortDirection: show.sort[0]?.direction,
      showField: show.showField,
    };
  }
  return {
    ...base,
    result: 'summary',
    summaryField: show.field,
    summaryKind: show.summary,
    summaryValue: show.value,
  };
}

function blankGroup(): FilterGroup {
  return { id: `fg-new-${Date.now()}`, match: 'all', filters: [{ field: '', op: 'is' }] };
}

type StepKey =
  | 'path'
  | 'quickLink'
  | 'recordsFrom'
  | 'where'
  | 'result'
  | 'summaryField'
  | 'summaryKind'
  | 'summaryValue'
  | 'sortField'
  | 'sortDirection'
  | 'showField'
  | 'splitBy'
  | 'splitHeader'
  | 'detailFields';

function stepCopy(key: StepKey, who: string): { title: string; why: string } {
  switch (key) {
    case 'path':
      return {
        title: 'How to start',
        why: 'Pick a shortcut from a link on this record, or build the query yourself one choice at a time.',
      };
    case 'quickLink':
      return {
        title: 'Start from a link',
        why: `These are the same links as on a ${who}'s detail page. Picking one fills which table to read and how each row ties back to This ${who}.`,
      };
    case 'recordsFrom':
      return {
        title: 'Records from',
        why: 'Choose the table this field reads. Later steps filter those records and decide what shows in the cell.',
      };
    case 'where':
      return {
        title: 'Where',
        why: `Limit which records count. Use This ${who} (or one of its links) so each row of the page gets its own result.`,
      };
    case 'result':
      return {
        title: 'What it shows',
        why: 'A summary turns many records into one value or bar; one record picks a single linked record; a list keeps them as a list.',
      };
    case 'summaryField':
      return {
        title: 'Field to sum up',
        why: 'The field on the linked records that the summary reads, for example Status or Bid days.',
      };
    case 'summaryKind':
      return {
        title: 'Summarize as',
        why: 'How that field becomes the cell: a count, a percentage, a status bar, a sum, and the other column-summary kinds.',
      };
    case 'summaryValue':
      return {
        title: 'Value counted',
        why: 'For a percentage, only records with this exact value count toward the share.',
      };
    case 'sortField':
      return {
        title: 'Pick the record by',
        why: 'Which field decides which linked record is first, for example Submitted or Date created.',
      };
    case 'sortDirection':
      return {
        title: 'Direction',
        why: 'Descending puts newest or largest first; ascending puts oldest or smallest first.',
      };
    case 'showField':
      return {
        title: 'Show its',
        why: 'Which field of that one record the cell shows, for example Version or Status.',
      };
    case 'detailFields':
      return {
        title: 'Listed when it opens',
        why: 'The record’s name is always listed first. Tick the fields to show beside it when the cell opens, drag the grips to set their order, and open a link with + to list a field of the record it points to.',
      };
    case 'splitBy':
      return {
        title: 'One column per value of',
        why: 'Leave this as one column, or pick a List or Status field. Each value you leave on becomes its own column, for example one column per Stage.',
      };
    case 'splitHeader':
      return {
        title: 'Column headers',
        why: 'The query field’s name sits once in a row above its columns, and each column is headed by its value. Choose how a value reads: its plain name, a pill, or only its icon.',
      };
  }
}

function examplesFor(key: StepKey, who: string, ownerTable: string, projectId: string | null): [string, string] {
  const tabs = resolveTableConfig(ownerTable, projectId)?.detailTabs ?? [];
  const first = tabs[0]?.label ?? 'Tasks';
  const second = tabs[1]?.label ?? 'Versions';
  switch (key) {
    case 'path':
      return [
        `Quick Start Examples: pick ${first} to fill “Link is This ${who}” for you.`,
        'Build from scratch: choose the table and every filter yourself.',
      ];
    case 'quickLink':
      return [
        `${first}: reads that linked table, filtered to This ${who}.`,
        `${second}: same idea for a different link, with its own path.`,
      ];
    case 'recordsFrom':
      return [`${first} — then filter them to This ${who}.`, `${second} — for example to show the latest one.`];
    case 'where':
      return [`Link is This ${who}.`, 'Status is Approved (and Stage is Animation).'];
    case 'result':
      return ['A summary — for example a status breakdown bar.', 'One record — for example the latest approved version.'];
    case 'summaryField':
      return ['Status — then summarize as a breakdown or percentage.', 'Bid days — then summarize as a sum or average.'];
    case 'summaryKind':
      return ['Status breakdown — a bar of every status.', 'Percentage — the share whose status is Approved.'];
    case 'summaryValue':
      return ['Approved — share of tasks that are approved.', 'In Progress — share that are still in progress.'];
    case 'sortField':
      return ['Submitted — newest version first when descending.', 'Date created — oldest record first when ascending.'];
    case 'sortDirection':
      return ['Descending — newest or largest first.', 'Ascending — oldest or smallest first.'];
    case 'showField':
      return ['Version — the version name in the cell.', 'Status — that record’s status in the cell.'];
    case 'detailFields':
      return ['Status and Assigned to — a status pill and who it is assigned to.', 'Bid — the bid beside the name, and nothing else.'];
    case 'splitBy':
      return ['Stage — one column for Layout, Animation, Lighting, and each other stage.', 'No split — the summary stays in a single column.'];
    case 'splitHeader':
      return ['Icon only — each stage column is headed by its icon, with the name in the tooltip.', 'Pill with short name — each column is headed by a colored ANM, LAY, or FIN.'];
  }
}

function StepExamples({ stepKey, who, ownerTable, projectId }: { stepKey: StepKey; who: string; ownerTable: string; projectId: string | null }) {
  const [open, setOpen] = useState(false);
  const [a, b] = examplesFor(stepKey, who, ownerTable, projectId);
  return (
    <span className="relative inline-flex">
      <button
        type="button"
        className="flex size-5 items-center justify-center rounded-sm text-fg-subtle hover:bg-row-hover hover:text-fg"
        aria-expanded={open}
        aria-label={open ? 'Hide examples' : 'Show examples'}
        title={open ? 'Examples are open. Click to hide them.' : 'Show two examples of selections you could make for this step.'}
        onClick={() => setOpen((current) => !current)}
      >
        <Icon name="lightbulb" size={12} />
      </button>
      {open && (
        <div
          className="absolute top-full left-0 z-20 mt-1 w-72 rounded-md border border-line-strong bg-surface-raised p-2 text-sm text-fg shadow-[var(--sgp-shadow-overlay)]"
          role="note"
          aria-label="Examples"
        >
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-fg-subtle">Examples</p>
          <ol className="flex list-decimal flex-col gap-1.5 pl-4">
            <li>{a}</li>
            <li>{b}</li>
          </ol>
        </div>
      )}
    </span>
  );
}

function Step({
  number,
  stepKey,
  who,
  ownerTable,
  projectId,
  children,
}: {
  number: number;
  stepKey: StepKey;
  who: string;
  ownerTable: string;
  projectId: string | null;
  children: ReactNode;
}) {
  const copy = stepCopy(stepKey, who);
  return (
    <section className="flex flex-col gap-2" aria-label={`Step ${number}: ${copy.title}`}>
      <div className="flex items-start gap-2">
        <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-accent-subtle text-xs font-semibold text-fg" aria-hidden>
          {number}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <h4 className="text-sm font-semibold text-fg">{copy.title}</h4>
            <StepExamples stepKey={stepKey} who={who} ownerTable={ownerTable} projectId={projectId} />
          </div>
          <p className="text-sm text-fg-muted">{copy.why}</p>
        </div>
      </div>
      <div className="pl-7">{children}</div>
    </section>
  );
}

/** The steps that define a new query field, each one appearing only after the previous is chosen. */
export function QuerySetup({
  ownerTable,
  projectId,
  ownerFields,
  draft,
  onChange,
}: {
  ownerTable: string;
  projectId: string | null;
  ownerFields: EffectiveField[];
  draft: QueryDraft;
  onChange: (draft: QueryDraft) => void;
}) {
  const who = thisRecordLabel(ownerTable);
  const tabs = resolveTableConfig(ownerTable, projectId)?.detailTabs ?? [];
  const linked = draft.table ? fieldsFor(draft.table, { table: ownerTable, projectId }) : [];
  const summarized = draft.summaryField ? linked.find((field) => field.api_name === draft.summaryField) ?? relatedField(draft.summaryField, linked, projectId) : undefined;
  const kinds = summaryKinds(summarized, linked);
  const whereDone = !!draft.table && filtersReady(draft);
  const set = (patch: Partial<QueryDraft>) => onChange({ ...draft, ...patch });
  let step = 0;
  const next = () => ++step;

  return (
    <div className="flex flex-col gap-4">
      <Step number={next()} stepKey="path" who={who} ownerTable={ownerTable} projectId={projectId}>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={`rounded-md border px-3 text-sm ${draft.path === 'quick' ? 'border-accent bg-accent-subtle' : 'border-line-strong hover:bg-row-hover'}`}
            style={height}
            aria-pressed={draft.path === 'quick'}
            title={
              draft.path === 'quick'
                ? 'Quick Start Examples is selected. Pick a link below, or choose Build from scratch instead.'
                : 'Start from a link on this record. The filters fill in for you; you still choose what the cell shows.'
            }
            onClick={() => onChange({ ...emptyQueryDraft(), path: 'quick' })}
          >
            Quick Start Examples
          </button>
          <button
            type="button"
            className={`rounded-md border px-3 text-sm ${draft.path === 'scratch' ? 'border-accent bg-accent-subtle' : 'border-line-strong hover:bg-row-hover'}`}
            style={height}
            aria-pressed={draft.path === 'scratch'}
            title={
              draft.path === 'scratch'
                ? 'Build from scratch is selected. Pick the table below, then each later step.'
                : 'Build the query yourself: table, filters, then what the cell shows.'
            }
            onClick={() => onChange({ ...emptyQueryDraft(), path: 'scratch' })}
          >
            Build from scratch
          </button>
        </div>
      </Step>

      {draft.path === 'quick' && (
        <Step number={next()} stepKey="quickLink" who={who} ownerTable={ownerTable} projectId={projectId}>
          {tabs.length === 0 ? (
            <p className="text-sm text-fg-muted">This table has no detail links to start from. Use Build from scratch instead.</p>
          ) : (
            <div className="flex flex-wrap gap-1">
              {tabs.map((tab) => {
                const selected = draft.quickTab === tab.label;
                return (
                  <button
                    key={tab.label}
                    type="button"
                    className={`rounded-md border px-2 text-sm ${selected ? 'border-accent bg-accent-subtle' : 'border-line-strong hover:bg-row-hover'}`}
                    style={height}
                    aria-pressed={selected}
                    title={`Fill the filters from the ${tab.label} link on this ${who}. You still choose what the cell shows.`}
                    onClick={() => {
                      const nextQuery = queryFromTab(ownerTable, tab, projectId);
                      onChange(
                        clearShow({
                          path: 'quick',
                          quickTab: tab.label,
                          table: nextQuery.table,
                          filterGroups: nextQuery.filterGroups ?? [blankGroup()],
                          groupMatch: nextQuery.groupMatch ?? 'all',
                        }),
                      );
                    }}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          )}
        </Step>
      )}

      {draft.path === 'scratch' && (
        <Step number={next()} stepKey="recordsFrom" who={who} ownerTable={ownerTable} projectId={projectId}>
          <select
            className={control}
            style={height}
            value={draft.table}
            aria-label="Records from"
            title={draft.table ? `This field reads ${resolveTableConfig(draft.table, projectId)?.label ?? draft.table}.` : 'Pick the table this field reads records from.'}
            onChange={(event) => {
              const nextTable = event.target.value;
              const back = nextTable ? linkBack(ownerTable, nextTable, projectId) : null;
              onChange(
                clearShow({
                  path: 'scratch',
                  table: nextTable,
                  filterGroups: nextTable
                    ? [{ id: `fg-new-${Date.now()}`, match: 'all', filters: back ? [back] : [{ field: '', op: 'is' }] }]
                    : [],
                  groupMatch: 'all',
                }),
              );
            }}
          >
            <option value="">Pick a table…</option>
            {queryableTableCodes().map((code) => (
              <option key={code} value={code}>
                {resolveTableConfig(code, projectId)?.label ?? code}
              </option>
            ))}
          </select>
        </Step>
      )}

      {draft.path && draft.table && (
        <Step number={next()} stepKey="where" who={who} ownerTable={ownerTable} projectId={projectId}>
          <FilterGroupsEditor
            table={draft.table}
            fields={linked}
            projectId={projectId}
            groupMatch={draft.groupMatch}
            groups={draft.filterGroups}
            thisRecord={{ label: who, table: ownerTable, fields: ownerFields }}
            // Guided step-by-step ops only while building blank filters. Saved queries and link-back defaults already
            // have operators and values; treating them as guided hid "is" behind "Pick how it compares…".
            guided={draft.path === 'scratch' && !draft.filterGroups.some((group) => group.filters.some((filter) => filter.field && filter.value !== undefined))}
            onChange={(nextGroups) => set({ filterGroups: nextGroups.groups, groupMatch: nextGroups.groupMatch })}
          />
          {filtersReady(draft) && !mentionsThisRecord(draft.filterGroups) && (
            <p className="mt-2 text-sm text-fg-muted" role="status">
              This shows the same result on every row. Add a filter for This {who} so each row reads its own records.
            </p>
          )}
        </Step>
      )}

      {whereDone && (
        <Step number={next()} stepKey="result" who={who} ownerTable={ownerTable} projectId={projectId}>
          <select
            className={control}
            style={height}
            value={draft.result ?? ''}
            aria-label="What it shows"
            title={draft.result ? 'What the matching records become in the cell.' : 'Pick what the matching records become in the cell.'}
            onChange={(event) => {
              const result = event.target.value as QueryDraft['result'];
              set({
                result: result || undefined,
                summaryField: undefined,
                summaryKind: undefined,
                summaryValue: undefined,
                sortField: undefined,
                sortDirection: undefined,
                showField: undefined,
              });
            }}
          >
            <option value="">Pick what it shows…</option>
            <option value="summary">A summary</option>
            <option value="one_record">One record</option>
            <option value="list">A list</option>
          </select>
        </Step>
      )}

      {whereDone && draft.result === 'summary' && (
        <Step number={next()} stepKey="summaryField" who={who} ownerTable={ownerTable} projectId={projectId}>
          <HopSelect
            fields={linked.filter((field) => field.type !== 'query')}
            projectId={projectId}
            value={draft.summaryField ?? ''}
            placeholder="Pick a field…"
            ariaLabel="Field to sum up"
            className={`${control} w-full`}
            title={draft.summaryField ? 'The field the summary reads. Open a link to use one of its fields.' : 'Pick the field the summary reads.'}
            leaf={(field) => field.type !== 'query'}
            onChange={(code) => set({ summaryField: code, summaryKind: undefined, summaryValue: undefined })}
          />
        </Step>
      )}

      {whereDone && draft.result === 'summary' && draft.summaryField && (
        <Step number={next()} stepKey="summaryKind" who={who} ownerTable={ownerTable} projectId={projectId}>
          <select
            className={control}
            style={height}
            value={draft.summaryKind ?? ''}
            aria-label="Summarize as"
            title={draft.summaryKind ? 'How the field is summarized.' : 'Pick how the field is summarized.'}
            onChange={(event) => {
              const summaryKind = (event.target.value || undefined) as QueryDraft['summaryKind'];
              set({ summaryKind, summaryValue: undefined });
            }}
          >
            <option value="">Pick how it is summarized…</option>
            {kinds.map((option) => (
              <option key={option.kind} value={option.kind}>
                {option.label}
              </option>
            ))}
          </select>
        </Step>
      )}

      {whereDone && draft.result === 'summary' && draft.summaryKind === 'percentage' && summarized && isChoiceField(summarized) && (
        <Step number={next()} stepKey="summaryValue" who={who} ownerTable={ownerTable} projectId={projectId}>
          <select
            className={control}
            style={height}
            value={draft.summaryValue ?? ''}
            aria-label="Value counted"
            title={draft.summaryValue ? `The share whose ${summarized.label} is this value.` : `Pick the ${summarized.label} the percentage counts.`}
            onChange={(event) => set({ summaryValue: event.target.value || undefined })}
          >
            <option value="">Pick a value…</option>
            {choiceOptions(summarized).map((value) => (
              <option key={value.code} value={value.code}>
                {value.label}
              </option>
            ))}
          </select>
        </Step>
      )}

      {whereDone && draft.result === 'one_record' && (
        <Step number={next()} stepKey="sortField" who={who} ownerTable={ownerTable} projectId={projectId}>
          <HopSelect
            fields={linked}
            projectId={projectId}
            value={draft.sortField ?? ''}
            placeholder="Pick a field…"
            ariaLabel="Order for the one record"
            className={`${control} w-full`}
            title={draft.sortField ? 'The field that decides which record is first.' : 'Pick the field that decides which record is first.'}
            onChange={(code) => set({ sortField: code, sortDirection: undefined, showField: undefined })}
          />
        </Step>
      )}

      {whereDone && draft.result === 'one_record' && draft.sortField && (
        <Step number={next()} stepKey="sortDirection" who={who} ownerTable={ownerTable} projectId={projectId}>
          <select
            className={control}
            style={height}
            value={draft.sortDirection ?? ''}
            aria-label="Direction"
            title={draft.sortDirection ? 'Ascending or descending.' : 'Pick ascending or descending. Newest or largest first is descending.'}
            onChange={(event) => set({ sortDirection: (event.target.value || undefined) as QueryDraft['sortDirection'], showField: undefined })}
          >
            <option value="">Pick a direction…</option>
            <option value="desc">Descending</option>
            <option value="asc">Ascending</option>
          </select>
        </Step>
      )}

      {whereDone && draft.result === 'one_record' && draft.sortDirection && (
        <Step number={next()} stepKey="showField" who={who} ownerTable={ownerTable} projectId={projectId}>
          <HopSelect
            fields={linked}
            projectId={projectId}
            value={draft.showField ?? ''}
            placeholder="Name (default)"
            ariaLabel="Field of the one record"
            className={`${control} w-full`}
            title={
              draft.showField
                ? 'The field of that record the cell shows. Clear to show the record name.'
                : 'Optional. Leave as Name to show the record name, or pick another field.'
            }
            onChange={(code) => set({ showField: code || undefined })}
          />
        </Step>
      )}

      {whereDone && queryDraftReady(draft, projectId) && (
        <Step number={next()} stepKey="splitBy" who={who} ownerTable={ownerTable} projectId={projectId}>
          <SplitByChoice draft={draft} fields={linked} onChange={set} />
        </Step>
      )}

      {/* Only a Status, or a List whose values have icons, can be headed any way but its plain name. */}
      {whereDone && queryDraftReady(draft, projectId) && splitHeaderChoices(linked.find((field) => field.api_name === draft.splitBy)) && (
        <Step number={next()} stepKey="splitHeader" who={who} ownerTable={ownerTable} projectId={projectId}>
          <SplitHeaderChoice draft={draft} field={linked.find((field) => field.api_name === draft.splitBy)!} onChange={set} />
        </Step>
      )}

      {whereDone && draft.result && draft.result !== 'one_record' && queryDraftReady(draft, projectId) && (
        <Step number={next()} stepKey="detailFields" who={who} ownerTable={ownerTable} projectId={projectId}>
          <DetailFieldPicker draft={draft} fields={linked} projectId={projectId} onChange={(detailFields) => set({ detailFields })} />
        </Step>
      )}
    </div>
  );
}

const SPLIT_HEADERS: Array<{ id: 'name' | StatusDisplay; label: string; title: string }> = [
  { id: 'name', label: 'Name', title: 'Each column is headed by its value’s plain name.' },
  { id: 'long', label: 'Pill with name', title: 'Each column is headed by its value as a colored pill with its full name.' },
  { id: 'short', label: 'Pill with short name', title: 'Each column is headed by its value as a colored pill with its short name.' },
  { id: 'icon', label: 'Icon only', title: 'Each column is headed by only its icon; the name is in the tooltip.' },
];

/** How each split column's header reads its value. Offered only for a Status, or a List whose values have icons. */
function SplitHeaderChoice({
  draft,
  field,
  onChange,
}: {
  draft: QueryDraft;
  field: EffectiveField;
  onChange: (patch: Partial<QueryDraft>) => void;
}) {
  const current = draft.splitHeader ?? 'name';
  return (
    <fieldset className="flex flex-col gap-1.5 text-sm">
      <legend className="mb-1 text-fg-muted">{field.label} values read as</legend>
      {SPLIT_HEADERS.map((item) => (
        <label
          key={item.id}
          className="flex cursor-pointer items-center gap-2"
          title={current === item.id ? `${field.label} column headers read as ${item.label}. ${item.title}` : `Click to head each column as ${item.label}. ${item.title}`}
        >
          <input
            type="radio"
            name="split-header"
            className="accent-[var(--sgp-color-accent)]"
            checked={current === item.id}
            onChange={() => onChange({ splitHeader: item.id === 'name' ? undefined : item.id })}
          />
          {item.label}
        </label>
      ))}
    </fieldset>
  );
}

/** One column for the whole result, or one column per value of a List or Status field. */
function SplitByChoice({
  draft,
  fields,
  onChange,
}: {
  draft: QueryDraft;
  fields: EffectiveField[];
  onChange: (patch: Partial<QueryDraft>) => void;
}) {
  const choices = fields.filter(isChoiceField);
  const splitField = choices.find((field) => field.api_name === draft.splitBy);
  const values = splitField ? choiceOptions(splitField) : [];
  const selected = draft.splitValues ?? values.map((value) => value.code);
  const allOn = !draft.splitValues;
  return (
    <div className="flex flex-col gap-2">
      <select
        className={control}
        style={height}
        value={draft.splitBy ?? ''}
        aria-label="One column per value of"
        disabled={choices.length === 0}
        title={
          choices.length === 0
            ? 'The linked table has no List or Status field to split by, so this stays one column.'
            : draft.splitBy
              ? `One column for each value of ${splitField?.label ?? draft.splitBy}. Choose No split for a single column.`
              : 'No split: one column. Pick a List or Status field to make one column per value.'
        }
        onChange={(event) => onChange({ splitBy: event.target.value || undefined, splitValues: undefined, splitHeader: undefined })}
      >
        <option value="">No split: one column</option>
        {choices.map((field) => (
          <option key={field.api_name} value={field.api_name}>
            {field.label} ({fieldSystemName(field)})
          </option>
        ))}
      </select>
      {splitField && (
        <fieldset className="flex flex-col gap-1 text-sm">
          <legend className="mb-1 text-fg-muted">
            {allOn
              ? `Every ${splitField.label} value the linked records use gets a column, in the order of ${splitField.label}. A new value gets a column too. Turn one off to choose the columns yourself.`
              : `Only the ${splitField.label} values left on get a column, in the order of ${splitField.label}. Turn them all on to follow every value again, including new values.`}
          </legend>
          {values.length === 0 && <p className="text-fg-muted">{splitField.label} has no values yet, so there is no column to show.</p>}
          {values.map((value) => {
            const on = selected.includes(value.code);
            return (
              <label
                key={value.code}
                className="flex items-center gap-2"
                title={on ? `${value.label} has its own column. Click to leave it out.` : `Click to give ${value.label} its own column.`}
              >
                <input
                  type="checkbox"
                  className="accent-[var(--sgp-color-accent)]"
                  checked={on}
                  onChange={() => {
                    const next = on ? selected.filter((code) => code !== value.code) : [...selected, value.code];
                    const ordered = values.map((item) => item.code).filter((code) => next.includes(code));
                    onChange({ splitValues: ordered.length === values.length ? undefined : ordered });
                  }}
                />
                {value.label}
              </label>
            );
          })}
        </fieldset>
      )}
    </div>
  );
}

/**
 * Fields beside the record name when a summary or list opens, laid out as in Configure > Display: shown fields with
 * grips to set their order, Not shown below, and a + on every link to reach the fields of the records it points to.
 */
function DetailFieldPicker({
  draft,
  fields,
  projectId,
  onChange,
}: {
  draft: QueryDraft;
  fields: EffectiveField[];
  projectId: string | null;
  onChange: (detailFields: string[]) => void;
}) {
  const [openLinks, setOpenLinks] = useState<string[]>([]);
  const nameCode = nameKey(draft.table);
  const nameField = fields.find((field) => field.api_name === nameCode);
  const listed = draft.detailFields ?? (draft.result === 'summary' && draft.summaryField ? [draft.summaryField] : []);
  const isShown = (code: string) => listed.includes(code);
  const toggle = (code: string) => onChange(isShown(code) ? listed.filter((item) => item !== code) : [...listed, code]);
  const resolve = (code: string) => (code.includes('.') ? relatedField(code, fields, projectId) : fields.find((field) => field.api_name === code));
  const shownItems = listed.map(resolve).filter((field): field is EffectiveField => !!field);
  const rest = fields.filter((field) => !isShown(field.api_name) && field.api_name !== nameCode && field.type !== 'query');
  const place: ListPlace = { id: 'detail', order: listed, setOrder: onChange };
  const toggleOpen = (code: string) => setOpenLinks((all) => (all.includes(code) ? all.filter((item) => item !== code) : [...all, code]));

  const row = (item: EffectiveField, extra?: Partial<Parameters<typeof FieldRow>[0]>, inShown = false): ReactNode => {
    const branch = item.related?.field === '';
    const opens = branch || !!hopLink(item);
    const open = opens && openLinks.includes(item.api_name);
    const shownThrough = opens ? listed.filter((code) => code.startsWith(`${item.api_name}.`)) : [];
    const fieldRow = (
      <FieldRow
        key={item.api_name}
        field={item}
        // Under its link a field reads by its own name; in Show it reads by its full path so two Names stay apart.
        label={inShown ? undefined : item.related?.fieldLabel || undefined}
        dot={
          shownThrough.length
            ? `${shownThrough.length} ${shownThrough.length === 1 ? 'field' : 'fields'} of ${item.label} ${shownThrough.length === 1 ? 'is' : 'are'} listed through it.`
            : undefined
        }
        show={{
          checked: isShown,
          toggle,
          locked: () => branch,
          lockedTitle: 'Open this to pick a field. A table name is not itself a field to list.',
        }}
        selected={false}
        onSelect={() => {}}
        expand={
          opens
            ? {
                open,
                onToggle: () => toggleOpen(item.api_name),
                title: open
                  ? `${item.label} is open, showing the fields of the record it links to. Click to close it.`
                  : `${item.label} links to other records. Click to see their fields and pick one to list.`,
              }
            : undefined
        }
        {...extra}
      />
    );
    if (!open) return fieldRow;
    const children = hopChildren(item, projectId).filter((child) => child.type !== 'query');
    return (
      <Fragment key={item.api_name}>
        {fieldRow}
        <div role="group" aria-label={`Fields of ${item.label}`} className="ml-5 border-l border-line pl-1">
          {children.map((child) => row(child))}
          {children.length === 0 && <p className="px-2 py-1 text-xs text-fg-subtle">No fields to show from here.</p>}
        </div>
      </Fragment>
    );
  };

  return (
    <FlipList resetKey="detail" className="max-h-96 overflow-auto overscroll-contain rounded-md border border-line p-2">
      <p className="flex items-center gap-1.5 py-1 pr-2 pl-0.5 text-xs text-fg-subtle">
        <span className="w-5 shrink-0" />
        <span className="w-4 shrink-0" />
        <span className="w-9 shrink-0 text-center">Show</span>
        <span>Field</span>
      </p>
      {nameField &&
        row(nameField, {
          show: { checked: () => true, toggle: () => {}, locked: () => true, lockedTitle: `${nameField.label} is always listed first.` },
          expand: undefined,
        })}
      <PlaceList place={place} items={shownItems} first={!nameField} renderRow={(item, drag) => row(item, { drag }, true)} />
      {rest.length > 0 && <p className="mt-3 border-t border-line px-2 pt-2 pb-1 text-xs font-semibold text-fg-muted">Not shown</p>}
      {rest.map((item) => row(item))}
    </FlipList>
  );
}
