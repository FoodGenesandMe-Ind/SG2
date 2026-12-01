import { Icon } from './Icon';

/** One step of a breadcrumb. A step with onClick goes back there; the last step is where you are. */
export interface Breadcrumb {
  label: string;
  title?: string;
  onClick?: () => void;
}

/** The path you took to get here, each earlier step a link back to it. */
export function Breadcrumbs({ crumbs }: { crumbs: Breadcrumb[] }) {
  return (
    <nav className="flex min-w-0 flex-wrap items-center gap-1 text-xs text-fg-subtle" aria-label="Breadcrumb">
      {crumbs.map((crumb, index) => (
        <span key={`${crumb.label}-${index}`} className="flex items-center gap-1">
          {index > 0 && <Icon name="chevron-right" size={12} />}
          {crumb.onClick ? (
            <button type="button" className="hover:text-fg hover:underline" title={crumb.title ?? `Go back to ${crumb.label}`} onClick={crumb.onClick}>
              {crumb.label}
            </button>
          ) : (
            <span className={index === crumbs.length - 1 ? 'text-fg-muted' : undefined} title={crumb.title}>
              {crumb.label}
            </span>
          )}
        </span>
      ))}
    </nav>
  );
}
