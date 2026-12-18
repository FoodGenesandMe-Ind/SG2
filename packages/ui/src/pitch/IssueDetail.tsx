import { choiceLabel, issueComments, issues, projects, tables } from '@sgp/mock-data';
import { Breadcrumbs, type Breadcrumb } from './Breadcrumbs';
import type { Direction } from './directions';
import { Icon } from './Icon';
import { formatDateTime } from './notes';
import { PersonChip, personName } from './people';
import { ChoicePill } from './StatusPill';
import { useStatusField } from './projectFields';
import { ThreadedDetail, type ThreadedRecord } from './ThreadedDetail';

/** Issue detail: the same threaded-table standard as Notes. */
export function IssueDetail({ issueId, direction, breadcrumbs }: { issueId: string; direction: Direction; breadcrumbs?: Breadcrumb[] }) {
  const issue = issues.find((i) => i.id === issueId)!;
  const comments = issueComments.filter((c) => c.issue === issue.id);
  const issueStatus = useStatusField('Issue', issue.project);
  const linkedProjects = issue.project ? [projects.find((p) => p.id === issue.project)?.name].filter((name): name is string => !!name) : [];
  const projectsLabel = tables.find((t) => t.api_name === 'Issue')?.fields.find((f) => f.api_name === 'project')?.label ?? 'Project';
  const updated = [issue.created_at, ...comments.map((c) => c.created_at), ...(issue.status_changes ?? []).map((c) => c.at)]
    .sort()
    .at(-1)!;

  const record: ThreadedRecord = {
    icon: 'bug',
    subject: issue.name,
    status: issue.status,
    statusField: issueStatus,
    replyToId: issue.reported_by,
    breadcrumb: breadcrumbs ? (
      <Breadcrumbs crumbs={breadcrumbs} />
    ) : (
      <>
        <span>Company</span>
        <Icon name="chevron-right" size={12} />
        <span>Company Pages</span>
        <Icon name="chevron-right" size={12} />
        <span>Open issues</span>
        <Icon name="chevron-right" size={12} />
        <span className="text-fg-muted">#{issue.id.replace('iss', '')}</span>
      </>
    ),
    messages: comments.map((c) => ({
      id: c.id,
      authorId: c.author,
      body: c.body,
      at: c.created_at,
      internal: c.internal,
      attachments: c.attachments,
    })),
    events: [
      ...(issue.read_by ?? []).map((r, i) => ({ id: `read-${i}`, at: r.at, icon: 'eye', text: `${personName(r.person)} viewed this issue` })),
      ...(issue.status_changes ?? []).map((c, i) => ({
        id: `status-${i}`,
        at: c.at,
        icon: 'arrow-right-left',
        text: `${personName(c.by)} changed the status of the Issue from ${choiceLabel(issueStatus, c.from)} to ${choiceLabel(issueStatus, c.to)}`,
      })),
      ...(issue.assigned_to
        ? [{ id: 'assigned', at: issue.read_by?.[0]?.at ?? issue.created_at, icon: 'user-plus', text: `${personName(issue.assigned_to)} was assigned` }]
        : []),
    ],
    sidePane: [
      {
        title: 'Issue',
        fields: [
          { label: 'Status', value: <ChoicePill field={issueStatus} code={issue.status} pillStyle={direction.pillStyle} display="long" /> },
          { label: 'Priority', value: <span className="capitalize">{issue.priority ?? 'normal'}</span> },
          { label: 'Assignee', value: issue.assigned_to ? <PersonChip personId={issue.assigned_to} /> : '-' },
          { label: 'Requester', value: <PersonChip personId={issue.reported_by} /> },
          { label: projectsLabel, value: linkedProjects.length ? linkedProjects.join(', ') : '-' },
          {
            label: 'Tags',
            value: (
              <span className="flex flex-wrap gap-1">
                {(issue.tags ?? []).map((t) => (
                  <span key={t} className="rounded-sm bg-accent-subtle px-1.5 text-xs">
                    {t}
                  </span>
                ))}
              </span>
            ),
          },
        ],
      },
      {
        title: 'Dates',
        fields: [
          { label: 'Created', value: formatDateTime(issue.created_at) },
          { label: 'Updated', value: formatDateTime(updated) },
        ],
      },
    ],
  };

  return <ThreadedDetail record={record} direction={direction} />;
}
