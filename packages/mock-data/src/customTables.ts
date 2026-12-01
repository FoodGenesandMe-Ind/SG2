import type { Bid, Issue, IssueComment, Reel, SubBid } from './types';

/** Company-level custom table (a threaded table, like Notes). */
export const issues: Issue[] = [
  { id: 'iss01', title: 'Render nodes run out of memory on SET_station', status: 'open', reporterId: 'p06', projectId: 'prj01', createdAt: '2026-10-22T16:10:00Z' },
  {
    id: 'iss02',
    title: 'Blender add-on fails to resolve the latest Pip rig',
    status: 'closed',
    reporterId: 'p09',
    assigneeId: 'p08',
    priority: 'high',
    tags: ['blender-addon', 'desktop-agent', 'rigs'],
    projectId: 'prj01',
    createdAt: '2026-10-27T11:42:00Z',
    readBy: [
      { personId: 'p08', at: '2026-10-27T12:58:00Z' },
      { personId: 'p01', at: '2026-10-27T14:05:00Z' },
    ],
    statusChanges: [
      { from: 'open', to: 'ip', byId: 'p08', at: '2026-10-27T13:06:00Z' },
      { from: 'ip', to: 'closed', byId: 'p08', at: '2026-10-28T11:20:00Z' },
    ],
  },
  { id: 'iss03', title: 'Teaser plates delivered at the wrong frame rate', status: 'closed', reporterId: 'p13', projectId: 'prj02', createdAt: '2026-10-08T09:05:00Z' },
  { id: 'iss04', title: 'Write the onboarding guide for new artists', status: 'ip', reporterId: 'p04', projectId: null, createdAt: '2026-10-15T14:30:00Z' },
  { id: 'iss05', title: 'Lantern glow flickers in 030 lighting renders', status: 'open', reporterId: 'p11', projectId: 'prj01', createdAt: '2026-11-03T10:20:00Z' },
  { id: 'iss06', title: 'Harbor set is too heavy to open on artist laptops', status: 'ip', reporterId: 'p07', projectId: 'prj01', createdAt: '2026-11-10T15:45:00Z' },
];

export const issueComments: IssueComment[] = [
  {
    id: 'ic01',
    issueId: 'iss02',
    authorId: 'p09',
    body: 'Opening 020_0010 in Blender pulls CHR_pip rig v003, but v004 was approved yesterday. Reloading by hand works.',
    createdAt: '2026-10-27T11:42:00Z',
    attachments: ['blender_console.log', 'shot_manifest_020_0010.json'],
  },
  {
    id: 'ic02',
    issueId: 'iss02',
    authorId: 'p08',
    body: 'Confirmed on my machine too. The add-on is reading a cached shot manifest. Looking into it now.',
    createdAt: '2026-10-27T13:05:00Z',
  },
  {
    id: 'ic03',
    issueId: 'iss02',
    authorId: 'p01',
    body: 'This is the desktop agent cache lifetime. Raising priority; it will bite every shot that picks up a new rig.',
    createdAt: '2026-10-27T14:20:00Z',
    internal: true,
  },
  {
    id: 'ic04',
    issueId: 'iss02',
    authorId: 'p08',
    body: 'Fixed in add-on build 0.9.3: the manifest is refreshed whenever a publish is approved. Lena, can you try again?',
    createdAt: '2026-10-28T10:15:00Z',
    attachments: ['sgpipeline_blender_addon_0.9.3.zip'],
  },
  {
    id: 'ic05',
    issueId: 'iss02',
    authorId: 'p09',
    body: 'Works now. Thank you!',
    createdAt: '2026-10-28T11:02:00Z',
  },
];

/** Project-level custom tables. */
export const subBids: SubBid[] = [
  { id: 'sb01', projectId: 'prj01', bidId: 'bid01', department: 'Story', amount: 18000 },
  { id: 'sb02', projectId: 'prj01', bidId: 'bid01', department: 'Assets', amount: 64000 },
  { id: 'sb03', projectId: 'prj01', bidId: 'bid01', department: 'Layout', amount: 22000 },
  { id: 'sb04', projectId: 'prj01', bidId: 'bid01', department: 'Animation', amount: 96000 },
  { id: 'sb05', projectId: 'prj01', bidId: 'bid01', department: 'FX', amount: 28000 },
  { id: 'sb06', projectId: 'prj01', bidId: 'bid01', department: 'Lighting', amount: 34000 },
  { id: 'sb07', projectId: 'prj01', bidId: 'bid01', department: 'Comp', amount: 21000 },
  { id: 'sb08', projectId: 'prj02', bidId: 'bid02', department: 'Shoot', amount: 30000 },
  { id: 'sb09', projectId: 'prj02', bidId: 'bid02', department: 'VFX', amount: 24000 },
  { id: 'sb10', projectId: 'prj02', bidId: 'bid02', department: 'Comp', amount: 9000 },
  { id: 'sb11', projectId: 'prj01', bidId: 'bid03', department: 'Assets', amount: 58000 },
  { id: 'sb12', projectId: 'prj01', bidId: 'bid03', department: 'Animation', amount: 88000 },
  { id: 'sb13', projectId: 'prj01', bidId: 'bid03', department: 'Lighting', amount: 30000 },
  { id: 'sb14', projectId: 'prj01', bidId: 'bid04', department: 'FX', amount: 41000 },
  { id: 'sb15', projectId: 'prj01', bidId: 'bid04', department: 'Comp', amount: 12000 },
  { id: 'sb16', projectId: 'prj01', bidId: 'bid05', department: 'Assets', amount: 26000 },
  { id: 'sb17', projectId: 'prj01', bidId: 'bid05', department: 'Rigging', amount: 14000 },
  { id: 'sb18', projectId: 'prj01', bidId: 'bid06', department: 'Animation', amount: 19000 },
  { id: 'sb19', projectId: 'prj01', bidId: 'bid06', department: 'Comp', amount: 6000 },
  { id: 'sb20', projectId: 'prj02', bidId: 'bid07', department: 'Shoot', amount: 12000 },
  { id: 'sb21', projectId: 'prj02', bidId: 'bid07', department: 'VFX', amount: 8000 },
];

function totalBid(bidId: string, markup: number): number {
  const sum = subBids.filter((s) => s.bidId === bidId).reduce((total, s) => total + s.amount, 0);
  return Math.round(sum * markup);
}

export const bids: Bid[] = [
  { id: 'bid01', projectId: 'prj01', name: 'Production bid v2', markup: 1.15, totalBid: totalBid('bid01', 1.15) },
  { id: 'bid02', projectId: 'prj02', name: 'Teaser bid v1', markup: 1.2, totalBid: totalBid('bid02', 1.2) },
  { id: 'bid03', projectId: 'prj01', name: 'Production bid v1', markup: 1.1, totalBid: totalBid('bid03', 1.1) },
  { id: 'bid04', projectId: 'prj01', name: 'Lantern FX bid', markup: 1.15, totalBid: totalBid('bid04', 1.15) },
  { id: 'bid05', projectId: 'prj01', name: 'Asset build bid', markup: 1.12, totalBid: totalBid('bid05', 1.12) },
  { id: 'bid06', projectId: 'prj01', name: 'Change order 01: Harbor extension', markup: 1.2, totalBid: totalBid('bid06', 1.2) },
  { id: 'bid07', projectId: 'prj02', name: 'Teaser bid v2', markup: 1.18, totalBid: totalBid('bid07', 1.18) },
];

export const reels: Reel[] = [
  { id: 'reel03', projectId: 'prj01', name: 'Animation dailies reel', status: 'rev', shotIds: ['sh010_10', 'sh010_20', 'sh020_10'] },
  { id: 'reel04', projectId: 'prj01', name: 'Director review reel', status: 'apr', shotIds: ['sh010_10', 'sh030_10'] },
  { id: 'reel01', projectId: 'prj02', name: 'Client reel 1', status: 'apr', shotIds: ['shT10_10', 'shT10_20'] },
  { id: 'reel02', projectId: 'prj02', name: 'Client reel 2', status: 'rev', shotIds: ['shT10_30', 'shT10_40'] },
];
