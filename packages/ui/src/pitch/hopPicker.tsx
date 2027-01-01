import type { EffectiveField } from '@sgp/mock-data';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { fieldTypeLabel } from './fieldTypeLabel';
import { Icon } from './Icon';
import type { FilterMenu } from './filterFields';
import { hopChildren, hopLink, relatedField } from './relatedFields';

const rowHeight = { height: 'var(--sgp-row-compact)' };
const menuMargin = 8;

/** Every level above a path: "sequence.project.name" is under "sequence" and "sequence.project", "asset_status~apr" under "asset_status". */
function levelsAbove(code: string): string[] {
  return [...code.matchAll(/[.~]/g)].map((mark) => code.slice(0, mark.index));
}

/**
 * A field menu that opens links as far as you click. The same disclosure as Display > Table, for a single choice:
 * filters, group, sort, formulas, and conditional formatting.
 * The list is drawn on the page, not inside the dialog, so nested hops can widen past the column that opened them.
 */
export function HopSelect({
  fields,
  projectId = null,
  value,
  onChange,
  ariaLabel,
  className,
  disabled,
  title,
  placeholder = 'Choose a field',
  leaf,
  menu: levels,
}: {
  fields: EffectiveField[];
  projectId?: string | null;
  value: string;
  onChange: (code: string) => void;
  ariaLabel: string;
  className?: string;
  disabled?: boolean;
  title?: string;
  /** Shown when nothing is chosen yet. */
  placeholder?: string;
  /** A leaf that cannot be chosen still opens when it is a link. Absent: every field can be chosen. */
  leaf?: (field: EffectiveField) => boolean;
  /** What a filter can use at each level. Absent: every field, and links open. */
  menu?: FilterMenu;
}) {
  const [open, setOpen] = useState(false);
  const [opened, setOpened] = useState<string[]>([]);
  const [frame, setFrame] = useState({ top: 0, left: 0, minWidth: 0 });
  const box = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const roots = levels?.roots ?? fields.filter((field) => !field.related);
  const selected = levels ? levels.resolve(value) : (roots.find((field) => field.api_name === value) ?? relatedField(value, roots, projectId));
  const label = selected?.label ?? (value || placeholder);

  const place = () => {
    const trigger = box.current;
    const list = menu.current;
    if (!trigger || !list) return;
    const rect = trigger.getBoundingClientRect();
    const width = list.offsetWidth;
    const height = list.offsetHeight;
    let left = rect.left;
    if (left + width > window.innerWidth - menuMargin) left = Math.max(menuMargin, window.innerWidth - menuMargin - width);
    let top = rect.bottom + 4;
    if (top + height > window.innerHeight - menuMargin && rect.top - height - 4 >= menuMargin) top = rect.top - 4 - height;
    setFrame((prev) => (prev.top === top && prev.left === left && prev.minWidth === rect.width ? prev : { top, left, minWidth: rect.width }));
  };

  useLayoutEffect(() => {
    if (open) place();
  }, [open, opened]);

  // Opens at the chosen field. When that field is no longer offered, at the closest level above it.
  useLayoutEffect(() => {
    const list = menu.current;
    if (!open || !list || !value) return;
    const rows = [...list.querySelectorAll<HTMLElement>('[data-hop-code]')];
    const row = [value, ...levelsAbove(value).reverse()].map((code) => rows.find((item) => item.dataset.hopCode === code)).find(Boolean);
    if (!row) return;
    const at = row.getBoundingClientRect();
    const frameAt = list.getBoundingClientRect();
    list.scrollTop += at.top - frameAt.top - (list.clientHeight - at.height) / 2;
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      const target = event.target as Node;
      if (box.current?.contains(target) || menu.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
    };
    const follow = () => place();
    // Capture so a click inside Configure still counts as outside this menu, and Escape closes the menu before the dialog.
    document.addEventListener('mousedown', close, true);
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', follow);
    window.addEventListener('scroll', follow, true);
    return () => {
      document.removeEventListener('mousedown', close, true);
      document.removeEventListener('keydown', onKey, true);
      window.removeEventListener('resize', follow);
      window.removeEventListener('scroll', follow, true);
    };
  }, [open, opened]);

  const renderChildren = (field: EffectiveField, depth: number) => {
    const items = levels ? levels.childrenOf(field) : hopChildren(field, projectId);
    if (items.length) return renderLevel(items, depth);
    return <p className="px-2 py-1 text-sm whitespace-nowrap text-fg-subtle">{field.type === 'query' ? 'No values used yet.' : 'No fields to use here.'}</p>;
  };

  const renderLevel = (items: EffectiveField[], depth: number) =>
    items.map((field) => {
      const branch = field.related?.field === '';
      const canOpen = levels ? levels.opens(field) : branch || !!hopLink(field);
      const isOpen = opened.includes(field.api_name);
      const choosable = !branch && (levels ? levels.usable(field) : leaf ? leaf(field) : true);
      const inside = field.type === 'query' ? 'values' : 'fields';
      const name = depth === 0 ? field.label : (field.related?.fieldLabel ?? field.label);
      const typeName = branch ? '' : fieldTypeLabel(field);
      return (
        <div key={field.api_name}>
          <div data-hop-code={field.api_name} className="flex w-max items-center gap-0.5 pr-2 whitespace-nowrap" style={{ paddingLeft: `${depth * 12}px` }}>
            {canOpen ? (
              <button
                type="button"
                className="flex size-5 shrink-0 items-center justify-center rounded-sm text-fg-subtle hover:bg-row-hover hover:text-fg"
                aria-expanded={isOpen}
                aria-label={`${isOpen ? 'Close' : 'Open'} ${field.label}`}
                title={isOpen ? `${field.label} is open. Click to close it.` : field.type === 'query' ? `${field.label} has a separate result for each value. Click to see them.` : `${field.label} links to other records. Click to see their fields.`}
                onClick={() => setOpened((current) => (isOpen ? current.filter((code) => code !== field.api_name) : [...current, field.api_name]))}
              >
                <Icon name={isOpen ? 'minus' : 'plus'} size={12} />
              </button>
            ) : (
              <span className="size-5 shrink-0" />
            )}
            <button
              type="button"
              className={`flex items-center gap-2 rounded-sm px-1 text-left text-sm whitespace-nowrap ${value === field.api_name ? 'bg-accent-subtle' : 'hover:bg-row-hover'} ${choosable ? '' : 'text-fg-muted'}`}
              style={rowHeight}
              disabled={!choosable}
              title={choosable ? `Use ${field.label}${typeName ? `, a ${typeName} field` : ''}` : `${field.label} opens into its ${inside}. Click + to see them.`}
              onClick={() => {
                onChange(field.api_name);
                setOpen(false);
              }}
            >
              <span>{name}</span>
              {typeName && <span className="text-xs text-fg-subtle">{typeName}</span>}
            </button>
          </div>
          {isOpen && canOpen && <div className="border-l border-line" style={{ marginLeft: `${depth * 12 + 10}px` }}>{renderChildren(field, depth + 1)}</div>}
        </div>
      );
    });

  return (
    <div ref={box} className="relative min-w-0">
      <button
        type="button"
        className={`inline-flex min-w-0 items-center py-0.5 text-left ${className ?? ''}`}
        style={{ minHeight: 'var(--sgp-row-compact)' }}
        disabled={disabled}
        aria-label={ariaLabel}
        aria-expanded={open}
        title={title ?? (open ? `${label}. Click to close the field list.` : `${label}. Click to choose a field, and open a link to use one of its fields.`)}
        onClick={() => {
          if (!open && value) setOpened(levelsAbove(value));
          setOpen(!open);
        }}
      >
        <span className="min-w-0 wrap-anywhere">{label}</span>
      </button>
      {open &&
        createPortal(
          <div
            ref={menu}
            // Drawn on the page, outside the dialog's panes; Configure must not read a pick here as leaving the open field.
            data-hop-menu=""
            className="fixed z-[70] max-h-72 w-max max-w-[calc(100vw-1rem)] overflow-auto rounded-md border border-line-strong bg-surface-raised p-1 shadow-[var(--sgp-shadow-overlay)]"
            style={{ top: frame.top, left: frame.left, minWidth: frame.minWidth }}
            role="listbox"
            aria-label={ariaLabel}
          >
            {renderLevel(roots, 0)}
          </div>,
          document.body,
        )}
    </div>
  );
}
