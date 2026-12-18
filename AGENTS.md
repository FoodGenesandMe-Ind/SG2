# Agent guidance for SG2

Follow the rules in `.cursor/rules/` and this file. When they conflict, Nephi’s latest instruction wins.

Planning docs live in [`Documents/`](Documents/). Software build order: root [`Product_roadmap.md`](Product_roadmap.md). Storybook weeks: [`Documents/storybook_work_guide.md`](Documents/storybook_work_guide.md). Company / GTM / money: [`Business_roadmap.md`](Business_roadmap.md). Index: [`roadmap.md`](roadmap.md).

## Reuse established UI and UX

Whenever you create or change UI:

1. **Find and reuse** an existing pattern in `packages/ui` (and Approved entries in `design/registry.md`) before inventing anything.
2. **Match** tokens, spacing, density, dialogs, tabs, flashes, tooltips, empty states, and interactions already in the product.
3. If you **cannot find** a pattern and must take an educated guess, say so clearly when you finish, and give Nephi a short list of **what is new** (components, interactions, copy patterns, or visuals that do not already exist in the app).

Do not silently introduce a second way to do something we already do.

## No special snowflakes

Do not make anything "fancy" or special-cased without asking Nephi first. A field shows its own label and its value, nothing more: no label that changes with the count ("Project" vs "Projects"), no invented placeholder text ("Company-wide"), no one-off formatting. A link field simply shows one, many, or no links, the same as every other field. Anywhere users can configure what shows (side panes, views), render the configured fields the way the rest of the app does.

## Green flash on successful save

Inline edits that commit successfully use the established green flash (`.sgp-cell-flash` with `var(--sgp-color-success)`), the same as table cells and the Configure page-name rename.

- Flash only when the value **actually changed** and was kept.
- Use the success token, not a raw color.
- Renames in modals (page name, table name, permission name, and similar): plain text until an explicit Edit link (“Edit Page name”, “Edit Table name”, …); Keep / Enter / blur to keep; Escape cancel; green flash on keep. Never show an editable field until Edit is clicked.

Reference: Configure page name in `packages/ui/src/pitch/ManageFieldsDialog.tsx`, cell flash in `packages/ui/src/pitch/TableGrid.tsx` / `theme.css`.

## Very few system things

Our goal is to have very few hard-coded or system things. Tables, fields, lists, and values should be what a studio could have built itself, usually as examples of user-created custom fields from a template.

- **Always ask Nephi** before making anything system (`system: true`, built-in tables or fields, hard-coded lists or values), and before describing something as system. Do not assume.
- When unsure, make it a custom or template field.
- System today, for example: the Event table's Kind list. Stage, Asset type, and Level are custom examples, not system.

## Naming conventions

Naming, terms, casing, and leftover word-choices live in [`Documents/rules_and_conventions.md`](Documents/rules_and_conventions.md). If you find a name that does not follow those conventions (snake_case API names, People not Users, `person` not `user`, `current_person` not `current_user`, link fields without an `Id` suffix, table not entity, Permission role, Team, `link` / `multi_link`, API User, Recycle bin, Login, Page):

- If it is a **system** name (table name, field marked `system: true`, token, or anything the platform ships): **flag it to Nephi** and do not rename it on your own.
- If it is **not** system (a custom/template/example field or label): **rename it** to match the convention.
- When a naming decision is made or a new convention is introduced, update [`Documents/rules_and_conventions.md`](Documents/rules_and_conventions.md).

## New app features / actions

- If a new action has been added, removed, or updated — update [`Documents/all_app_actions.md`](Documents/all_app_actions.md).
