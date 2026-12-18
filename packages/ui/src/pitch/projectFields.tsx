import { resolveTableConfig, type EffectiveField, type FieldDef } from '@sgp/mock-data';
import { createContext, useContext } from 'react';

export type FieldsOf = (table: string, projectId: string | null) => EffectiveField[];

/** A table's fields in one project as saved in its configuration. */
export const savedFields: FieldsOf = (table, projectId) => resolveTableConfig(table, projectId)?.fields ?? [];

/** A table's fields in one project, with this session's schema edits. Without a provider: the saved configuration. */
export const ProjectFieldsContext = createContext<FieldsOf>(savedFields);

export type ChoiceFieldDef = Pick<FieldDef, 'type' | 'options' | 'validValues'>;

const STARTER: ChoiceFieldDef = { type: 'status' };

/** A table's Status field in one project: its values, look, and order belong to that project. */
export function statusFieldIn(fieldsOf: FieldsOf, table: string, projectId: string | null): ChoiceFieldDef {
  return fieldsOf(table, projectId).find((field) => field.api_name === 'status') ?? STARTER;
}

export function useStatusField(table: string, projectId: string | null): ChoiceFieldDef {
  return statusFieldIn(useContext(ProjectFieldsContext), table, projectId);
}
