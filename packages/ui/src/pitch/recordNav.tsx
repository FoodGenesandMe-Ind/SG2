import type { EffectiveField } from '@sgp/mock-data';
import { createContext, useContext } from 'react';

/** Where a link in a cell goes. Absent (a Configure preview, a story) means links show but do not navigate. */
export interface RecordNav {
  /** The detail page of one linked record. */
  openRecord: (table: string, id: string) => void;
  /** Every record a multiple-links field holds, as a page: gantt for tasks, table for anything else. */
  openLinked: (link: { field: EffectiveField; ids: string[]; owner: string }) => void;
}

export const RecordNavContext = createContext<RecordNav | null>(null);

export function useRecordNav() {
  return useContext(RecordNavContext);
}
