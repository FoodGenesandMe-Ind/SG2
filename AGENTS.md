# Agent guidance for SG2

Follow the rules in `.cursor/rules/` and this file. When they conflict, Nephi’s latest instruction wins.

Planning docs live in [`Documents/`](Documents/). Software build order: root [`Product_roadmap.md`](Product_roadmap.md). Storybook weeks: [`Documents/storybook_work_guide.md`](Documents/storybook_work_guide.md). Company / GTM / money: [`Business_roadmap.md`](Business_roadmap.md). Index: [`roadmap.md`](roadmap.md).

## Reuse established UI and UX

Whenever you create or change UI:

1. **Find and reuse** an existing pattern in `packages/ui` (and Approved entries in `design/registry.md`) before inventing anything.
2. **Match** tokens, spacing, density, dialogs, tabs, flashes, tooltips, empty states, pills, bricks, widgets, badges, toasts, warnings, errors, interactions, etc. already in the product.
3. If you **cannot find** a pattern and must take an educated guess, say so clearly when you finish, and give Nephi a short list of **what is new** (components, interactions, copy patterns, or visuals that do not already exist in the app).

Do not silently introduce a second way to do something we already do.

## No special snowflakes

Do not make anything "fancy" or special-cased without asking Nephi first. A field shows its own label and its value, nothing more: no label that changes with the count ("Project" vs "Projects"), no invented placeholder text ("Company-wide"), no one-off formatting. A link field simply shows one, many, or no links, the same as every other field. Anywhere users can configure what shows (side panes, views), render the configured fields the way the rest of the app does.

## Very few system things

Our goal is to have very few hard-coded or system things. Tables, fields, lists, and values should be what a studio could have built itself, usually as examples of user-created custom fields from a template.

- **Always ask Nephi** before making anything system (`system: true`, built-in tables or fields, hard-coded lists or values), and before describing something as system. Do not assume.
- When unsure, ask Nephi for clarification and explain your logic if you think it should be one way or the other

## Naming conventions

Naming, terms, casing, and leftover word-choices live in [`Documents/rules_and_conventions.md`](Documents/rules_and_conventions.md).

- When a naming decision is made or a new convention is introduced, update [`Documents/rules_and_conventions.md`](Documents/rules_and_conventions.md).
- Nephi's prompts often contain typos or mix up names (e.g. "Add field" for "Create field"). Always go by the documented standards and naming conventions; when a name in a request conflicts with the docs, double-check with Nephi before implementing.

## New app features / actions

- If a new action has been added, removed, or updated — update [`Documents/all_app_actions.md`](Documents/all_app_actions.md).

## Challenge Nephi if his logic is not sound

- If Nephi asks you to do something that is not sound technically, illogical, or no secure, please flag it to Nephi before proceeding, and explain your reasoning.

## Commit and Push after every App change

- Right now Nephi is the only one working, so after each time the code is touched, go ahead a commit, then push to remote, do this like clockwork because Nephi forgets and there is no reason to let big uncommitted changes to build up. This will change in the future, but for now we want speed and not make Nephi ask for commit / pushes.
