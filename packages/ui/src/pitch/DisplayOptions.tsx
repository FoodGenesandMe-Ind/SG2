import type {
  ConditionalFormat,
  DateFormat,
  EffectiveField,
  LinkDisplay,
  GroupLevel,
  NumberDisplay,
  PersonPart,
  StatusDisplay,
  SummaryKind,
  SummaryPlaces,
  SummarySetting,
  TableView,
} from '@sgp/mock-data';
import { DEFAULT_SUMMARY_PLACES, defaultPercentageValue, percentageValues, summaryOption, summaryOptions, summaryPlaces } from './summaries';
import { Fragment, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { kindOf } from './conditionalFormat';
import { DATE_FORMATS } from './dates';
import { fieldSystemName } from './formulaEditor';
import { Icon } from './Icon';
import { VIEW_ICON } from './tablePage';
import { CURRENCIES, DISPLAY_STYLES, formatNumber } from './numberDisplay';
import { DEFAULT_PERSON_PARTS } from './people';
import { choiceDisplay, isShotView, VIEW_NAME, withFieldEntry, withViewDisplay, type ViewDisplays } from './viewDisplay';
import { canWrap, toggleWrap, type WrapByPlace, type WrapPlace } from './wrap';

const height = { height: 'var(--sgp-row-compact)' };
const DEFAULT_NUMBER: NumberDisplay = { style: 'number', decimals: 0 };
const control = 'min-w-0 rounded-md border border-line-strong bg-surface-sunken px-2 text-sm text-fg outline-none focus:border-accent';

/** The display settings Manage fields edits, per view. Saved with the page. */
export interface DisplayDraft {
  wrap: WrapByPlace;
  viewDisplay: ViewDisplays;
  /** The page's conditional format rules, in order, as edited here. */
  formats: ConditionalFormat[];
  /** The gantt's grouping of its tasks. */
  taskGrouping: GroupLevel[];
}

/** What a view does when it has no setting of its own. */
export interface DisplayDefaults {
  sort: GroupLevel[];
  grouping: GroupLevel[];
  /** Per Status or List field code. */
  statusDisplay: Record<string, StatusDisplay>;
  /** The page's column summaries, by field code. */
  summaries?: Record<string, SummarySetting>;
}

/** What a link to a person can show, in the order the options are listed. */
const PERSON_PARTS: Array<{ id: PersonPart; label: string; what: string; instead?: string }> = [
  { id: 'initials', label: 'Display initials', what: "the person's initials" },
  { id: 'full_name', label: 'Display full name', what: 'the full name', instead: ' It replaces the first name and last initial.' },
  { id: 'short_name', label: 'Display first name + last name initial', what: 'the first name and last initial', instead: ' It replaces the full name.' },
  { id: 'avatar', label: 'Display avatar', what: "the person's avatar", instead: ' A person without one shows initials.' },
];

/** The gantt's rows are one line tall, so nothing wraps there. */
const WRAP_PLACES_OF: Record<TableView, WrapPlace[]> = {
  gantt: [],
  table: ['table'],
  card: ['cardHeader', 'cardBody'],
  thumb: ['thumbInside', 'thumbBelow'],
  kanban: ['kanbanHeader', 'kanbanBody'],
};

/**
 * The display options a field has, by the kind of value it holds, the same for a table's own fields and related ones:
 * text and links to many records wrap; every number (and formula that gives one) has number display; every date (and
 * formula that gives one) has date display; every Status and List shows long names, short names, or icons only, each
 * field on its own; multi_link links can show icons and hyperlinks; a List can also hide its values' icons.
 */
export function displayOptionsOf(field: EffectiveField, fields: EffectiveField[]) {
  const kind = kindOf(field, fields);
  return {
    wrap: canWrap(field),
    number: kind === 'number',
    date: kind === 'date',
    /** Long name, short name, or icon only. Each Status and List field has its own. */
    choice: field.type === 'status' || field.type === 'list',
    multiLink: field.type === 'multi_link' || field.type === 'link',
    person: field.type === 'person' || ((field.type === 'multi_link' || field.type === 'link') && (field.linkTo ?? []).includes('Person')),
    list: field.type === 'list',
  };
}

/** How a Status or List field can show its value. */
function choiceDisplays(list: boolean): Array<{ id: StatusDisplay; label: string; title: string }> {
  const each = list ? 'Each value' : 'Each status';
  return [
    { id: 'long', label: 'Long name', title: `${each} shows its full name.` },
    { id: 'short', label: 'Short name', title: `${each} shows its short name.${list ? ' A value with no short name shows its full name.' : ''}` },
    { id: 'icon', label: 'Icon only', title: `${each} shows only its icon; its name is in the tooltip.${list ? ' A value with no icon shows its short name.' : ''}` },
  ];
}

/** The Display with icon checkbox Link, Multiple links, and List already share. */
function DisplayWithIcon({
  checked,
  disabled,
  title,
  onChange,
}: {
  checked: boolean;
  disabled?: boolean;
  title: string;
  onChange: () => void;
}) {
  return (
    <label className={`flex items-center gap-2 ${disabled ? 'opacity-60' : 'cursor-pointer'}`} title={title}>
      <input
        type="checkbox"
        className="size-3.5 accent-[var(--sgp-color-accent)]"
        checked={checked}
        disabled={disabled}
        onChange={onChange}
      />
      Display with icon
    </label>
  );
}

/** One view's tick box in a row of the grid; null leaves the cell blank. */
interface GridCheck {
  checked: boolean;
  disabled?: boolean;
  title: string;
  onChange: () => void;
}

/** A row of the display grid: a group title, tick boxes, one choice of a group (one pick per column), or a control per view. */
type GridRow =
  | { kind: 'title'; id: string; label: string }
  | { kind: 'check'; id: string; label: string; title: string; cell: (view: TableView) => GridCheck | null }
  | {
      kind: 'choice';
      id: string;
      /** Choices in the same group share a column's single pick. */
      group: string;
      label: ReactNode;
      /** Views the choice is for at all; the others stay blank (a table has no header or body). Absent: every view. */
      applies?: (view: TableView) => boolean;
      /** The choice's name in words, for tooltips and screen readers. */
      text: string;
      title: string;
      picked: (view: TableView) => boolean | null;
      onPick: (view: TableView) => void;
      cellTitle: (view: TableView, picked: boolean) => string;
    }
  | { kind: 'control'; id: string; label: string; cell: (view: TableView, disabled: boolean) => ReactNode };

/**
 * Display options for one field in the open view only: wrap text, status / number / date display. Which views show the
 * field, and where it sits on a card, stay with the field list on the left.
 */
export function FieldViewDisplayOptions({
  field,
  fields,
  view,
  place,
  draft,
  onDraft,
  defaults,
  shown = true,
  focusSummary = false,
}: {
  field: EffectiveField;
  fields: EffectiveField[];
  view: TableView;
  /** Opened from a column's Summary… item: scroll to the summary picker and focus it. */
  focusSummary?: boolean;
  /** For cards, kanban cards, and thumbnails: the part of the card this field was picked in. */
  place?: WrapPlace;
  draft: DisplayDraft;
  onDraft: (change: (current: DisplayDraft) => DisplayDraft) => void;
  defaults: DisplayDefaults;
  /** Whether the field list shows the field; when it does not, nothing here can change. */
  shown?: boolean;
}) {
  const summaryRef = useRef<HTMLSelectElement>(null);
  useEffect(() => {
    if (!focusSummary || !summaryRef.current) return;
    summaryRef.current.scrollIntoView({ block: 'nearest' });
    summaryRef.current.focus();
  }, [focusSummary]);

  const code = field.api_name;
  const options = displayOptionsOf(field, fields);
  // The gantt's rows are one line tall and it has no Total row, so its columns do not wrap or summarize.
  const gantt = view === 'gantt';
  const has = { ...options, wrap: options.wrap && !gantt, summary: !gantt };
  const own = draft.viewDisplay[view];
  const setDisplay = (change: Parameters<typeof withViewDisplay>[2]) =>
    onDraft((current) => ({ ...current, viewDisplay: withViewDisplay(current.viewDisplay, view, change) }));
  const locked = shown
    ? undefined
    : `${field.label} is not shown. Tick Show next to it in the field list to change how it displays.`;
  const viewLabel = `${VIEW_NAME[view]} view`;

  const wrapPlaces = place ? [place] : WRAP_PLACES_OF[view];
  const wraps = wrapPlaces.some((item) => (draft.wrap[item] ?? []).includes(code));
  const setWrap = (value: boolean) =>
    onDraft((current) => {
      let wrap = current.wrap;
      for (const item of wrapPlaces) if ((wrap[item] ?? []).includes(code) !== value) wrap = toggleWrap(wrap, item, code);
      return { ...current, wrap };
    });

  const status = own?.statusDisplay?.[code] ?? choiceDisplay(defaults.statusDisplay, code);
  const numberOf = (): NumberDisplay => own?.numberDisplay?.[code] ?? field.display ?? DEFAULT_NUMBER;
  const money = (display: NumberDisplay) => display.style === 'currency' || display.style === 'accounting';
  const setNumber = (change: Partial<NumberDisplay>) => {
    const next = { ...numberOf(), ...change };
    if (money(next) && !next.currency) next.currency = 'USD';
    setDisplay((current) => ({ ...current, numberDisplay: withFieldEntry(current.numberDisplay, code, next) }));
  };
  const sample = (display: NumberDisplay) => formatNumber(display.style === 'percent' ? 0.125 : 1234.5, display);
  const dateFormat = own?.dateFormat?.[code] ?? 'DD-Mon-YYYY';
  const linkOf = (): LinkDisplay => own?.linkDisplay?.[code] ?? {};
  const setLink = (change: Partial<LinkDisplay>) => {
    const next = { ...linkOf(), ...change };
    const clean: LinkDisplay = {
      // A List keeps its icons on until this view turns them off, so off is stored as false. A link stores on only.
      ...(next.icon === true ? { icon: true } : next.icon === false ? { icon: false } : {}),
      ...(next.hyperlink ? { hyperlink: true } : {}),
      ...(next.countOnly ? { countOnly: true } : {}),
      // The full name alone is what every view starts with, so it is not stored.
      ...(next.person && next.person.join() !== DEFAULT_PERSON_PARTS.join() ? { person: next.person } : {}),
    };
    setDisplay((current) => ({
      ...current,
      linkDisplay: withFieldEntry(current.linkDisplay, code, Object.keys(clean).length ? clean : undefined),
    }));
  };
  const listIconsOn = linkOf().icon !== false;
  const countOnly = !!linkOf().countOnly;
  const countLocked = countOnly ? `Display count only as hyperlink is on, so ${field.label} shows a count, not names. Untick it to use this.` : undefined;

  const personParts = linkOf().person ?? DEFAULT_PERSON_PARTS;
  const setPart = (part: PersonPart) => {
    // A name shows one way or the other, so ticking one of the two takes the other off.
    const other = part === 'full_name' ? 'short_name' : part === 'short_name' ? 'full_name' : undefined;
    const ticked = personParts.includes(part) ? personParts.filter((item) => item !== part) : [...personParts.filter((item) => item !== other), part];
    setLink({ person: PERSON_PARTS.map((item) => item.id).filter((item) => ticked.includes(item)) });
  };

  const pageSummary = defaults.summaries?.[code];
  const summary: SummarySetting = own?.summaries?.[code] ?? pageSummary ?? { kind: 'none' };
  const placeKeys = Object.keys(DEFAULT_SUMMARY_PLACES) as Array<keyof SummaryPlaces>;
  const samePlaces = (a?: SummaryPlaces, b?: SummaryPlaces) => placeKeys.every((key) => summaryPlaces(a)[key] === summaryPlaces(b)[key]);
  const sameSummary = (a?: SummarySetting, b?: SummarySetting) =>
    (a?.kind ?? 'none') === (b?.kind ?? 'none') && a?.value === b?.value && samePlaces(a?.places, b?.places);
  const setSummary = (next: SummarySetting) =>
    setDisplay((current) => ({ ...current, summaries: withFieldEntry(current.summaries, code, sameSummary(next, pageSummary) ? undefined : next) }));
  const summaryGroups = summaryOptions(field, fields);
  const picked = summaryOption(field, fields, summary.kind) ?? summaryGroups[0]!.options[0]!;
  const valueChoices = summary.kind === 'percentage' ? percentageValues(field) : [];
  const summaryValue = summary.value ?? defaultPercentageValue(field);
  const places = summaryPlaces(summary.places);
  const setPlace = (key: keyof SummaryPlaces, value: boolean) => {
    const next = { ...places, [key]: value };
    const { places: _old, ...rest } = summary;
    setSummary(samePlaces(next) ? rest : { ...rest, places: next });
  };
  const placeChoices: Array<{ key: keyof SummaryPlaces; label: string; where: string }> = [
    { key: 'total', label: 'Total row', where: view === 'table' ? 'the Total row under the column headers' : 'the Total bar at the top' },
    { key: 'groups', label: 'Group headers', where: 'each group header, when the view is grouped' },
    ...(view === 'kanban' ? [{ key: 'columns' as const, label: 'Kanban column headers', where: 'the top of each kanban column, for the cards in it' }] : []),
  ];

  if (!Object.values(has).some(Boolean)) {
    return (
      <DisplaySection>
        <p className="text-sm text-fg-subtle">
          {field.label} has no display options in {viewLabel}.
        </p>
      </DisplaySection>
    );
  }

  return (
    <DisplaySection>
      <fieldset
        disabled={!!locked}
        className={`flex flex-col gap-3 rounded-md border border-line p-2.5 text-sm ${locked ? 'opacity-60' : ''}`}
        title={locked}
        aria-label={`Display options in ${viewLabel}`}
      >
        {has.wrap && (
          <label
            className={`flex items-center gap-2 ${locked ? '' : 'cursor-pointer'}`}
            title={
              locked ??
              (wraps
                ? `${field.label} wraps in ${viewLabel}. Untick to keep it on one line.`
                : `${field.label} stays on one line in ${viewLabel}. Tick to wrap it.`)
            }
          >
            <input
              type="checkbox"
              className="size-3.5 accent-[var(--sgp-color-accent)]"
              checked={wraps}
              onChange={() => setWrap(!wraps)}
            />
            Wrap text
          </label>
        )}

        {has.choice && (
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold tracking-wide text-fg-subtle uppercase">{has.list ? 'List display' : 'Status display'}</span>
            {choiceDisplays(has.list).map((item) => (
              <label
                key={item.id}
                className={`flex items-center gap-2 ${locked ? '' : 'cursor-pointer'}`}
                title={
                  locked ??
                  (status === item.id
                    ? `${viewLabel} shows ${field.label} as ${item.label}. ${item.title}`
                    : `Click to show ${field.label} as ${item.label} in ${viewLabel}. ${item.title}`)
                }
              >
                <input
                  type="radio"
                  name={`status-display-${code}-${view}`}
                  className="accent-[var(--sgp-color-accent)]"
                  checked={status === item.id}
                  onChange={() =>
                    setDisplay((current) => ({
                      ...current,
                      statusDisplay: withFieldEntry(current.statusDisplay, code, item.id === choiceDisplay(defaults.statusDisplay, code) ? undefined : item.id),
                    }))
                  }
                />
                {item.label}
              </label>
            ))}
          </div>
        )}

        {has.number && (
          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold tracking-wide text-fg-subtle uppercase">Number display</span>
            <label className="flex flex-col gap-1" title={locked ?? `How ${field.label} shows in ${viewLabel}. It shows as ${sample(numberOf())}.`}>
              <span className="text-fg-muted">Style</span>
              <span className="relative block">
              <select
                className={`${control} w-full`}
                style={height}
                value={numberOf().style}
                aria-label={`Number style in ${viewLabel}`}
                onChange={(event) => {
                  setNumber({ style: event.target.value as NumberDisplay['style'] });
                }}
              >
                {DISPLAY_STYLES.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
              </span>
            </label>
            <label className="flex flex-col gap-1" title={locked ?? `Digits after the decimal point in ${viewLabel}: ${numberOf().decimals}.`}>
              <span className="text-fg-muted">Decimals</span>
              <span className="relative inline-flex w-16">
              <select
                className={`${control} w-16`}
                style={height}
                value={numberOf().decimals}
                aria-label={`Decimals in ${viewLabel}`}
                onChange={(event) => {
                  setNumber({ decimals: Number(event.target.value) });
                }}
              >
                {Array.from({ length: 11 }, (_, n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
              </span>
            </label>
            {money(numberOf()) && (
              <label className="flex flex-col gap-1" title={locked ?? `The currency ${viewLabel} shows: ${numberOf().currency ?? 'USD'}.`}>
                <span className="text-fg-muted">Currency</span>
                <span className="relative inline-flex w-20">
                <select
                  className={`${control} w-20`}
                  style={height}
                  value={numberOf().currency ?? 'USD'}
                  aria-label={`Currency in ${viewLabel}`}
                  onChange={(event) => {
                    setNumber({ currency: event.target.value });
                  }}
                >
                  {CURRENCIES.map((currency) => (
                    <option key={currency} value={currency}>
                      {currency}
                    </option>
                  ))}
                </select>
                </span>
              </label>
            )}
          </div>
        )}

        {has.date && (
          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold tracking-wide text-fg-subtle uppercase">Date display</span>
            <label className="flex flex-col gap-1" title={locked ?? `How ${field.label} shows dates in ${viewLabel}.`}>
              <span className="text-fg-muted">Format</span>
              <span className="relative block">
              <select
                className={`${control} w-full`}
                style={height}
                value={dateFormat}
                aria-label={`Date format in ${viewLabel}`}
                onChange={(event) => {
                  const format = event.target.value as DateFormat;
                  setDisplay((current) => ({
                    ...current,
                    dateFormat: withFieldEntry(current.dateFormat, code, format === 'DD-Mon-YYYY' ? undefined : format),
                  }));
                }}
              >
                {DATE_FORMATS.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.value} ({item.sample})
                  </option>
                ))}
              </select>
              </span>
            </label>
          </div>
        )}

        {has.list && (
          <DisplayWithIcon
            checked={listIconsOn || status === 'icon'}
            disabled={!!locked || status === 'icon'}
            title={
              locked ??
              (status === 'icon' ? `Icon only is picked, so ${field.label} always shows icons. Pick Long name or Short name to turn icons off.` : undefined) ??
              (listIconsOn
                ? `${field.label} shows each value's icon in ${viewLabel}. A value with no icon shows its name. Untick to hide icons.`
                : `${field.label} shows names only in ${viewLabel}. Tick to show each value's icon. A value with no icon still shows its name.`)
            }
            onChange={() => setLink({ icon: !listIconsOn })}
          />
        )}

        {has.multiLink && (
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold tracking-wide text-fg-subtle uppercase">Link display</span>
            <DisplayWithIcon
              checked={!!linkOf().icon}
              disabled={countOnly}
              title={
                locked ??
                countLocked ??
                (linkOf().icon
                  ? `${field.label} shows each linked record's table icon in ${viewLabel}. Untick to hide icons.`
                  : `${field.label} shows names only in ${viewLabel}. Tick to show each linked record's table icon.`)
              }
              onChange={() => setLink({ icon: !linkOf().icon })}
            />
            <label
              className={`flex items-center gap-2 ${locked || countLocked ? 'opacity-60' : 'cursor-pointer'}`}
              title={
                locked ??
                countLocked ??
                (linkOf().hyperlink
                  ? `${field.label} shows each name as a hyperlink in ${viewLabel}. Untick to show plain text.`
                  : `${field.label} shows plain names in ${viewLabel}. Tick to show each name as a hyperlink.`)
              }
            >
              <input
                type="checkbox"
                className="size-3.5 accent-[var(--sgp-color-accent)]"
                checked={!!linkOf().hyperlink}
                disabled={countOnly}
                onChange={() => setLink({ hyperlink: !linkOf().hyperlink })}
              />
              Display with hyperlink
            </label>
            {field.type === 'multi_link' && (
            <label
              className={`flex items-center gap-2 ${locked ? '' : 'cursor-pointer'}`}
              title={
                locked ??
                (countOnly
                  ? `${field.label} shows only how many records are linked, as a hyperlink, in ${viewLabel} (for example "6 ${field.label}"). Untick to show names.`
                  : `${field.label} shows the linked names in ${viewLabel}. Tick to show only the count, as a hyperlink.`)
              }
            >
              <input
                type="checkbox"
                className="size-3.5 accent-[var(--sgp-color-accent)]"
                checked={countOnly}
                onChange={() => setLink({ countOnly: !countOnly })}
              />
              Display count only as hyperlink
            </label>
            )}
          </div>
        )}

        {has.person && (
          <div className="flex flex-col gap-1.5" role="group" aria-label="Person display">
            <span className="text-xs font-semibold tracking-wide text-fg-subtle uppercase">Person display</span>
            {PERSON_PARTS.map((part) => {
              const on = personParts.includes(part.id);
              const last = on && personParts.length === 1;
              const reason = locked ?? countLocked ?? (last ? `${field.label} shows only this in ${viewLabel}, and at least one has to be ticked. Tick another first.` : undefined);
              return (
                <label
                  key={part.id}
                  className={`flex items-center gap-2 ${reason ? 'opacity-60' : 'cursor-pointer'}`}
                  title={reason ?? (on ? `${field.label} shows ${part.what} in ${viewLabel}. Untick to hide it.` : `Tick to show ${part.what} for ${field.label} in ${viewLabel}.${part.instead ?? ''}`)}
                >
                  <input type="checkbox" className="size-3.5 accent-[var(--sgp-color-accent)]" checked={on} disabled={!!reason} onChange={() => setPart(part.id)} />
                  {part.label}
                </label>
              );
            })}
          </div>
        )}

        {has.summary && (
        <div className="flex flex-col gap-2" aria-label="Summary">
          <span className="text-xs font-semibold tracking-wide text-fg-subtle uppercase">Summary</span>
          <label
            className="flex flex-col gap-1"
            title={
              locked ??
              (summary.kind === 'none'
                ? `${field.label} has no summary in ${viewLabel}. Pick one to show it in the Total row and group headers.`
                : `${viewLabel} summarizes ${field.label} as ${picked.label}. ${picked.title}`)
            }
          >
            <span className="text-fg-muted">Summarize as</span>
            <span className="relative block">
            <select
              ref={summaryRef}
              className={`${control} w-full`}
              style={height}
              value={summary.kind}
              aria-label={`Summary of ${field.label} in ${viewLabel}`}
              onChange={(event) => {
                const kind = event.target.value as SummaryKind;
                const kept = summary.places ? { places: summary.places } : {};
                setSummary(kind === 'percentage' && field.type !== 'checkbox' ? { kind, value: summaryValue, ...kept } : { kind, ...kept });
              }}
            >
              {summaryGroups.map((group) =>
                group.label === 'Off' ? (
                  group.options.map((option) => (
                    <option key={option.kind} value={option.kind}>
                      {option.label}
                    </option>
                  ))
                ) : (
                  <optgroup key={group.label} label={group.label}>
                    {group.options.map((option) => (
                      <option key={option.kind} value={option.kind}>
                        {option.label}
                      </option>
                    ))}
                  </optgroup>
                ),
              )}
            </select>
            </span>
          </label>
          {valueChoices.length > 0 && (
            <label className="flex flex-col gap-1" title={locked ?? `The ${field.type === 'status' ? 'status' : 'value'} the percentage counts.`}>
              <span className="text-fg-muted">{field.type === 'status' ? 'Status counted' : 'Value counted'}</span>
              <span className="relative block">
              <select
                className={`${control} w-full`}
                style={height}
                value={summaryValue}
                aria-label={`${field.type === 'status' ? 'Status' : 'Value'} the percentage counts`}
                onChange={(event) => {
                  setSummary({ ...summary, kind: 'percentage', value: event.target.value });
                }}
              >
                {valueChoices.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
              </span>
            </label>
          )}
          {summary.kind !== 'none' && <p className="text-xs text-fg-subtle">{picked.title} Hover a summary to see how it was worked out.</p>}
          {summary.kind !== 'none' && (
          <div className="flex flex-col gap-1.5" role="group" aria-label={`Where ${viewLabel} shows the ${field.label} summary`}>
            <span className="text-fg-muted">Show this summary in</span>
            {placeChoices.map((choice) => (
              <label
                key={choice.key}
                className={`flex items-center gap-2 ${locked ? '' : 'cursor-pointer'}`}
                title={
                  locked ??
                  (places[choice.key]
                    ? `${viewLabel} shows the ${field.label} summary in ${choice.where}. Untick to hide it there; other fields keep their own setting.`
                    : `${viewLabel} hides the ${field.label} summary in ${choice.where}. Tick to show it there.`)
                }
              >
                <input
                  type="checkbox"
                  className="size-3.5 accent-[var(--sgp-color-accent)]"
                  checked={places[choice.key]}
                  onChange={() => setPlace(choice.key, !places[choice.key])}
                />
                {choice.label}
              </label>
            ))}
          </div>
          )}
        </div>
        )}
      </fieldset>
    </DisplaySection>
  );
}

/**
 * Display options for one field as one grid: the views across the top, then a row per setting. Display (which views show
 * the field) and Wrap text are tick boxes; status, number, and date display are groups of choices, one pick per view,
 * every view starting on the first choice. Number display adds Decimals, and Currency when a view uses money. A view that
 * does not show the field leaves its cells blank below Display. Every view keeps its column: one turned off for the page
 * is greyed and cannot be changed. A field the field list does not show has every option unticked and locked.
 */
export function FieldDisplayOptions({
  field,
  fields,
  tab,
  place,
  draft,
  onDraft,
  defaults,
  enabled,
  shown = true,
  showIn,
}: {
  field: EffectiveField;
  fields: EffectiveField[];
  tab: TableView;
  /** For cards, kanban cards, and thumbnails: the part of the card this field was picked in. */
  place?: WrapPlace;
  draft: DisplayDraft;
  onDraft: (change: (current: DisplayDraft) => DisplayDraft) => void;
  defaults: DisplayDefaults;
  /** Views turned on for the page. Absent: every view. */
  enabled?: TableView[];
  /** Whether the field list shows the field; when it does not, nothing here can change. */
  shown?: boolean;
  /** Which of the records' views show the field, and the switch for each; the first row of the grid. */
  showIn?: {
    views: TableView[];
    shows: (view: TableView) => boolean;
    /** Why a view always shows the field, when it cannot be hidden there. */
    locked: (view: TableView) => string | undefined;
    toggle: (view: TableView) => void;
    /** For cards, thumbnails, and kanban cards: the part the field shows in, and the switch between them. */
    placeIn?: (view: TableView) => 'header' | 'body' | undefined;
    setPlace?: (view: TableView, place: 'header' | 'body') => void;
  };
}) {
  const on = (view: TableView) => !enabled || enabled.includes(view);
  const [flash, setFlash] = useState<string | null>(null);
  const [flashN, setFlashN] = useState(0);
  const mark = (key: string) => {
    setFlash(key);
    setFlashN((n) => n + 1);
  };
  const code = field.api_name;
  const name = <span className="font-mono text-fg">{fieldSystemName(field)}</span>;
  const displayOf = (view: TableView) => (isShotView(view) ? draft.viewDisplay[view] : undefined);
  const setDisplay = (view: TableView, change: Parameters<typeof withViewDisplay>[2]) => {
    if (!isShotView(view)) return;
    onDraft((current) => ({ ...current, viewDisplay: withViewDisplay(current.viewDisplay, view, change) }));
  };

  if (tab === 'gantt') {
    return (
      <DisplaySection>
        <p className="text-sm text-fg-subtle">Task columns on the gantt have no display options. Group and sort the gantt from the Group and sort tab.</p>
      </DisplaySection>
    );
  }

  const viewColumns: TableView[] = ['table', 'card', 'thumb', 'kanban'];
  const shows = (view: TableView) => !showIn || showIn.shows(view);
  const viewName = (view: TableView) => `${VIEW_NAME[view]} view`;
  const has = displayOptionsOf(field, fields);
  const rows: GridRow[] = [];

  if (showIn) {
    rows.push({
      kind: 'check',
      id: 'display',
      label: 'Display',
      title: `Display ${field.label} in the ticked views.`,
      cell: (view) => {
        const locked = showIn.locked(view);
        const shown = showIn.shows(view);
        return {
          checked: shown,
          disabled: !!locked,
          title: locked ?? (shown ? `${field.label} shows in ${viewName(view)}. Click to hide it there.` : `${field.label} is hidden in ${viewName(view)}. Click to show it there.`),
          onChange: () => showIn.toggle(view),
        };
      },
    });
    const { placeIn, setPlace } = showIn;
    if (placeIn && setPlace) {
      const mediaThumb = field.type === 'media';
      const parts = mediaThumb
        ? [
            {
              id: 'header' as const,
              label: 'Header',
              title: 'Header: the thumbnail sits in the card header, the part always shown.',
              where: () => 'in the header',
            },
            {
              id: 'body' as const,
              label: 'Body',
              title: 'Body: the thumbnail sits in the card body, under the header, when the card is open.',
              where: () => 'in the body',
            },
          ]
        : [
            {
              id: 'header' as const,
              label: 'Header',
              title: 'Header: the part a card always shows; on a thumbnail, inside the image.',
              where: (view: TableView) => (view === 'thumb' ? 'inside the thumbnail' : 'in the header'),
            },
            {
              id: 'body' as const,
              label: 'Body',
              title: 'Body: below the header on a card; on a thumbnail, below the image.',
              where: (view: TableView) => (view === 'thumb' ? 'below the thumbnail' : 'in the body'),
            },
          ];
      for (const part of parts) {
        rows.push({
          kind: 'choice',
          id: `place:${part.id}`,
          group: 'place',
          label: part.label,
          text: part.label,
          title: part.title,
          // The thumbnail image itself has no place in Thumbnail view; only Card and Kanban can move it.
          applies: (view) => (mediaThumb ? view === 'card' || view === 'kanban' : view !== 'table'),
          picked: (view) => {
            const at = placeIn(view);
            return at ? at === part.id : null;
          },
          onPick: (view) => setPlace(view, part.id),
          cellTitle: (view, picked) =>
            picked ? `${viewName(view)} shows ${field.label} ${part.where(view)}.` : `Click to show ${field.label} ${part.where(view)} in ${viewName(view)}.`,
        });
      }
    }
  }

  if (has.wrap) {
    // In this tab's own view, wrap follows the place the field was picked in (header or body); other views wrap everywhere.
    const places = (view: TableView) => (isShotView(view) ? (view === tab && place ? [place] : WRAP_PLACES_OF[view]) : []);
    const wraps = (view: TableView) => places(view).some((item) => (draft.wrap[item] ?? []).includes(code));
    const setWrap = (view: TableView, value: boolean) =>
      onDraft((current) => {
        let wrap = current.wrap;
        for (const item of places(view)) if ((wrap[item] ?? []).includes(code) !== value) wrap = toggleWrap(wrap, item, code);
        return { ...current, wrap };
      });
    rows.push({
      kind: 'check',
      id: 'wrap',
      label: 'Wrap text',
      title: 'A wrapped value shows whole, over as many lines as it needs.',
      cell: (view) =>
        shows(view)
          ? {
              checked: wraps(view),
              title: wraps(view) ? `${field.label} wraps in ${viewName(view)}. Click to keep it on one line.` : `${field.label} stays on one line in ${viewName(view)}. Click to wrap it.`,
              onChange: () => setWrap(view, !wraps(view)),
            }
          : null,
    });
  }

  /** A group of choices, one pick per view. */
  const choices = (group: string, items: Array<{ id: string; label: ReactNode; text: string; title: string }>, value: (view: TableView) => string, pick: (view: TableView, id: string) => void, note?: (view: TableView, id: string) => string) => {
    for (const item of items) {
      rows.push({
        kind: 'choice',
        id: `${group}:${item.id}`,
        group,
        label: item.label,
        text: item.text,
        title: item.title,
        picked: (view) => (shows(view) ? value(view) === item.id : null),
        onPick: (view) => pick(view, item.id),
        cellTitle: (view, picked) =>
          `${picked ? `${viewName(view)} shows ${field.label} as ${item.text}.` : `Click to show ${field.label} as ${item.text} in ${viewName(view)}.`} ${note?.(view, item.id) ?? item.title}`,
      });
    }
  };

  if (has.choice) {
    rows.push({ kind: 'title', id: 'status', label: has.list ? 'List display' : 'Status display' });
    choices(
      'status',
      choiceDisplays(has.list).map((item) => ({ ...item, text: item.label })),
      (view) => displayOf(view)?.statusDisplay?.[code] ?? choiceDisplay(defaults.statusDisplay, code),
      (view, value) => setDisplay(view, (current) => ({ ...current, statusDisplay: withFieldEntry(current.statusDisplay, code, value as StatusDisplay) })),
    );
  }

  if (has.number) {
    const numberOf = (view: TableView) => displayOf(view)?.numberDisplay?.[code] ?? field.display ?? DEFAULT_NUMBER;
    const money = (display: NumberDisplay) => display.style === 'currency' || display.style === 'accounting';
    const setNumber = (view: TableView, change: Partial<NumberDisplay>) => {
      const next = { ...numberOf(view), ...change };
      if (money(next) && !next.currency) next.currency = 'USD';
      setDisplay(view, (current) => ({ ...current, numberDisplay: withFieldEntry(current.numberDisplay, code, next) }));
    };
    const sample = (display: NumberDisplay) => formatNumber(display.style === 'percent' ? 0.125 : 1234.5, display);
    rows.push({ kind: 'title', id: 'number', label: 'Number display' });
    choices(
      'number',
      DISPLAY_STYLES.map((item) => ({ id: item.value, label: item.label, text: item.label, title: `${item.label}, for example ${item.example}.` })),
      (view) => numberOf(view).style,
      (view, style) => setNumber(view, { style: style as NumberDisplay['style'] }),
      (view, style) => `It shows as ${sample({ ...numberOf(view), style: style as NumberDisplay['style'] })}.`,
    );
    rows.push({
      kind: 'control',
      id: 'decimals',
      label: 'Decimals',
      cell: (view, disabled) =>
        shows(view) || !shown ? (
          <span className="relative inline-flex w-16">
          <select
            aria-label={`Decimals in ${viewName(view)}`}
            disabled={disabled}
            title={`Digits after the decimal point in ${viewName(view)}: ${numberOf(view).decimals}. A value there shows as ${sample(numberOf(view))}.`}
            className={`${control} w-16`}
            style={height}
            value={numberOf(view).decimals}
            onChange={(event) => {
              setNumber(view, { decimals: Number(event.target.value) });
              mark(`decimals:${view}`);
            }}
          >
            {Array.from({ length: 11 }, (_, n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
          <SaveFlash n={flash === `decimals:${view}` ? flashN : 0} />
          </span>
        ) : null,
    });
    if (viewColumns.some((view) => shows(view) && money(numberOf(view)))) {
      rows.push({
        kind: 'control',
        id: 'currency',
        label: 'Currency',
        cell: (view, disabled) =>
          shows(view) && money(numberOf(view)) ? (
            <span className="relative inline-flex w-20">
            <select
              aria-label={`Currency in ${viewName(view)}`}
              disabled={disabled}
              title={`The currency ${viewName(view)} shows: ${numberOf(view).currency ?? 'USD'}.`}
              className={`${control} w-20`}
              style={height}
              value={numberOf(view).currency ?? 'USD'}
              onChange={(event) => {
                setNumber(view, { currency: event.target.value });
                mark(`currency:${view}`);
              }}
            >
              {CURRENCIES.map((currency) => (
                <option key={currency} value={currency}>{currency}</option>
              ))}
            </select>
            <SaveFlash n={flash === `currency:${view}` ? flashN : 0} />
            </span>
          ) : null,
      });
    }
  }

  if (has.date) {
    rows.push({ kind: 'title', id: 'date', label: 'Date display' });
    choices(
      'date',
      DATE_FORMATS.map((item) => ({
        id: item.value,
        label: <span className="font-mono">{item.value}</span>,
        text: item.value,
        title: `${item.value}, for example ${item.sample}.`,
      })),
      (view) => displayOf(view)?.dateFormat?.[code] ?? 'DD-Mon-YYYY',
      (view, format) =>
        setDisplay(view, (current) => ({ ...current, dateFormat: withFieldEntry(current.dateFormat, code, format === 'DD-Mon-YYYY' ? undefined : (format as DateFormat)) })),
    );
  }

  return (
    <DisplaySection>
      {rows.length > 0 ? (
        <DisplayGrid
          caption={<>How {name} shows in each view:</>}
          columns={viewColumns}
          rows={rows}
          locked={shown ? undefined : `${field.label} is not shown. Tick Show next to it in the field list to change how it displays.`}
          offIn={(view) => (on(view) ? undefined : `${viewName(view)} is turned off for this page. Tick Enable on its Display tab to change it here.`)}
          hiddenIn={(view) => (shows(view) ? undefined : `${field.label} is hidden in ${viewName(view)}. Tick Display to show it there.`)}
        />
      ) : (
        <p className="text-sm text-fg-subtle">No display options for this kind of field. Conditional formatting has its own tab; group and sort sit above the preview.</p>
      )}
    </DisplaySection>
  );
}

/** The display options as a spreadsheet: views across the top, settings down the side. */
function DisplayGrid({
  caption,
  columns,
  rows,
  locked,
  offIn,
  hiddenIn,
}: {
  caption: ReactNode;
  columns: TableView[];
  rows: GridRow[];
  /** Why nothing can change: every box shows unticked and locked. */
  locked?: string;
  /** Why a view's column cannot change: it stays in place, greyed. */
  offIn: (view: TableView) => string | undefined;
  hiddenIn: (view: TableView) => string | undefined;
}) {
  const id = useId();
  const cell = 'flex items-center rounded-sm px-1.5 py-1';
  // A disabled control shows no tooltip, so its cell carries the reason and lets the pointer through to it.
  const box = (view: TableView, input: ReactNode, title: string, enabled: boolean) => (
    <label key={view} className={`${cell} ${enabled ? 'cursor-pointer hover:bg-row-hover' : ''} ${offIn(view) ? 'opacity-50' : ''}`} title={title}>
      {input}
    </label>
  );
  return (
    <div className="flex flex-col gap-1.5 rounded-md border border-line p-2.5" role="group" aria-label="Display options">
      <span className="text-sm text-fg-muted">{caption}</span>
      <div className="grid items-center text-sm" style={{ gridTemplateColumns: `auto repeat(${columns.length}, calc(var(--spacing) * 30))` }}>
        <span />
        {columns.map((view) => (
          <span
            key={view}
            className={`flex items-center gap-1.5 px-1.5 py-1 font-medium whitespace-nowrap ${offIn(view) || (!locked && hiddenIn(view)) ? 'opacity-50' : ''}`}
            title={offIn(view) ?? (locked ? `${VIEW_NAME[view]} view` : hiddenIn(view)) ?? `${VIEW_NAME[view]} view`}
          >
            <Icon name={VIEW_ICON[view]} size={14} className="shrink-0 text-fg-subtle" />
            {VIEW_NAME[view]}
          </span>
        ))}
        {rows.map((row) => {
          if (row.kind === 'title') {
            return (
              <span key={row.id} className="col-span-full mt-1.5 border-t border-line pt-2 pb-0.5 text-xs font-semibold tracking-wide text-fg-subtle uppercase">
                {row.label}
              </span>
            );
          }
          return (
            <Fragment key={row.id}>
              <span className={`pr-4 whitespace-nowrap ${locked ? 'text-fg-subtle' : 'text-fg-muted'}`} title={locked ?? (row.kind === 'control' ? undefined : row.title)}>
                {row.label}
              </span>
              {columns.map((view) => {
                const off = offIn(view);
                const reason = locked ?? off;
                if (row.kind === 'control') {
                  return (
                    <span key={view} className={`px-1.5 py-0.5 ${off ? 'opacity-50' : ''}`} title={reason}>
                      <span className={reason ? 'pointer-events-none' : ''}>{row.cell(view, !!reason)}</span>
                    </span>
                  );
                }
                if (row.kind === 'check') {
                  const check = row.cell(view);
                  if (!check && !locked) return <span key={view} />;
                  const checked = !locked && !!check?.checked;
                  const disabled = !!reason || !!check?.disabled;
                  return box(
                    view,
                    <input
                      type="checkbox"
                      aria-label={`${row.label} in ${VIEW_NAME[view]} view`}
                      checked={checked}
                      disabled={disabled}
                      onChange={() => check?.onChange()}
                      className="shrink-0 accent-[var(--sgp-color-accent)] disabled:pointer-events-none"
                    />,
                    reason ?? check?.title ?? '',
                    !disabled,
                  );
                }
                if (row.applies && !row.applies(view)) return <span key={view} />;
                const picked = row.picked(view);
                if (picked === null && !locked) return <span key={view} />;
                return box(
                  view,
                  <input
                    type="radio"
                    name={`${id}-${row.group}-${view}`}
                    aria-label={`${row.text} in ${VIEW_NAME[view]} view`}
                    checked={!locked && !!picked}
                    disabled={!!reason}
                    onChange={() => row.onPick(view)}
                    className="shrink-0 accent-[var(--sgp-color-accent)] disabled:pointer-events-none"
                  />,
                  reason ?? row.cellTitle(view, !!picked),
                  !reason,
                );
              })}
            </Fragment>
          );
        })}
      </div>
    </div>
  );
}

/** Green save flash on the control that just saved. */
function SaveFlash({ n }: { n: number }) {
  if (n <= 0) return null;
  return <span key={n} aria-hidden className="sgp-cell-flash absolute inset-0 rounded-sm" style={{ background: 'var(--sgp-color-success)' }} />;
}

function DisplaySection({ children }: { children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2" aria-label="Display options">
      <h4 className="text-xs font-semibold uppercase tracking-wide text-fg-subtle">Display options</h4>
      {children}
    </section>
  );
}
