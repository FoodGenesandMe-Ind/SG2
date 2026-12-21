import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icon';

export interface SearchHit {
  table: string;
  id: string;
  name: string;
  tableLabel: string;
  icon: string;
  /** Screen reader and tooltip text, for example "Shot 010_0010". */
  label: string;
}

const LIMIT = 10;

/** Top-bar search: matching record names as the person types, at most 10. */
export function GlobalSearch({
  find,
  onOpen,
}: {
  find: (query: string) => SearchHit[];
  onOpen: (table: string, id: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLLabelElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const hits = open && query.trim() ? find(query).slice(0, LIMIT) : [];

  const leave = () => {
    setOpen(false);
    inputRef.current?.blur();
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) leave();
    };
    window.addEventListener('pointerdown', onPointer);
    return () => window.removeEventListener('pointerdown', onPointer);
  }, [open]);

  return (
    <label
      ref={rootRef}
      className="relative mx-auto flex h-7 w-96 min-w-0 max-w-full items-center gap-2 rounded-md border border-chrome-muted/30 bg-chrome-fg/10 px-2 text-sm text-chrome-muted"
    >
      <span className="flex shrink-0" title="Search record names.">
        <Icon name="search" className="shrink-0" />
      </span>
      <input
        ref={inputRef}
        aria-label="Global search"
        aria-autocomplete="list"
        aria-expanded={open && !!query.trim()}
        aria-controls="global-search-results"
        placeholder="Global search"
        value={query}
        className="min-w-0 flex-1 bg-transparent text-chrome-fg outline-none placeholder:text-chrome-muted"
        onFocus={() => setOpen(true)}
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault();
            leave();
          }
        }}
      />
      <kbd className="font-mono text-xs" title="Press Command-K to search record names.">
        ⌘K
      </kbd>
      {open && query.trim() && (
        <div
          id="global-search-results"
          role="listbox"
          aria-label="Global search results"
          className="absolute top-full right-0 left-0 z-50 mt-1 flex flex-col rounded-md border border-line-strong bg-surface-raised p-1 text-fg"
          style={{ boxShadow: 'var(--sgp-shadow-overlay)' }}
        >
          {hits.length === 0 ? (
            <p className="px-2 py-1 text-sm text-fg-subtle">Nothing matches.</p>
          ) : (
            hits.map((hit) => (
              <button
                key={`${hit.table}:${hit.id}`}
                type="button"
                role="option"
                className="flex w-full items-center gap-2 rounded-sm px-2 text-left text-sm hover:bg-row-hover"
                style={{ height: 'var(--sgp-row-compact)' }}
                title={`Open ${hit.label}`}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  onOpen(hit.table, hit.id);
                  setQuery('');
                  leave();
                }}
              >
                <span className="flex w-4 shrink-0 justify-center" title={hit.label}>
                  <Icon name={hit.icon} size={14} className="text-fg-subtle" />
                </span>
                <span className="min-w-0 flex-1 truncate">{hit.name}</span>
                <span className="shrink-0 text-xs text-fg-subtle">{hit.tableLabel}</span>
              </button>
            ))
          )}
        </div>
      )}
    </label>
  );
}
