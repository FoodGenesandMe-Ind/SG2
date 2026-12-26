import type { MouseEvent, ReactNode } from 'react';
import { Icon } from './Icon';

/** A button in a detail page's header, beside the record's name. */
export function HeaderButton({ icon, children, primary }: { icon: string; children: ReactNode; primary?: boolean }) {
  return (
    <button
      className={`inline-flex items-center gap-1.5 rounded-md px-2.5 text-sm ${
        primary
          ? 'bg-accent font-medium text-fg-inverse hover:bg-accent-hover'
          : 'border border-line-strong text-fg-muted hover:bg-row-hover hover:text-fg'
      }`}
      style={{ height: 'var(--sgp-row-compact)' }}
    >
      <Icon name={icon} /> {children}
    </button>
  );
}

export function DetailTabs<T extends string>({
  tabs,
  tab,
  onTab,
  onContextMenu,
}: {
  tabs: Array<{ id: T; label: string; count?: number; title?: string }>;
  tab: T;
  onTab: (tab: T) => void;
  /** Right-click on a tab, or on the empty part of the row when `id` is absent. */
  onContextMenu?: (event: MouseEvent, id?: T) => void;
}) {
  return (
    <nav role="tablist" className="-mb-px flex shrink-0 gap-1 overflow-x-auto" aria-label="Sections" onContextMenu={onContextMenu && ((event) => onContextMenu(event))}>
      {tabs.map((t) => (
        <button
          key={t.id}
          role="tab"
          aria-selected={tab === t.id}
          title={t.title}
          onClick={() => onTab(t.id)}
          onContextMenu={onContextMenu && ((event) => onContextMenu(event, t.id))}
          className={`flex shrink-0 items-center gap-1.5 border-b-2 px-3 text-sm ${
            tab === t.id ? 'border-accent font-medium text-fg' : 'border-transparent text-fg-muted hover:text-fg'
          }`}
          style={{ height: 'calc(var(--sgp-row-compact) + 0.5rem)' }}
        >
          {t.label}
          {t.count !== undefined && <span className="text-xs text-fg-subtle">{t.count}</span>}
        </button>
      ))}
    </nav>
  );
}
