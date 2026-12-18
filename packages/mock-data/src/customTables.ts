import type { Issue, IssueComment, Reel } from './types';

/** Company-level custom table (a threaded table, like Notes). */
export const issues: Issue[] = [
  { id: 'iss01', name: 'Render nodes run out of memory on SET_station', status: 'open', reported_by: 'p06', project: 'prj01', created_at: '2026-10-22T16:10:00Z' },
  {
    id: 'iss02',
    name: 'Blender add-on fails to resolve the latest Pip rig',
    status: 'closed',
    reported_by: 'p09',
    assigned_to: 'p08',
    priority: 'high',
    tags: ['blender-addon', 'desktop-agent', 'rigs'],
    project: 'prj01',
    created_at: '2026-10-27T11:42:00Z',
    read_by: [
      { person: 'p08', at: '2026-10-27T12:58:00Z' },
      { person: 'p01', at: '2026-10-27T14:05:00Z' },
    ],
    status_changes: [
      { from: 'open', to: 'ip', by: 'p08', at: '2026-10-27T13:06:00Z' },
      { from: 'ip', to: 'closed', by: 'p08', at: '2026-10-28T11:20:00Z' },
    ],
  },
  { id: 'iss03', name: 'Teaser plates delivered at the wrong frame rate', status: 'closed', reported_by: 'p13', project: 'prj02', created_at: '2026-10-08T09:05:00Z' },
  { id: 'iss04', name: 'Write the onboarding guide for new artists', status: 'ip', reported_by: 'p04', project: null, created_at: '2026-10-15T14:30:00Z' },
  { id: 'iss05', name: 'Lantern glow flickers in 030 lighting renders', status: 'open', reported_by: 'p11', project: 'prj01', created_at: '2026-11-03T10:20:00Z' },
  { id: 'iss06', name: 'Harbor set is too heavy to open on artist laptops', status: 'ip', reported_by: 'p07', project: 'prj01', created_at: '2026-11-10T15:45:00Z' },
  { id: 'iss07', name: 'Shared lamps need a continuity pass on both shows', status: 'open', reported_by: 'p04', project: null, created_at: '2026-11-12T09:00:00Z' },
];

export const issueComments: IssueComment[] = [
  {
    id: 'ic01',
    issue: 'iss02',
    author: 'p09',
    body: 'Opening 020_0010 in Blender pulls CHR_pip rig v003, but v004 was approved yesterday. Reloading by hand works.',
    created_at: '2026-10-27T11:42:00Z',
    attachments: ['blender_console.log', 'shot_manifest_020_0010.json'],
  },
  {
    id: 'ic02',
    issue: 'iss02',
    author: 'p08',
    body: 'Confirmed on my machine too. The add-on is reading a cached shot manifest. Looking into it now.',
    created_at: '2026-10-27T13:05:00Z',
  },
  {
    id: 'ic03',
    issue: 'iss02',
    author: 'p01',
    body: 'This is the desktop agent cache lifetime. Raising priority; it will bite every shot that picks up a new rig.',
    created_at: '2026-10-27T14:20:00Z',
    internal: true,
  },
  {
    id: 'ic04',
    issue: 'iss02',
    author: 'p08',
    body: 'Fixed in add-on build 0.9.3: the manifest is refreshed whenever a publish is approved. Lena, can you try again?',
    created_at: '2026-10-28T10:15:00Z',
    attachments: ['sgpipeline_blender_addon_0.9.3.zip'],
  },
  {
    id: 'ic05',
    issue: 'iss02',
    author: 'p09',
    body: 'Works now. Thank you!',
    created_at: '2026-10-28T11:02:00Z',
  },
];

/** Project-level custom tables. */
export const reels: Reel[] = [
  { id: 'reel03', project: 'prj01', name: 'Animation dailies reel', status: 'rev', shots: ['sh010_10', 'sh010_20', 'sh020_10'] },
  { id: 'reel04', project: 'prj01', name: 'Director review reel', status: 'apr', shots: ['sh010_10', 'sh030_10'] },
  { id: 'reel01', project: 'prj02', name: 'Client reel 1', status: 'apr', shots: ['shT10_10', 'shT10_20'] },
  { id: 'reel02', project: 'prj02', name: 'Client reel 2', status: 'rev', shots: ['shT10_30', 'shT10_40'] },
];
