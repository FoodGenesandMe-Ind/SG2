import { people } from '@sgp/mock-data';
import { useSyncExternalStore } from 'react';
import { eventActor, recordEvent } from './eventStore';
import type { ShotClip } from './recordActions';

/** A view-only address for one page. Anyone who has it can open it, with no sign-in. */
export interface ShareLink {
  id: string;
  address: string;
  pageId: string;
  pageName: string;
  /** The table the page shows, for its event. */
  table: string;
  projectId: string | null;
  /** 'data' is a copy taken when the link was made. 'live' follows the page. */
  kind: 'data' | 'live';
  createdBy: string;
  createdAt: string;
  /** What a 'data' link shows, for good. */
  snapshot?: SharedRows;
}

export type SharedRows = Pick<ShotClip, 'columns' | 'rows'>;

export const LINK_KINDS: Record<ShareLink['kind'], string> = { data: 'Data only', live: 'Dynamic page' };

let links: ShareLink[] = [];
const listeners = new Set<() => void>();

function set(next: ShareLink[]) {
  links = next;
  for (const listener of listeners) listener();
}

const nameOf = (id: string) => people.find((person) => person.id === id)?.name ?? id;

function note(link: ShareLink, verb: 'created' | 'revoked') {
  recordEvent({
    kind: 'config',
    table: link.table,
    project: link.projectId,
    name: `${nameOf(eventActor())} ${verb} a view-only link to the ${link.pageName} page (${LINK_KINDS[link.kind]})`,
  });
}

/** The address is random, so nobody can guess one link from another. */
export function createLink(link: Omit<ShareLink, 'id' | 'address' | 'createdBy' | 'createdAt'>): ShareLink {
  const id = crypto.randomUUID();
  const made: ShareLink = { ...link, id, address: `https://view.sgpipeline.example/${id}`, createdBy: eventActor(), createdAt: new Date().toISOString() };
  note(made, 'created');
  set([made, ...links]);
  return made;
}

/** Ends a link for good. A new link gets a new address. */
export function revokeLink(id: string) {
  const link = links.find((item) => item.id === id);
  if (!link) return;
  note(link, 'revoked');
  set(links.filter((item) => item.id !== id));
}

const read = () => links;
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export function useShareLinks(): ShareLink[] {
  return useSyncExternalStore(subscribe, read, read);
}
