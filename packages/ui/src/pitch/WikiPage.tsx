import { company, folders, projects, resolvePageScope, type WikiPage as WikiPageDef } from '@sgp/mock-data';
import { Icon } from './Icon';

function wikiCrumbs(page: WikiPageDef): string[] {
  const scope = resolvePageScope(page);
  const projectLabel = scope.level === 'project' ? (projects.find((project) => project.id === scope.projectId)?.name ?? scope.projectId) : company.name;
  const folder = page.folderId ? folders.find((item) => item.id === page.folderId)?.name : undefined;
  return [projectLabel, ...(folder && folder !== projectLabel ? [folder] : []), page.name];
}

/** Read view of a saved wiki page. The written content is stored on the page. */
export function WikiPage({ page }: { page: WikiPageDef }) {
  const crumbs = wikiCrumbs(page);
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div className="flex shrink-0 flex-col gap-2 border-b border-line bg-surface px-4 py-3">
        <div className="flex items-center gap-1 text-xs text-fg-subtle" aria-label="Breadcrumb">
          {crumbs.map((crumb, index) => (
            <span key={crumb} className="flex items-center gap-1">
              {index > 0 && <Icon name="chevron-right" size={12} />}
              <span className={index === crumbs.length - 1 ? 'text-fg-muted' : undefined}>{crumb}</span>
            </span>
          ))}
        </div>
        <h1 className="text-xl font-semibold">{page.name}</h1>
      </div>
      <div className="min-h-0 flex-1 overflow-auto bg-canvas p-4">
        <p className="whitespace-pre-wrap text-md text-fg">{page.content}</p>
      </div>
    </div>
  );
}
