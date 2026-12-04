---
name: All app actions
overview: "Complete catalog of every action a User, API client, or Agent can attempt—permission-gated, alphabetically by feature—so Agents have tool calls for the whole product and can explain anything they cannot do."
todos:
  - id: wire-permissions
    content: Map each action to company/project permission matrix cells as Permissions Storybook grows
    status: pending
  - id: agent-tools
    content: Implement MCP/tool_call names listed here over the public API
    status: pending
  - id: keep-in-sync
    content: Update this file whenever Configure, Permissions, or roadmap add a user-visible capability
    status: pending
isProject: false
---

# All app actions

Living catalog of **every** product action a **User**, **API** client, or **Agent** can attempt. Companions: [Expectations_Fundamentals.md](Expectations_Fundamentals.md), [architecture.md](architecture.md), [api_plan.md](api_plan.md), [roadmap.md](roadmap.md), Storybook → Studio neutral → **Permissions** (`packages/ui/src/pitch/RoleEditor.tsx`, `roles.ts`).

This file is the source of truth for:

1. The **Permissions** admin matrix (what to expose as gates).
2. The **public API** (anything the UI can do, the API can do under the same gates).
3. **Agent tool calls** (in-app support and “do it for me” help). Agents must be able to **explain** every feature even when the tool is denied.

---

## Rules that never bend

1. **One permission system.** Users, API keys (named integrations), and Agents all evaluate the same company permission + project permission(s) + field conditions + hard platform rules.
2. **Agents inherit the asking user.** An Agent acting for user U may only succeed on actions U is allowed to perform. The Agent must load U’s effective permissions before any mutating tool call. API scripts use their own integration permission set, not a human’s, unless they explicitly sudo (audited).
3. **Denied ≠ invisible to Agents.** If a tool is denied, the Agent still knows what the feature is, why it was denied (which gate), and how a permitted person would do it—so it can teach, not stonewall.
4. **Hard platform rules** cannot be granted by any permission set (examples: no self-approval; system-locked timecards after payroll cannot unlock; Finance tables never appear in Production).
5. **Explain tools are always available** for product knowledge (`help.explain_feature`). Data-bearing tools still respect read gates.
6. **Events.** Every successful mutating action writes an Event (same transaction). Agents and APIs can subscribe like anyone else.

---

## How to read an entry

Each **feature** is alphabetical. Under it, **actions** are the atomic verbs.

| Column     | Meaning                                                  |
| ---------- | -------------------------------------------------------- |
| **Action** | Human name                                               |
| **Actors** | `User` · `API` · `Agent` (all three unless noted)        |
| **Gate**   | Permission / condition that must pass (see Access model) |
| **Tool**   | Canonical Agent / MCP `tool_call` name (stable id)       |

Access vocabulary matches the Permissions Storybook:

- **Hidden** — no access
- **Read only** — see, nothing else
- **Create / Edit / Delete** — combinable write flags
- **Conditions** — row/token limits, e.g. Edit Task status only when `Assigned to` is `current_user`

**Company access** (nav / modules) and **Project configuration** (page/schema/approve/…) are separate config rows in the matrix, not field cells.

---

## Access model (Permissions UI today)

### Company access (every user has one company permission)

Baseline Default (Read): Inbox, Tasks, Timecards, My Pages, Agent panel.

Also gateable: Company Wiki, Asset Library, Company Pages, Projects, Users, Events, Issues, Tables (Studio admin).

### Project configuration

Configure pages · Manage shared pages · Manage permissions and members · Manage fields · Approve · Share by link.

### Per-table fields

Hidden / Read / Create / Edit / Delete per field, optional conditions (`current_user`, field comparisons, tokens).

### Starter permission sets (examples)

Project: Admin, Manager, Artist, Guest, Studio executive, Subcontractor.  
Company: Company admin, Executive, Accounting, Default.

---

## Meta tools (Agents always have these)

| Action                                               | Gate                                                            | Tool                             |
| ---------------------------------------------------- | --------------------------------------------------------------- | -------------------------------- |
| Explain any feature in this catalog                  | Always                                                          | `help.explain_feature`           |
| List features / search catalog                       | Always                                                          | `help.search_actions`            |
| Load asking user’s effective permissions             | Always (self)                                                   | `permissions.effective_for_user` |
| Dry-run: can this user perform action X on target Y? | Always (about that user if caller may see them; else self only) | `permissions.can`                |
| Explain why an action was / would be denied          | Always                                                          | `permissions.explain_denial`     |
| Summarize a permission set in plain language         | Read that permission                                            | `permissions.summarize`          |

---

## Catalog (features A–Z)

### Action menu items (AMI / custom actions)

Studio-defined context-menu actions on selections (Flow AMI parity).

| Action                                     | Gate                                 | Tool             |
| ------------------------------------------ | ------------------------------------ | ---------------- |
| List AMIs available for entity / selection | Read entity                          | `actions.list`   |
| Invoke AMI on selection                    | AMI’s own permission + entity access | `actions.invoke` |
| Create / edit / delete AMI definition      | Company or project admin config      | `actions.define` |

---

### Activity stream

| Action                    | Gate           | Tool                 |
| ------------------------- | -------------- | -------------------- |
| Read activity on a record | Read record    | `activity.read`      |
| Mark activity items read  | Own read state | `activity.mark_read` |

---

### Agent panel (in-app assistant)

| Action                                                    | Gate                                        | Tool                                    |
| --------------------------------------------------------- | ------------------------------------------- | --------------------------------------- |
| Open / close Agent panel                                  | Company access → Agent panel                | `agent.panel_open`                      |
| Chat / ask product or site questions                      | Agent panel + data tools respect user gates | `agent.chat`                            |
| Propose a change (page, formula, filter) without applying | Agent panel; apply uses target gates        | `agent.propose`                         |
| Apply a confirmed proposal                                | Same as underlying action                   | _(delegates)_                           |
| Choose model / Auto / local / no-egress                   | Company AI preference                       | `agent.set_provider_mode`               |
| View own agent usage / metering                           | Own usage or admin                          | `agent.usage_read`                      |
| Disable Agent panel for a permission set                  | Manage company permissions                  | `permissions.set_config` (`agentPanel`) |

Studios may hide the Agent panel for cost or process reasons; the catalog and `help.*` tools remain available to whoever still has panel access. Support docs can still describe agents when the panel is off.

---

### API keys and integrations

| Action                                  | Gate                             | Tool                          |
| --------------------------------------- | -------------------------------- | ----------------------------- |
| List named integrations / API keys      | Manage company admin             | `integrations.list`           |
| Create API key with permission set      | Manage company admin             | `integrations.create`         |
| Rotate / revoke API key                 | Manage company admin             | `integrations.revoke`         |
| Assign permission set to integration    | Manage permissions               | `integrations.set_permission` |
| Call any public API as that integration | Integration’s own permission set | _(client SDK)_                |

---

### Approval (review)

Hard rule: **no self-approval** (cannot be disabled).

| Action                          | Gate                                | Tool                     |
| ------------------------------- | ----------------------------------- | ------------------------ |
| Approve a version / deliverable | Project config → Approve + not self | `review.approve`         |
| Request changes / reject        | Approve or note create per policy   | `review.request_changes` |
| Revoke approval (if allowed)    | Approve + policy                    | `review.revoke_approval` |

---

### Assets (records)

Same record actions as [Records (CRUD)](#records-crud) on Asset tables (company library and project assets). Trait pages may add Tasks / Gantt / Publishes tabs.

| Action                  | Gate                             | Tool          |
| ----------------------- | -------------------------------- | ------------- |
| Open asset detail       | Read Asset                       | `assets.open` |
| Follow / unfollow asset | Follow enabled for Assets + Read | `follow.set`  |

---

### Authentication and session

| Action                       | Gate                     | Tool                             |
| ---------------------------- | ------------------------ | -------------------------------- |
| Sign in / sign out           | Public / self            | `auth.sign_in` / `auth.sign_out` |
| Refresh token                | Valid session            | `auth.refresh`                   |
| Enable / use 2FA             | Self or admin policy     | `auth.mfa`                       |
| SSO (OIDC / SAML)            | Company IdP config       | `auth.sso`                       |
| Impersonate / sudo (support) | Audited super-admin only | `auth.sudo`                      |
| List / revoke sessions       | Self or admin            | `auth.sessions`                  |

---

### Bids and budgets

| Action                               | Gate                                             | Tool                |
| ------------------------------------ | ------------------------------------------------ | ------------------- |
| View budget / bid fields             | Field Read (often hidden from artists)           | `budgets.read`      |
| Edit budget / bid / sub-bid / markup | Field Edit                                       | `budgets.edit`      |
| Roll up bids / compare actuals       | Read budget fields + timecard actuals as allowed | `budgets.summarize` |

---

### Billing and metering (company)

| Action                                 | Gate                         | Tool                   |
| -------------------------------------- | ---------------------------- | ---------------------- |
| View usage (storage, bandwidth, agent) | Company admin / billing role | `billing.usage_read`   |
| Manage payment method / plan           | Company billing admin        | `billing.manage`       |
| Export usage for period                | Billing admin                | `billing.export_usage` |

---

### Card view

| Action                               | Gate                                    | Tool                          |
| ------------------------------------ | --------------------------------------- | ----------------------------- |
| Switch page to Card view             | View enabled on page + Read table       | `pages.view.set` (`card`)     |
| Enable / disable Card view on a page | Configure pages (shared) or own My Page | `pages.views.enable` (`card`) |
| Set card column count (1–10)         | Same as configure / personal page edit  | `pages.card.set_columns`      |
| Collapse / expand cards              | Read                                    | `pages.card.collapse`         |
| Configure header vs body fields      | Configure pages / own page              | `pages.card.set_fields`       |
| Wrap text on card fields             | Configure / own page                    | `pages.wrap.set`              |
| Inline-edit value on a card          | Field Edit + unlocked                   | `records.update_field`        |

Example Agent ask: “Disable the Card view on this page?” → `pages.views.enable` with `card: false`, only if the user may configure that page; otherwise explain the Configure → Display → Card → Enable gate.

---

### Conditional formatting

| Action                                  | Gate                                   | Tool                                    |
| --------------------------------------- | -------------------------------------- | --------------------------------------- |
| List rules on a page / project          | Read page or Manage fields             | `formatting.list`                       |
| Create / reorder / edit / delete rule   | Configure pages or project-wide manage | `formatting.save` / `formatting.delete` |
| Preview rule                            | Same as edit                           | `formatting.preview`                    |
| Receive format flags with query results | Read records                           | _(included in `records.find`)_          |

---

### Configure pages (View → Configure)

Covers Database, Display, Conditional formatting tabs (Storybook).

| Action                                                                                                                                    | Gate                                                 | Tool                                                                    |
| ----------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- | ----------------------------------------------------------------------- |
| Open Configure                                                                                                                            | Configure pages (shared) or owner (My Pages)         | `pages.configure.open`                                                  |
| Rename page (Keep / Escape / green flash)                                                                                                 | Same                                                 | `pages.rename`                                                          |
| Edit PageQuery (filters, match all/any, tokens)                                                                                           | Same                                                 | `pages.query.set`                                                       |
| Show Query (API) JSON (copy; Ctrl/Cmd+A selects JSON)                                                                                     | Same                                                 | `pages.query.export_json`                                               |
| Select Shot \| Task in Database (manage Task fields when Gantt on)                                                                        | Configure pages; Gantt enabled                       | `pages.data.select_table`                                               |
| Rename table display name                                                                                                                 | Manage fields / schema                               | `schema.table.rename_label`                                             |
| Enable / disable views (Table, Card, Thumbnail, Kanban, Gantt)                                                                            | Configure pages                                      | `pages.views.enable`                                                    |
| Per-view field show/hide and order                                                                                                        | Configure pages                                      | `pages.view.set_fields`                                                 |
| Set status / number / date / link display options (Link and Multiple links: icon, hyperlink; Multiple links also count only as hyperlink) | Configure pages                                      | `pages.view.set_display`                                                |
| Set related (through-link) fields on page                                                                                                 | Configure pages                                      | `pages.view.set_related_fields`                                         |
| Group by / Sort by                                                                                                                        | Configure pages or personal unsaved, then save rules | `pages.group.set` / `pages.sort.set`                                    |
| Save / Revert / Save as new page / Save into My Pages                                                                                     | Per Page menu permissions                            | `pages.save` / `pages.revert` / `pages.save_as` / `pages.save_personal` |
| Discard dirty view state                                                                                                                  | Self                                                 | `pages.revert`                                                          |

---

### Cuts and editorial context

| Action                        | Gate               | Tool                                |
| ----------------------------- | ------------------ | ----------------------------------- |
| CRUD Cut / Cut Item           | Table field access | `cuts.*` → [Records](#records-crud) |
| Review version in cut context | Read Cut + Version | `review.open_in_cut`                |

---

### Dashboard pages

| Action                                                                       | Gate              | Tool                          |
| ---------------------------------------------------------------------------- | ----------------- | ----------------------------- |
| Open dashboard page                                                          | Read page         | `dashboards.open`             |
| Set grid rows × columns                                                      | Configure pages   | `dashboards.layout.set`       |
| Add / configure / remove widget                                              | Configure pages   | `dashboards.widget.set`       |
| Choose chart type (pie, donut, bar, stacked, line, area, heat map, combo, …) | Configure pages   | `dashboards.widget.set_type`  |
| Set widget query                                                             | Configure pages   | `dashboards.widget.set_query` |
| Export dashboard / widget                                                    | Export permission | `dashboards.export`           |

---

### Deliveries

| Action                                                | Gate                    | Tool                            |
| ----------------------------------------------------- | ----------------------- | ------------------------------- |
| CRUD Delivery records                                 | Table access            | [Records](#records-crud)        |
| List / inspect webhook-style delivery logs (outbound) | Manage webhooks / admin | `webhooks.deliveries.list`      |
| Redeliver                                             | Manage webhooks         | `webhooks.deliveries.redeliver` |

---

### Pipeline structure (removed as built-ins)

Departments and Pipeline steps are no longer tables or traits. A studio builds them from fields: a List field such as Stage on Tasks (options set per project), grouping by it, and query fields split by it. The former actions `pipeline.structure.*`, `pipeline.steps.assign`, and `schema.table.set_traits` (has_steps / has_departments) are retired.

---

### Desktop agent and DCC

| Action                                     | Gate                        | Tool                          |
| ------------------------------------------ | --------------------------- | ----------------------------- |
| Sign desktop agent in                      | User auth                   | `desktop.sign_in`             |
| Configure storage roots / path maps        | Project pipeline admin      | `desktop.storage_roots.set`   |
| Resolve path from template + context       | Read context entities       | `desktop.path_resolve`        |
| Ensure folders exist                       | Pipeline write              | `desktop.ensure_folders`      |
| Launch DCC with shot/task context          | Desktop + Read task/shot    | `desktop.launch_dcc`          |
| Open shot (load latest approved publishes) | Read publishes + desktop    | `desktop.open_shot`           |
| Publish from DCC                           | Create/Edit Version/Publish | `desktop.publish`             |
| Register local file link                   | Edit file fields            | `desktop.register_local_path` |

---

### Detail pages

| Action                                                                                                                          | Gate                              | Tool                       |
| ------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- | -------------------------- |
| Open record detail (any table: Activity and Info tabs, then the tabs configured for that table)                                 | Read record                       | `detail.open`              |
| Add / remove / reorder tabs (each tab follows a path of links from the record, for example a shot's Tasks, then their Versions) | Configure detail template or page | `detail.tabs.set`          |
| Show / hide header fields                                                                                                       | Configure / personal              | `detail.header.set_fields` |
| Open threaded detail (Notes, Issues)                                                                                            | Read                              | `detail.open_thread`       |
| Open has_tasks detail (Gantt tab, etc.)                                                                                         | Read                              | `detail.open_tasks`        |

---

### Events

| Action                                     | Gate                                 | Tool                   |
| ------------------------------------------ | ------------------------------------ | ---------------------- |
| Browse Events as a table page              | Company access → Events + Read Event | `events.find`          |
| Cursor read after ID N                     | Read Event (integration-friendly)    | `events.cursor`        |
| Filter by table / type / actor             | Read Event                           | `events.find`          |
| Export event range (CSV / Parquet)         | Export + Read                        | `events.export`        |
| Archive / remove hosted range after export | Company admin + policy               | `events.archive_range` |
| Write custom application event             | Integration permission               | `events.log_custom`    |

---

### Export and import

| Action                                 | Gate                            | Tool                    |
| -------------------------------------- | ------------------------------- | ----------------------- |
| Export selection CSV                   | Read fields exported            | `export.csv`            |
| Export XLSX / PDF reports              | Report permission               | `export.report`         |
| Copy selection                         | Read                            | `records.copy`          |
| Paste records (new ids; unique rename) | Create on table                 | `records.paste`         |
| Import rows / media (bulk)             | Create + import tool permission | `import.run`            |
| Bulk upload thumbnails                 | Edit image fields               | `media.bulk_thumbnails` |

---

### Fields (schema)

| Action                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Gate                           | Tool                                                            |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ | --------------------------------------------------------------- |
| List fields (effective + layers)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Read schema or Manage fields   | `schema.fields.list`                                            |
| Open a field's configuration from its column header (Page > Configure > Database, field selected; Task fields from the gantt open with Task selected)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Read schema or Manage fields   | UI only (no tool)                                               |
| Create custom field (saved as soon as it is added; needs a name, a type, and what the type requires, such as a List's first value; a Query is built one step at a time — the table, a finished filter, and what it shows — and Add field appears only when that is done; including a Link or Multiple links to one table or any number of tables; a Link to several holds one record from any of them)                                                                                                                                                                                                                                                                                                                                                          | Manage fields                  | `schema.fields.create`                                          |
| Edit custom field (rename, change type, change linked tables, except removing a table the field still holds links to; Update field saves at once; leaving with changes asks whether to keep them; asks first when it holds values: a type change clears them, a table change drops links outside the new tables)                                                                                                                                                                                                                                                                                                                                                                                                                                                | Manage fields                  | `schema.fields.update`                                          |
| Configure field (uniqueness, required, defaults)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Manage fields                  | `schema.fields.configure`                                       |
| Edit status list (add, edit a value's name, short name, icon, and color, asking first when records hold it; reorder; remove, deleting a value nothing uses; replace-in-use), per project; Status is a system field, only its values change                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Manage fields                  | `schema.status_list.edit`                                       |
| Edit List field values (choose whether values have icons, all or nothing; edit a value's name, short name, icon, and color, asking first when records hold it; removing a value nothing uses deletes it; add with a long name, optional short name, and, with icons, a required icon and icon color; reorder; remove; replace-in-use), per project                                                                                                                                                                                                                                                                                                                                                                                                              | Manage fields                  | `schema.list_values.edit`                                       |
| Create / edit calculated field (expression tree)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Manage fields                  | `schema.fields.formula.set`                                     |
| Create / edit query field (create is numbered steps: Quick Start from a detail link, or Build from scratch through table, filters, and what it shows; each step has a why and two examples; after add, Database keeps those steps. Cmd+click a summary cell opens or closes every row in that column. A table, filter groups that can walk links and compare to This record, then a summary — record count, status percentage, status breakdown, sum, earliest, and the other column-summary kinds — or one record by a sort, or a list; optional one column per value of a List or Status field; fields and order of the list it opens; open on every row). A column can be sorted. Planned: filter and group a page by a query field; project / company scope | Manage fields                  | `schema.fields.query.set`                                       |
| Open a query value to list the linked records behind it                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Read records                   | UI only (no tool; `schema.fields.evaluate` returns the records) |
| Delete / revive field                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Manage fields                  | `schema.fields.delete` / `revive`                               |
| Hide / show field without deleting data                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Manage fields / layered config | `schema.fields.visibility.set`                                  |
| Set field permissions (who sees/edits), from Permissions or Configure > Database pane 3                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Manage permissions             | `permissions.set_field`                                         |
| Evaluate query/calculated field for rows                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Read field                     | `schema.fields.evaluate`                                        |

---

### Filters (page quick filters)

| Action                                     | Gate      | Tool                       |
| ------------------------------------------ | --------- | -------------------------- |
| Open / close Filters panel                 | Read page | `pages.filters.open`       |
| Tick facet values (status, bins, presence) | Read page | `pages.filters.set_ticks`  |
| Type a field search in Filters             | Read page | `pages.filters.set_search` |
| Clear all quick filters                    | Read page | `pages.filters.clear`      |

Quick filters analyze the fields shown on the page (smallest group counts first), visualize counts with sparklines, and narrow the in-view result set. They do not rewrite the saved PageQuery.

---

### Finance module

Hard rule: Finance tables never appear in Production nav/API scope.

| Action                                            | Gate                    | Tool                               |
| ------------------------------------------------- | ----------------------- | ---------------------------------- |
| Enable Finance module                             | Company admin           | `finance.module.enable`            |
| Toggle Production ↔ Finance view                  | User has both accesses  | `finance.view_toggle`              |
| CRUD Finance-only tables (GL, rates, benefits, …) | Finance permission sets | `finance.records.*`                |
| Add Finance-owned field onto Production table     | Finance manage fields   | `finance.fields.add_on_production` |
| Run payroll processing workflows                  | Finance payroll role    | `finance.payroll.run`              |

---

### Follow

| Action                              | Gate                    | Tool                      |
| ----------------------------------- | ----------------------- | ------------------------- |
| Configure which tables allow Follow | Project / company admin | `follow.configure_tables` |
| Follow / unfollow record            | Follow enabled + Read   | `follow.set`              |
| List followers / following          | Read as allowed         | `follow.list`             |

---

### Footage charts (enhanced scheduling)

| Action                                               | Gate                               | Tool                               |
| ---------------------------------------------------- | ---------------------------------- | ---------------------------------- |
| Create / version Footage Chart plan                  | Production manager permission      | `footage_charts.create`            |
| Edit staffing / productivity / inventory assumptions | Same                               | `footage_charts.edit_assumptions`  |
| Run forward simulation / what-if scenario            | Read or edit plan                  | `footage_charts.simulate`          |
| Compare scenarios                                    | Read plan                          | `footage_charts.compare`           |
| Apply scenario to live task dates (explicit)         | Edit tasks + plan apply permission | `footage_charts.apply_to_schedule` |
| Bridge assumptions vs actuals                        | Read plan + production data        | `footage_charts.variance`          |
| Export chart (XLSX / PDF)                            | Export                             | `footage_charts.export`            |

---

### Gantt view

| Action                                                                                                                                            | Gate                                      | Tool                                 |
| ------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- | ------------------------------------ |
| Switch to Gantt                                                                                                                                   | View enabled + page has tasks             | `pages.view.set` (`gantt`)           |
| Enable / disable Gantt on page                                                                                                                    | Configure pages; unavailable explains why | `pages.views.enable` (`gantt`)       |
| Set time scale (days→years)                                                                                                                       | Read / configure                          | `gantt.set_scale`                    |
| Resize bars / edit dates                                                                                                                          | Edit task date fields                     | `gantt.set_dates`                    |
| Inline-edit a task's value in the columns beside the chart (double-click; same editor, green flash, and lock and permission rules as table cells) | Field Edit + unlocked                     | `records.update_field`               |
| Create / edit / clear dependencies                                                                                                                | Edit dependency fields                    | `gantt.dependencies.set`             |
| Set dependency offsets                                                                                                                            | Edit                                      | `gantt.dependencies.set_offset`      |
| Set bar labels (left/right/none)                                                                                                                  | Configure / personal                      | `gantt.bar_labels.set`               |
| Group / sort tasks on gantt                                                                                                                       | Configure / personal                      | `gantt.group.set` / `gantt.sort.set` |

Dates never move automatically from dependency edits; violations stay visible.

---

### Global search

| Action                     | Gate             | Tool          |
| -------------------------- | ---------------- | ------------- |
| Search across entity types | Read those types | `search.text` |
| Search within page         | Read page table  | `search.page` |
| Search navigation tree     | Visible nav only | `search.nav`  |

---

### Grouping and sorting

| Action                                                                                                                                                                                                                                                    | Gate                           | Tool                       |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ | -------------------------- |
| Open Group dialog (detail-page tabs; table pages group in Page > Configure > Display or from a column's right-click Group by)                                                                                                                             | Read page                      | `pages.group.open`         |
| Set up to ten group levels                                                                                                                                                                                                                                | Configure / personal then save | `pages.group.set`          |
| Set multi-level sort                                                                                                                                                                                                                                      | Same                           | `pages.sort.set`           |
| Click column header to sort                                                                                                                                                                                                                               | Read                           | `pages.sort.toggle_column` |
| Set a field's summary per view (Page > Configure > Display, or column right-click > Summary…): record count, filled, empty, unique, sum, average, median, min, max, range, earliest, latest, date range, checked, unchecked, percentage, status breakdown | Configure / personal then save | `pages.summary.set`        |
| Choose where each field's summary shows in a view: Total row, group headers, kanban column headers                                                                                                                                                        | Same                           | `pages.summary.places`     |

---

### Inbox and notifications

| Action                               | Gate                   | Tool                              |
| ------------------------------------ | ---------------------- | --------------------------------- |
| Open Inbox                           | Company access → Inbox | `inbox.open`                      |
| List notes (read/unread)             | Inbox                  | `inbox.list`                      |
| Mark read / unread                   | Own inbox              | `inbox.mark_read`                 |
| Create smart folders / labels        | Inbox                  | `inbox.smart_folders.set`         |
| Manage notification subscriptions    | Self                   | `notifications.subscriptions.set` |
| Set email delivery preferences       | Self / group admin     | `notifications.email.set`         |
| Send / suppress group email controls | Group email admin      | `notifications.group_email.set`   |

---

### Issues (threaded)

| Action                                                                                                                                | Gate                           | Tool                      |
| ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ | ------------------------- |
| CRUD Issue                                                                                                                            | Table access                   | [Records](#records-crud)  |
| Reply public / internal note on thread                                                                                                | Create Note + link policy      | `issues.reply`            |
| Set which of a link field's tables a project links to (Configure > Database, "Tables this project links to"; links already made stay) | Manage fields / project config | `links.allowed_types.set` |
| Toggle thread order                                                                                                                   | Read                           | `issues.thread.set_order` |

---

### Kanban view

| Action                                                                                        | Gate                       | Tool                            |
| --------------------------------------------------------------------------------------------- | -------------------------- | ------------------------------- |
| Switch to Kanban (every table: Shots, Tasks, Versions, Notes, Assets, and other record pages) | View enabled               | `pages.view.set` (`kanban`)     |
| Enable / disable Kanban                                                                       | Configure pages            | `pages.views.enable` (`kanban`) |
| Set column field (status or eligible field)                                                   | Configure pages            | `pages.kanban.set_field`        |
| Set visible column count / scroll                                                             | Read / configure           | `pages.kanban.set_columns`      |
| Drag card to new column (writes field)                                                        | Edit that field + unlocked | `pages.kanban.move`             |
| Configure kanban card header/body fields                                                      | Configure pages            | `pages.kanban.set_card_fields`  |

---

### Locks

| Action                              | Gate                              | Tool                                                  |
| ----------------------------------- | --------------------------------- | ----------------------------------------------------- |
| Lock record (user lock)             | Lock permission + Edit lock field | `records.lock`                                        |
| Unlock user-locked record           | Unlock permission                 | `records.unlock`                                      |
| Observe system lock (payroll, etc.) | Read                              | _(read-only; unlock denied always)_                   |
| Explain lock state to user          | Always (explain)                  | `help.explain_feature` / `permissions.explain_denial` |

---

### Media, versions, and review player

| Action                                                                                                                                                                                                                | Gate                           | Tool                           |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ | ------------------------------ |
| Upload version / attachment / thumbnail / filmstrip                                                                                                                                                                   | Create/Edit media fields       | `media.upload`                 |
| Multipart upload session                                                                                                                                                                                              | Same                           | `media.upload_session`         |
| Download / signed URL                                                                                                                                                                                                 | Read media                     | `media.download_url`           |
| Share thumbnail across entities                                                                                                                                                                                       | Edit image fields              | `media.share_thumbnail`        |
| Create playlist / add versions                                                                                                                                                                                        | Playlist table access          | `playlists.*`                  |
| Open browser player                                                                                                                                                                                                   | Read version                   | `review.player.open`           |
| Seek frame / draw markup / shapes / text                                                                                                                                                                              | Review annotation permission   | `review.markup.draw`           |
| Attach note to frame / version / task / shot                                                                                                                                                                          | Create Note                    | `review.markup.attach_note`    |
| Compare versions                                                                                                                                                                                                      | Read both                      | `review.compare`               |
| Open in Open RV / desktop review                                                                                                                                                                                      | Desktop + Read                 | `review.open_rv`               |
| Play media (Play button on any media field; plays the field's default playback option)                                                                                                                                | Read media                     | `media.play`                   |
| Choose a playback option (right-click the Play button, or the Options link beside it: HTML5, RV, cineSync, QuickTime, and the others the field allows)                                                                | Read media                     | `media.play` (`option`)        |
| Set a media field's playback options and default (from the studio list)                                                                                                                                               | Manage fields                  | `schema.fields.playback.set`   |
| Show or hide the Play button on a media field, per view                                                                                                                                                               | Configure pages                | `pages.view.set_field_display` |
| Manage the studio list of playback options (players and how each opens)                                                                                                                                               | Manage studio settings         | `studio.playback_options.set`  |
| Play the latest (later: Play on a one-record query field whose result is the latest linked record with media, for example a shot's Latest version. The query field and its link exist; the Play control does not yet) | Read the linked record's media | `media.play`                   |
| Client Review Site access                                                                                                                                                                                             | External reviewer permission   | `review.client_site.open`      |

---

### Migration Assistant (AI)

| Action                                 | Gate          | Tool                       |
| -------------------------------------- | ------------- | -------------------------- |
| Start migration interview              | Company admin | `migration.start`          |
| Map incumbent schema / API (e.g. Flow) | Same          | `migration.map_schema`     |
| Run migrate + control-number QA        | Same          | `migration.run`            |
| Start dual-run (SGPipeline as slave)   | Same          | `migration.dual_run.start` |
| Cut over master / keep old as slave    | Same          | `migration.cutover`        |

---

### My Pages / My Tasks / Timecards (user home)

| Action             | Gate                       | Tool                     |
| ------------------ | -------------------------- | ------------------------ |
| Open My Pages      | Company access → My Pages  | `nav.open` (`myPages`)   |
| Open My Tasks      | Company access → Tasks     | `nav.open` (`tasks`)     |
| Open own Timecards | Company access → Timecards | `nav.open` (`timecards`) |

---

### Navigation and folders

| Action                                               | Gate                                 | Tool                                 |
| ---------------------------------------------------- | ------------------------------------ | ------------------------------------ |
| Open left-nav destination                            | Company/project access for that item | `nav.open`                           |
| Dock / undock nav                                    | Self preference                      | `nav.dock`                           |
| Create / rename / delete nav folder                  | Manage shared pages or admin         | `nav.folders.set`                    |
| Move page into folder (same hierarchy only)          | Manage page                          | `nav.folders.place_page`             |
| Recompute page level from query (company vs project) | On save query                        | _(automatic with `pages.query.set`)_ |

---

### Notes

| Action                          | Gate                       | Tool                            |
| ------------------------------- | -------------------------- | ------------------------------- |
| Create note / reply in thread   | Create Note                | `notes.create` / `notes.reply`  |
| Edit / delete note              | Edit/Delete Note           | `notes.update` / `notes.delete` |
| Set note status (open/close, …) | Edit status                | `notes.set_status`              |
| Address / CC users              | Create/Edit                | `notes.set_addressing`          |
| Set multi-links on note         | Edit links + allowed types | `notes.set_links`               |
| Read thread                     | Read Note                  | `notes.thread_read`             |
| Subscribe to note thread        | Self                       | `notes.subscribe`               |

---

### Pages (Saved Pages)

| Action                                                                                                                                                          | Gate                                     | Tool                   |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- | ---------------------- |
| Create page                                                                                                                                                     | Create shared or personal per permission | `pages.create`         |
| Delete page                                                                                                                                                     | Manage shared pages or owner             | `pages.delete`         |
| List pages visible to user                                                                                                                                      | Read                                     | `pages.list`           |
| Share page / manage sharing                                                                                                                                     | Manage shared pages                      | `pages.share`          |
| Share by link (snapshot or live)                                                                                                                                | Project config → Share by link           | `pages.share_link`     |
| Compare: personal override vs shared                                                                                                                            | Read                                     | `pages.overrides.read` |
| Open any saved table page from the navigation (every table uses the same views, toolbar, and Page > Configure; Gantt only when the table is Tasks or has tasks) | Read the page's table                    | `pages.open`           |

---

### Permissions admin

| Action                                                         | Gate                                    | Tool                             |
| -------------------------------------------------------------- | --------------------------------------- | -------------------------------- |
| List company / project permission sets                         | Manage permissions (or read-only admin) | `permissions.list`               |
| Create permission (copy or blank)                              | Manage permissions                      | `permissions.create`             |
| Rename permission                                              | Manage permissions                      | `permissions.rename`             |
| Edit access matrix (config + tables/fields)                    | Manage permissions                      | `permissions.set_matrix`         |
| Set field/row conditions (tokens)                              | Manage permissions                      | `permissions.set_condition`      |
| Assign user company permission                                 | Manage permissions                      | `permissions.assign_company`     |
| Assign user project permission / membership                    | Manage permissions and members          | `permissions.assign_project`     |
| Remove user from permission                                    | Same                                    | `permissions.unassign`           |
| Compare two permission sets side-by-side                       | Manage or read permissions              | `permissions.compare`            |
| Read Permission (API) JSON (copy; Ctrl/Cmd+A selects JSON)     | Manage permissions                      | `permissions.export_json`        |
| Confirm blast-radius change (“all users with this permission”) | Manage permissions                      | `permissions.apply_with_confirm` |

---

### Preferences (site / project / user)

| Action                           | Gate                   | Tool                   |
| -------------------------------- | ---------------------- | ---------------------- |
| Read site preferences            | Admin or subset public | `prefs.site.read`      |
| Update site preferences          | Company admin          | `prefs.site.update`    |
| Update project tracking settings | Project admin          | `prefs.project.update` |
| Update own user preferences      | Self                   | `prefs.user.update`    |

---

### Projects

| Action                                   | Gate                             | Tool                              |
| ---------------------------------------- | -------------------------------- | --------------------------------- |
| List / open projects                     | Company access → Projects + Read | `projects.list` / `projects.open` |
| Create project from template or existing | Create Project                   | `projects.create`                 |
| Archive / restore project                | Project admin                    | `projects.archive`                |
| Update project last accessed             | Self                             | `projects.touch`                  |
| Enable / disable entities per project    | Project schema admin             | `projects.entities.set`           |

---

### Publishes and shot manifest

| Action                                            | Gate                     | Tool                       |
| ------------------------------------------------- | ------------------------ | -------------------------- |
| Register publish                                  | Create Publish / Version | `publishes.create`         |
| Resolve latest approved / submitted / in progress | Read                     | `publishes.resolve_latest` |
| Read / edit shot manifest requirements            | Edit manifest fields     | `manifest.set`             |
| Diagnose missing dependencies                     | Read                     | `manifest.diagnose`        |

---

### Query / find (data API)

| Action                                                                | Gate               | Tool                    |
| --------------------------------------------------------------------- | ------------------ | ----------------------- |
| Find records (filters, deep links, tokens, fields, sort, group, page) | Read table/fields  | `records.find`          |
| Summarize / roll up (incl. omit rules)                                | Read               | `records.summarize`     |
| Explain / estimate query cost                                         | Read               | `records.explain_query` |
| Batch create / update / delete                                        | Create/Edit/Delete | `records.batch`         |

---

### Records (CRUD)

Applies to **every** system and custom table (Shots, Assets, Tasks, Versions, Users, Jobs, …) under that table’s field gates.

| Action                                               | Gate                         | Tool                                      |
| ---------------------------------------------------- | ---------------------------- | ----------------------------------------- |
| Create record                                        | Create on required fields    | `records.create`                          |
| Read / find one                                      | Read                         | `records.get` / `records.find`            |
| Update field(s)                                      | Edit those fields + unlocked | `records.update` / `records.update_field` |
| Delete / retire                                      | Delete                       | `records.delete`                          |
| Revive                                               | Create or revive permission  | `records.revive`                          |
| Inline cell edit (UI)                                | Edit field                   | `records.update_field`                    |
| Open selection context menu (copy / export / delete) | Per command                  | `records.selection_action`                |

---

### Related fields and relationships

| Action                                                                                                                                                                                               | Gate                                           | Tool                            |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- | ------------------------------- |
| Traverse links to any depth (table, card, thumbnail, kanban, gantt, page filters, query fields, group, sort, formulas, conditional formatting). A link to many records lists each value              | Configure pages + Read related                 | `pages.view.set_related_fields` |
| Read inverse relationship lists (two-way links; e.g. Shot.tasks ↔ Task.Link, Shot.assets)                                                                                                            | Read                                           | `records.related.list`          |
| Add / remove links (Link and Multiple links fields, to any table with records, e.g. Shot > Bids)                                                                                                     | Edit the link field                            | `records.links.set`             |
| Open a linked record's detail page from a hyperlink (any table; same layout as Shot detail)                                                                                                          | Read the linked table                          | `records.get`                   |
| Go back to an earlier page through the navigation-path breadcrumbs (returns to the tab you left)                                                                                                     | None (client navigation)                       | n/a                             |
| Hide a column in this view from the column header menu (table and gantt; not the column that names each row)                                                                                         | None until saved; saving needs Configure pages | `pages.view.set_fields`         |
| Display or hide fields from the eye (after the last column header in Table and Gantt; end of the Totals bar in Cards, Thumbnails, Kanban), which opens Page > Configure > Display on that view's tab | Configure pages                                | `pages.view.set_fields`         |
| Open every linked record from a count hyperlink (gantt for Tasks, table otherwise)                                                                                                                   | Read the linked table                          | `records.related.list`          |
| Configure allowed link types (Notes/Issues/…) per project                                                                                                                                            | Manage fields                                  | `links.allowed_types.set`       |

---

### Resource planning

| Action                          | Gate                             | Tool                       |
| ------------------------------- | -------------------------------- | -------------------------- |
| Open workload / capacity views  | Production scheduling permission | `resources.view`           |
| Edit assignments for balance    | Edit Task assignees              | `resources.assign`         |
| Export resource plan            | Export                           | `resources.export`         |
| Soft-warn on dependency ripples | Read schedule                    | `resources.ripple_preview` |

---

### Sandbox vs submit

| Action                             | Gate                         | Tool                      |
| ---------------------------------- | ---------------------------- | ------------------------- |
| Work in private sandbox files      | Own sandbox                  | `sandbox.write`           |
| Submit iteration → Version + Event | Create Version               | `sandbox.submit`          |
| View only submitted (producer)     | Read Version; sandbox hidden | `records.find` (filtered) |

---

### Script / story / world bible (creative tools)

| Action                                  | Gate                         | Tool                |
| --------------------------------------- | ---------------------------- | ------------------- |
| Edit collaborative script               | Script permission            | `script.edit`       |
| AI draft / revise (human authority)     | Agent + script edit to apply | `script.ai_propose` |
| Breakdown to sequences / shots / assets | Create those records         | `script.breakdown`  |
| Edit world bible records                | Table access                 | `world_bible.*`     |
| Generate / assist 2D–3D viz             | Agent + media create         | `viz.generate`      |

---

### Selection and clipboard

| Action                                | Gate                                      | Tool                       |
| ------------------------------------- | ----------------------------------------- | -------------------------- |
| Select / multi-select / lasso / clear | Read                                      | `ui.selection.set`         |
| Copy / export / delete selection      | Per [Export](#export-and-import) / Delete | `records.selection_action` |

---

### Share by link

| Action                                   | Gate           | Tool                      |
| ---------------------------------------- | -------------- | ------------------------- |
| Create view-only link (snapshot or live) | Share by link  | `pages.share_link.create` |
| Revoke link                              | Share by link  | `pages.share_link.revoke` |
| Open shared link (external)              | Token validity | `pages.share_link.open`   |

---

### Shots (records)

[Records](#records-crud) on Shot + detail/follow/gantt as traits allow.

| Action                                                                                                             | Gate                       | Tool                  |
| ------------------------------------------------------------------------------------------------------------------ | -------------------------- | --------------------- |
| Open shot detail tabs (Activity, Shot info, then the Shot table's configured tabs: Tasks, Versions, Notes, Assets) | Read                       | `detail.open`         |
| Dispatch to render (when approved final)                                                                           | Render dispatch permission | `render.dispatch`     |
| Read render job manifest                                                                                           | Read                       | `render.manifest.get` |

---

### Status display

| Action                                              | Gate              | Tool                                |
| --------------------------------------------------- | ----------------- | ----------------------------------- |
| Set status cell value                               | Edit status field | `records.update_field`              |
| Set how status shows (long / short / icon) per view | Configure pages   | `pages.view.set_display` (`status`) |

---

### Tables (schema admin)

| Action                                                                            | Gate                                   | Tool                      |
| --------------------------------------------------------------------------------- | -------------------------------------- | ------------------------- |
| List tables                                                                       | Company access → Tables or schema read | `schema.tables.list`      |
| Create custom table (company or project scope)                                    | Manage schema                          | `schema.tables.create`    |
| Set table traits (has_tasks, has_steps, has_departments, threaded, has_timecards) | Manage schema                          | `schema.table.set_traits` |
| Delete / revive table                                                             | Manage schema                          | `schema.tables.delete`    |

---

### Tasks, sub-tasks, and to-dos

| Action                                                                                                             | Gate                              | Tool                                 |
| ------------------------------------------------------------------------------------------------------------------ | --------------------------------- | ------------------------------------ |
| CRUD Task / sub-task (parent link; any table with a parent field shows sub-rows under their parent, with an arrow) | Task field access                 | `tasks.*` → [Records](#records-crud) |
| Assign people / groups                                                                                             | Edit assignee fields              | `tasks.assign`                       |
| Add / toggle to-do items                                                                                           | Edit to-dos                       | `tasks.todos.set`                    |
| Read open to-do summary                                                                                            | Read                              | `tasks.todos.summary`                |
| Apply task template(s) à-la-carte with provenance                                                                  | Create Task + template permission | `tasks.templates.apply`              |
| Set scheduling gap after dependency                                                                                | Edit schedule fields              | `tasks.schedule.set_gap`             |

---

### Template Builder (AI)

| Action                                    | Gate          | Tool                                |
| ----------------------------------------- | ------------- | ----------------------------------- |
| Open Template Builder                     | Company admin | `templates.builder.open`            |
| Interview / propose workflow              | Same          | `templates.builder.interview`       |
| Generate flowchart (optional)             | Same          | `templates.builder.flowchart`       |
| Build draft template project + dummy data | Same          | `templates.builder.build`           |
| Save draft / delete draft                 | Same          | `templates.builder.save_draft`      |
| Promote into official Templates           | Same          | `templates.builder.promote`         |
| Submit feature request when unmodelable   | Same          | `templates.builder.feature_request` |

---

### Templates (pipeline projects)

| Action                                     | Gate           | Tool                       |
| ------------------------------------------ | -------------- | -------------------------- |
| List templates                             | Read Templates | `templates.list`           |
| Open template as project                   | Read           | `templates.open`           |
| Queue incoming template changes            | Project admin  | `templates.changes.list`   |
| Accept one template change                 | Project admin  | `templates.changes.accept` |
| Contribute project config back to template | Template admin | `templates.contribute`     |

---

### Themes

| Action                               | Gate                | Tool                    |
| ------------------------------------ | ------------------- | ----------------------- |
| Pick shipped theme                   | Self                | `themes.user.set`       |
| Toggle light / dark                  | Self                | `themes.user.set_mode`  |
| Open theme designer                  | Company theme admin | `themes.designer.open`  |
| Create company theme (fork or blank) | Same                | `themes.company.create` |
| Edit theme colors                    | Same                | `themes.company.edit`   |

Shipped themes are never overwritten.

---

### Thumbnail view

| Action                                | Gate             | Tool                               |
| ------------------------------------- | ---------------- | ---------------------------------- |
| Switch to Thumbnail view              | View enabled     | `pages.view.set` (`thumbnail`)     |
| Enable / disable Thumbnail view       | Configure pages  | `pages.views.enable` (`thumbnail`) |
| Set thumbnail size slider             | Read / configure | `pages.thumbnail.set_size`         |
| Configure fields inside / below image | Configure pages  | `pages.thumbnail.set_fields`       |

---

### Timecards and payroll

| Action                                   | Gate                       | Tool                         |
| ---------------------------------------- | -------------------------- | ---------------------------- |
| Open own timecard                        | Company access → Timecards | `timecards.open_mine`        |
| Log time to task / approved activity     | Create/Edit Timecard       | `timecards.log`              |
| Accept smart pre-fill / edit inference   | Edit own                   | `timecards.apply_prefill`    |
| Approve timecard (→ user lock)           | Approver permission        | `timecards.approve`          |
| Unlock approved (pre-payroll)            | Unlock permission          | `timecards.unlock`           |
| Configure union / OT / break rules       | Finance or timecard admin  | `timecards.rules.set`        |
| Flag violations                          | System + read              | `timecards.violations.list`  |
| Payroll period console (missing, alerts) | Payroll role               | `timecards.payroll.console`  |
| Process payroll (→ system lock)          | Finance payroll            | `timecards.payroll.process`  |
| Export period                            | Payroll / export           | `timecards.export`           |
| Integrate ADP / Intuit / etc.            | Finance admin              | `timecards.integrations.set` |
| View Time Logged modal from hyperlink    | Read timecard rows         | `timecards.list_for_record`  |

---

### Users and people

| Action                                                        | Gate                                    | Tool                   |
| ------------------------------------------------------------- | --------------------------------------- | ---------------------- |
| List / search users                                           | Company access → Users                  | `users.list`           |
| Open user detail (Activity, Tasks, Notes, Timecards)          | Read User                               | `users.open`           |
| Invite user                                                   | Manage users                            | `users.invite`         |
| Edit profile / department / rates (rate fields often Finance) | Edit User fields as allowed             | `users.update`         |
| Deactivate user                                               | Manage users                            | `users.deactivate`     |
| Set memberships / permissions                                 | [Permissions admin](#permissions-admin) | `permissions.assign_*` |

---

### View switcher

| Action                                      | Gate      | Tool               |
| ------------------------------------------- | --------- | ------------------ |
| Switch among enabled views                  | Read page | `pages.view.set`   |
| Read which views are enabled + why disabled | Read page | `pages.views.list` |

Tooltips always state current state (e.g. “Card view is on… Click to turn it off” / why greyed).

---

### Voice (performance / VO assists)

| Action                              | Gate                     | Tool               |
| ----------------------------------- | ------------------------ | ------------------ |
| Record / upload voice line          | Media create             | `voice.upload`     |
| Apply user voice model to line      | Voice permission + Agent | `voice.synthesize` |
| Adjust timing / character of a line | Edit media + Agent       | `voice.adjust`     |

---

### Webhooks and automations

| Action                                          | Gate               | Tool                                    |
| ----------------------------------------------- | ------------------ | --------------------------------------- |
| CRUD webhook                                    | Admin              | `webhooks.create` / `update` / `delete` |
| Set filters (enforced, not aspirational)        | Admin              | `webhooks.set_filters`                  |
| View delivery health / backlog / throttle state | Admin              | `webhooks.health`                       |
| Built-in automation: when X then Y              | Manage automations | `automations.save`                      |
| Disable automation                              | Same               | `automations.disable`                   |

---

### Wikis

| Action                           | Gate                                         | Tool                      |
| -------------------------------- | -------------------------------------------- | ------------------------- |
| Open company / project wiki      | Company access → Company Wiki / project wiki | `wiki.open`               |
| Edit wiki pages                  | Edit wiki                                    | `wiki.edit`               |
| Agent: answer using wiki context | Agent panel + Read wiki                      | `wiki.retrieve_for_agent` |

---

### Work schedule

| Action                                 | Gate           | Tool                   |
| -------------------------------------- | -------------- | ---------------------- |
| Read studio / project / user work days | Read           | `work_schedule.read`   |
| Update exceptions (holidays, offs)     | Schedule admin | `work_schedule.update` |

---

## Platform hard rules (not grantable)

| Rule                                        | Effect on Agents / API / UI                                  |
| ------------------------------------------- | ------------------------------------------------------------ |
| No self-approval                            | `review.approve` fails if actor is the artist of record      |
| System lock                                 | `records.unlock` / `timecards.unlock` always denied          |
| Finance firewall                            | Production-scoped tokens cannot read Finance tables          |
| Company table immutable shape               | Cannot customize the Company entity itself                   |
| Last enabled view                           | Cannot disable the only remaining page view                  |
| Dates do not auto-shift on dependency edits | No silent schedule mutation tool                             |
| Agent ≤ asking user                         | No tool may escalate beyond `permissions.effective_for_user` |

---

## Permission matrix coverage checklist

Use this when extending Storybook → Permissions. Every action’s **Gate** should land in one of:

1. Company access row (`COMPANY_NAV_ITEMS` + future module toggles: Finance, Template Builder, Migration, Webhooks, Billing, …)
2. Project configuration row (`PROJECT_CONFIG_ITEMS` + future: Follow config, Lock, Export, Render dispatch, Footage charts, …)
3. Per-table / per-field Hidden·Read·Create·Edit·Delete (+ conditions)
4. Hard platform rule (document here; not a tick box)

**Already in Permissions pitch today:** company nav baselines, project configure/manage pages/fields/roles/approve/share-by-link, per-field CRUD matrix, conditional row rules, Permission (API) JSON, assign users.

**Still to add as explicit matrix rows (or field-level only):** lock/unlock, follow, export, import, webhooks, automations, render dispatch, Finance module, Template Builder, Migration Assistant, Footage charts, AMI manage, theme designer, billing, client review site, desktop pipeline admin, query-field manage (subset of Manage fields), page-level vs project-wide conditional formatting scope, timecard approve vs payroll process.

---

## Agent implementation notes

1. On each user message, call `permissions.effective_for_user` (cache for the turn).
2. Before a mutating tool, call `permissions.can`; on false, call `permissions.explain_denial` and teach using `help.explain_feature`.
3. Prefer propose → user confirm → apply for destructive or blast-radius actions (permission matrix edits, payroll, cutover, apply Footage Chart to schedule).
4. Tool names in this file are the stable contract; REST paths live in OpenAPI and [api_plan.md](api_plan.md).
5. When the user asks something like “disable Card view on this page,” resolve **current page id**, check Configure gate, then `pages.views.enable`.

---

## Open

- Exact mapping of every new PROJECT_CONFIG / COMPANY_NAV id as Permissions UI grows.
- Whether some explain-only tools work when Agent panel is Hidden (proposal: product help yes; site-data tools no).
- Grouping of custom-table actions (always via `records.*` + table code, never per-table tool names).
- AMI permission model detail (per AMI ACL vs reuse entity Edit).
