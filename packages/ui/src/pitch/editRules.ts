import type { EffectiveField } from '@sgp/mock-data';
import { createContext } from 'react';
import type { AnyRecord } from './records';

/** Why the viewer cannot change this field on this record, or null when they can. */
export type EditBlock = (record: AnyRecord, field: EffectiveField) => string | null;

/** The viewer's per-field edit rules, set by the page. Without a provider, no field has a rule. */
export const EditBlockContext = createContext<EditBlock | null>(null);
