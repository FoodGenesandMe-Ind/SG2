import { defaultPageFolder, folders as savedFolders, pageShares, resolvePageScope, sameScope, type Folder, type Page, type PageScope } from '@sgp/mock-data';
import { useSyncExternalStore } from 'react';

/** The left nav as people have arranged it in this session, over the saved pages and folders. */
export interface NavState {
  addedFolders: Folder[];
  deletedFolders: string[];
  /** Folder id to the folder it was moved into; null is the top level. */
  folderParents: Record<string, string | null>;
  /** Page id to the folder it was moved into; null is the top level. */
  pageFolders: Record<string, string | null>;
  deletedPages: string[];
  /** Page id to the people it is shared with by name. */
  shares: Record<string, string[]>;
}

const EMPTY: NavState = { addedFolders: [], deletedFolders: [], folderParents: {}, pageFolders: {}, deletedPages: [], shares: pageShares };
let state = EMPTY;
const listeners = new Set<() => void>();

function set(next: NavState) {
  state = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function navSnapshot(): NavState {
  return state;
}

/** Put the arrangement back, for undo. */
export function restoreNav(before: NavState) {
  set(before);
}

export function useNavState(): NavState {
  return useSyncExternalStore(subscribe, navSnapshot, navSnapshot);
}

/** The platform's Admin folder: Projects, People, Permissions, Settings, and the other admin tables. */
export const ADMIN_FOLDER_ID = 'f-studio';
/** The folder a Company permission shows or hides, so it has to stay. */
export const COMPANY_PAGES_FOLDER_ID = 'f-company-pages';

const allFolders = () => [...savedFolders, ...state.addedFolders];

/** The nearest folder that still exists, going up: what a deleted folder held moves to the folder it was in. */
function live(id: string | null | undefined): string | null {
  let current = id ?? null;
  const seen = new Set<string>();
  while (current && !seen.has(current)) {
    const folder = allFolders().find((item) => item.id === current);
    if (!folder) return null;
    if (!state.deletedFolders.includes(current)) return current;
    seen.add(current);
    current = parentOf(folder);
  }
  return null;
}

function parentOf(folder: Folder): string | null {
  return folder.id in state.folderParents ? state.folderParents[folder.id]! : (folder.parentId ?? null);
}

/** Every folder that exists now, each with the folder it sits in now. */
export function liveFolders(): Folder[] {
  return allFolders()
    .filter((folder) => !state.deletedFolders.includes(folder.id))
    .map((folder) => ({ ...folder, parentId: live(parentOf(folder)) ?? undefined }));
}

export function liveFolderId(id: string | null | undefined): string | null {
  return live(id);
}

/** The folder a page sits in now; null is the top level of its space. */
export function pageFolder(page: Page): string | null {
  return live(page.id in state.pageFolders ? state.pageFolders[page.id] : defaultPageFolder(page));
}

export function pageWasMoved(id: string) {
  return id in state.pageFolders;
}

export function isPageDeleted(id: string) {
  return state.deletedPages.includes(id);
}

/** Folder names from the top level down to this folder. */
export function folderPath(id: string | null | undefined): string[] {
  const list = liveFolders();
  const names: string[] = [];
  let current = list.find((folder) => folder.id === id);
  const seen = new Set<string>();
  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    names.unshift(current.name);
    const up = current.parentId;
    current = list.find((folder) => folder.id === up);
  }
  return names;
}

/** The folders a page is in, outermost first; empty at the top level. */
export function pageFolderPath(page: Page): string[] {
  return folderPath(pageFolder(page));
}

export interface FolderPlace {
  id: string;
  name: string;
  depth: number;
  path: string;
}

/** Folders of one space that people can file into, in tree order. Admin is the platform's, so nothing is filed there. */
export function foldersOfSpace(scope: PageScope): FolderPlace[] {
  const list = liveFolders().filter((folder) => sameScope(folder.scope, scope) && folder.id !== ADMIN_FOLDER_ID);
  const walk = (parentId: string | undefined, depth: number): FolderPlace[] =>
    list
      .filter((folder) => folder.parentId === parentId)
      .flatMap((folder) => [{ id: folder.id, name: folder.name, depth, path: folderPath(folder.id).join(' / ') }, ...walk(folder.id, depth + 1)]);
  return walk(undefined, 0);
}

/** True when `id` is `ancestor` or sits anywhere inside it. */
export function folderInside(id: string | null | undefined, ancestor: string): boolean {
  const list = liveFolders();
  let current = list.find((folder) => folder.id === id);
  const seen = new Set<string>();
  while (current && !seen.has(current.id)) {
    if (current.id === ancestor) return true;
    seen.add(current.id);
    const up = current.parentId;
    current = list.find((folder) => folder.id === up);
  }
  return false;
}

export const spaceOfPage = (page: Page): PageScope => {
  const scope = resolvePageScope(page);
  return scope.level === 'project' ? { level: 'project', projectId: scope.projectId } : { level: 'company' };
};

let nextFolder = 0;
export function addFolder(name: string, scope: PageScope, parentId: string | null): Folder {
  nextFolder += 1;
  const folder: Folder = { id: `f-session-${nextFolder}`, name: name.trim(), scope, ...(parentId ? { parentId } : {}) };
  set({ ...state, addedFolders: [...state.addedFolders, folder] });
  return folder;
}

/** Deletes the folder only. What it held moves up to the folder it was in (see `live`). */
export function deleteFolder(id: string) {
  set({ ...state, deletedFolders: [...state.deletedFolders, id] });
}

export function moveFolder(id: string, parentId: string | null) {
  if (parentId && folderInside(parentId, id)) return;
  set({ ...state, folderParents: { ...state.folderParents, [id]: parentId } });
}

export function movePage(id: string, folderId: string | null) {
  set({ ...state, pageFolders: { ...state.pageFolders, [id]: folderId } });
}

/** Deletes the page only. The table and records it showed are untouched. */
export function deletePage(id: string) {
  if (!state.deletedPages.includes(id)) set({ ...state, deletedPages: [...state.deletedPages, id] });
}

/** The people a page is shared with by name. */
export function sharedWith(pageId: string): string[] {
  return state.shares[pageId] ?? [];
}

export function setSharedWith(pageId: string, personIds: string[]) {
  set({ ...state, shares: { ...state.shares, [pageId]: personIds } });
}

/** The pages other people shared with this person. */
export function pagesSharedWith(personId: string): string[] {
  return Object.keys(state.shares).filter((pageId) => state.shares[pageId]!.includes(personId));
}
