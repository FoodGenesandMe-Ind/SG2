import type { ConditionalFormat, EffectiveField, TablePage } from '@sgp/mock-data';
import { createContext, useContext } from 'react';
import type { EditBlock } from './editRules';
import type { DraftField } from './ManageFieldsDialog';
import type { FolderOption } from './PageMenu';
import type { LockState } from './recordLocks';
import type { AnyRecord } from './records';
import type { RoleDraft } from './roles';

/**
 * What a detail page's tabs read from the app around them: this session's records and fields, and the same saves a
 * page makes. A tab is a page inside a record, so it goes through the page's own code and shares its undo.
 */
export interface TabHost {
  viewerId: string;
  /** May change fields, for Configure > Database. */
  canManage: boolean;
  recordsOf: (table: string) => AnyRecord[];
  /** Every field of the table, hidden ones included, with this session's changes. */
  fieldsOf: (table: string, projectId: string | null) => EffectiveField[];
  canRead: (table: string, record: AnyRecord) => boolean;
  /** Whether the viewer may edit some records of this table, in this project or, without one, anywhere. */
  canEdit: (table: string, projectId: string | null) => boolean;
  /** Whether the viewer may configure shared pages and tabs here, and so ask for an index. */
  canConfigure: (projectId: string | null) => boolean;
  /** Whether the viewer may save a new shared page here. */
  canAddPage: (projectId: string | null) => boolean;
  permissionName: (projectId: string | null) => string;
  onEditRecord: (table: string, id: string, patch: Partial<AnyRecord>) => void;
  lockOf: (id: string) => LockState;
  editBlockFor: (table: string) => EditBlock;
  canManageStatuses: (projectId: string | null) => boolean;
  projectFormatsOf: (table: string, projectId: string | null) => ConditionalFormat[];
  tableLabelOf: (table: string) => string;
  /** Saves field changes made in Configure, for the table everywhere it is used. */
  saveFields: (table: string, fields: DraftField[], formats?: ConditionalFormat[], tableName?: string) => void;
  /** Where a page saved from a tab of this project can go, and the names in use there. */
  placesFor: (projectId: string | null) => {
    levelLabel: string;
    folders: FolderOption[];
    defaultFolderId: string;
    takenPageNames: string[];
    personalPageNames: string[];
    pageSpace: 'project' | 'company';
  };
  /** Adds a page made from a tab to the left nav and opens it. */
  savePage: (page: TablePage) => void;
  onRolesChange: (roles: RoleDraft[], describe?: string) => void;
  /** Why the viewer cannot change field permissions. */
  rolesBlocked?: string;
  /** Runs a save that one undo puts back, tabs and fields together. */
  undoableSave: (context: string, run: () => void, describe?: string) => void;
}

export const TabHostContext = createContext<TabHost | null>(null);

export function useTabHost(): TabHost {
  const host = useContext(TabHostContext);
  if (!host) throw new Error('A detail page needs a TabHostContext.');
  return host;
}
