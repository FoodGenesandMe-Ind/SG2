# Agent guidance for SG2

Follow the rules in `.cursor/rules/` and this file. When they conflict, Nephi’s latest instruction wins.

## Reuse established UI and UX

Whenever you create or change UI:

1. **Find and reuse** an existing pattern in `packages/ui` (and Approved entries in `design/registry.md`) before inventing anything.
2. **Match** tokens, spacing, density, dialogs, tabs, flashes, tooltips, empty states, and interactions already in the product.
3. If you **cannot find** a pattern and must take an educated guess, say so clearly when you finish, and give Nephi a short list of **what is new** (components, interactions, copy patterns, or visuals that do not already exist in the app).

Do not silently introduce a second way to do something we already do.

## Green flash on successful save

Inline edits that commit successfully use the established green flash (`.sgp-cell-flash` with `var(--sgp-color-success)`), the same as table cells and the Configure page-name rename.

- Flash only when the value **actually changed** and was kept.
- Use the success token, not a raw color.
- Renames in modals (page name, table name, permission name, and similar): plain text until an explicit Edit link (“Edit Page name”, “Edit Table name”, …); Keep / Enter / blur to keep; Escape cancel; green flash on keep. Never show an editable field until Edit is clicked.

Reference: Configure page name in `packages/ui/src/pitch/ManageFieldsDialog.tsx`, cell flash in `packages/ui/src/pitch/ShotGridSpecimen.tsx` / `theme.css`.

## New app features / actions

- If a new action has been added, removed, or updated -- update the all_app_acgtion.md document.
