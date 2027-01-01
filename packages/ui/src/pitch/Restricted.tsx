import { RESTRICTED, RESTRICTED_FIELD_TITLE } from './hiddenFields';

/** A value the viewer's permission hides. It reads the same as a linked record they cannot open. */
export function RestrictedValue({ title = RESTRICTED_FIELD_TITLE }: { title?: string }) {
  return (
    <span className="truncate text-fg-subtle" title={title}>
      {RESTRICTED}
    </span>
  );
}
