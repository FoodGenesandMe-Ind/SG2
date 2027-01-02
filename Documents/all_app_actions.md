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

Living catalog of **every** product action a **User**, **API** client, or **Agent** can attempt. Companions: [Expectations_Fundamentals.md](Expectations_Fundamentals.md), [architecture.md](architecture.md), [api_plan.md](api_plan.md), [Product_roadmap.md](../Product_roadmap.md), Storybook → Studio neutral → **Permissions** (`packages/ui/src/pitch/RoleEditor.tsx`, `roles.ts`).

This file is the source of truth for:

1. The **Permissions** admin matrix (what to expose as gates).
2. The **public API** (anything the UI can do, the API can do under the same gates).
3. **Agent tool calls** (in-app support and “do it for me” help). Agents must be able to **explain** every feature even when the tool is denied.

---

## Rules that never bend

1. **One permission system.** Users, API keys (named integrations), and Agents all evaluate the same company permission + project permission(s) + field conditions + hard platform rules.
2. **Agents inherit the asking user.** An Agent acting for user U may only succeed on actions U is allowed to perform. The Agent must load U’s effective permissions before any mutating tool call. API scripts use their own integration Permission role, not a human’s, unless they explicitly sudo (audited).
3. **Denied ≠ invisible to Agents.** If a tool is denied, the Agent still knows what the feature is, why it was denied (which gate), and how a permitted person would do it—so it can teach, not stonewall.
4. **Hard platform rules** cannot be granted by any Permission role (examples: no self-approval; system-locked timecards after payroll cannot unlock; Finance tables never appear in Production; nobody can create or delete an event, and system Event fields cannot be updated).
5. **Explain tools are always available** for product knowledge (`help.explain_feature`). Data-bearing tools still respect read gates.
6. **Events.** Every successful mutating action writes an Event (same transaction). Agents and APIs can subscribe like anyone else. The Event table is a system table. Nobody can create or delete an event. System Event fields stay read-only. A Company admin can add custom Event fields, and only those custom fields can be updated.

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
- **Conditions** — row/token limits, e.g. Edit Task status only when `Assigned to` is `current_person`

**Company access** (nav / modules) and **Project configuration** (page/schema/approve/…) are separate config rows in the matrix, not field cells.

---

## Access model (Permissions UI today)

### Company access (every user has one company permission)

Baseline Default (Read): Home, My Pages, Agent panel. Notes addressed to you live under Home → Notes.

Also gateable: Company Wiki, Company Pages, Projects, People, Events, Issues, Tables (Admin). Projects and Events live under Admin; the Projects section (project workspaces) stays below company nav. Issues, Sequences, Shots, Assets, Tasks, Versions, Notes, and Reels live under Company Pages.

### Project configuration

Configure pages · Manage shared pages · Wiki pages (greyed out until wiki editing exists) · Manage permissions and members · Manage status fields · Lock and unlock records · Approve (greyed out until there is an approve action) · Share by link.

### Company config (not nav)

Configure Company pages · Manage shared pages · Manage permissions · Manage fields and settings · Lock and unlock records · Share by link.

### Per-table fields

Hidden / Read / Create / Edit / Delete per field, optional conditions (`current_person`, field comparisons, tokens).

### Starter Permission roles (examples)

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
| Summarize a Permission role in plain language        | Read that permission                                            | `permissions.summarize`          |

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
| Disable Agent panel for a Permission role                 | Manage company permissions                  | `permissions.set_config` (`agentPanel`) |

Studios may hide the Agent panel for cost or process reasons; the catalog and `help.*` tools remain available to whoever still has panel access. Support docs can still describe agents when the panel is off.

---

### API keys and API Users

| Action                                                      | Gate                            | Tool                       |
| ----------------------------------------------------------- | ------------------------------- | -------------------------- |
| List API Users                                              | Manage company admin            | `api_users.list`           |
| Create API User (a Person of type API User) with an API key | Manage company admin            | `api_users.create`         |
| Rotate / revoke API key                                     | Manage company admin            | `api_users.revoke`         |
| Assign Permission roles to an API User                      | Manage permissions              | `api_users.set_permission` |
| Call any public API as that API User                        | API User’s own Permission roles | _(client SDK)_             |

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

Same record actions as [Records (CRUD)](#records-crud) on Asset tables (project assets). Trait pages may add Tasks / Gantt / Publishes tabs.

| Action                  | Gate                             | Tool          |
| ----------------------- | -------------------------------- | ------------- |
| Open asset detail       | Read Asset                       | `assets.open` |
| Follow / unfollow asset | Follow enabled for Assets + Read | `follow.set`  |

---

### Authentication and session

| Action                       | Gate                     | Tool                         |
| ---------------------------- | ------------------------ | ---------------------------- |
| Login / logout               | Public / self            | `auth.login` / `auth.logout` |
| Refresh token                | Valid session            | `auth.refresh`               |
| Enable / use 2FA             | Self or admin policy     | `auth.mfa`                   |
| SSO (OIDC / SAML)            | Company IdP config       | `auth.sso`                   |
| Impersonate / sudo (support) | Audited super-admin only | `auth.sudo`                  |
| List / revoke sessions       | Self or admin            | `auth.sessions`              |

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

| Action                                                                                                                        | Gate                                   | Tool                                    |
| ----------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- | --------------------------------------- |
| List rules on a page / project                                                                                                | Read page or Manage fields             | `formatting.list`                       |
| Create / reorder / edit / delete rule. A number or date the field cannot store shows beside that input, and Apply stays dark. Making a rule project-wide asks first. | Configure pages or project-wide manage | `formatting.save` / `formatting.delete` |
| Preview rule                                                                                                                  | Same as edit                           | `formatting.preview`                    |
| Receive format flags with query results                                                                                       | Read records                           | _(included in `records.find`)_          |

---

### Configure pages (View → Configure)

Covers Database, Display, Conditional formatting tabs (Storybook).

| Action                                                                                                                                                                                                                                              | Gate                                                 | Tool                                                                    |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- | ----------------------------------------------------------------------- |
| Open Configure from its own gear button, left of Page (or Tab). Database changes save at once; Display changes, and the page's own conditional formatting, wait for Page > Save | Configure pages (shared) or owner (My Pages) | `pages.configure.open` |
| Rename page (Keep / Escape / green flash). A blank name, or a name already used in this project or in Company pages, stays open with the error beside the name. Escape restores the saved name. Leaving any other way also restores the saved name. | Same                                                 | `pages.rename`                                                          |
| Edit PageQuery (filters, match all/any, tokens, and "is a record in" for links that can point at several tables). The table stays fixed; a different table needs a new page. Changes wait for Update query, which stays greyed out and says why until every filter is finished. Cancel goes back to the saved query. A query that can't match anything, or is likely to be slow, asks before it saves. The field menu reopens at the chosen field. Links, people, IDs, and record names are picked as bricks with autocomplete; links from other tables, such as a Shot's Tasks, can be filtered through; text also has "contains". Each field offers only the operators that fit its value (dates: is before, is after; numbers: is less than, is greater than; media and to-dos: is empty, is not empty), and a query field opens into its values, such as Asset status > Approved is 100%. Leaving with changes asks whether to keep them | Same                                                 | `pages.query.set`                                                       |
| Index a slow query (asked after its warning, only when an index would help) | Configure pages on the project, for its pages. The Company permission to change shared pages, for Company pages. Any permission can carry it, so it is not Admins only. Everyone else saves without the question | `records.request_index` (planned; the prototype only remembers the answer) |
| See how many records the saved query returns to you, and how long it took (Configure > Database, first pane) | Same | _(included in `records.find`)_ |
| Show Query (API) JSON, ready to send: on a detail-page tab it has the open record's ID (copy; Ctrl/Cmd+A selects JSON)                                                                                                                                                                                               | Same                                                 | `pages.query.export_json`                                               |
| Select Shot \| Task in Database (manage Task fields when Gantt on)                                                                                                                                                                                  | Configure pages; Gantt enabled                       | `pages.data.select_table`                                               |
| Rename table display name. The name must be unique among tables that are not deleted. A blank or taken name stays open with the error beside the name. Escape restores the saved name.                                                              | Manage fields / schema                               | `schema.table.rename_label`                                             |
| Enable / disable views (Table, Card, Thumbnail, Kanban, Gantt)                                                                                                                                                                                      | Configure pages                                      | `pages.views.enable`                                                    |
| Per-view field show/hide and order                                                                                                                                                                                                                  | Configure pages                                      | `pages.view.set_fields`                                                 |
| Set status / number / date / link / List display options (Link and Multiple links: icon, hyperlink; Multiple links also count only as hyperlink; Status and List: long name, short name, or icon only, set for each field on its own, here or from the column header's menu; List also: Display with icon, the same checkbox, greyed out while Icon only is picked; a List shows icons until that view turns them off; a value with no icon still shows its name). The gantt's Task columns have the same options, kept apart from the table's                                                                                                           | Configure pages                                      | `pages.view.set_display`                                                |
| Set what a link to a person shows in a view, the gantt's Task columns included: initials, full name, first name with last initial, avatar (at least one; full name by default) | Configure pages | `pages.link.set_display` |
| Set related (through-link) fields on page                                                                                                                                                                                                           | Configure pages                                      | `pages.view.set_related_fields`                                         |
| Group by / Sort by                                                                                                                                                                                                                                  | Configure pages or personal unsaved, then save rules | `pages.group.set` / `pages.sort.set`                                    |
| Save / Revert / Save as new page / Save into My Pages. Save as needs a name that is unique in that project, or in Company pages for a Company page or a page saved into My Pages. A blank or taken name shows beside Name, and Save stays dark.     | Per Page menu permissions                            | `pages.save` / `pages.revert` / `pages.save_as` / `pages.save_personal` |
| On a detail-page tab, the Tab menu offers the same actions as the Page menu: Revert, Save, Save as new page, Save into My Pages, and Delete tab. The info tab has no query or views, so its Configure button is greyed out and says why. | Per Page menu permissions | `pages.save` / `pages.revert` / `pages.save_as` / `pages.save_personal` / `detail.tabs.set` |
| Delete a page (Page menu > Delete page, or right-click the page in the left nav). A warning comes first. Only the page goes; no records are deleted. Undo brings it back. Home, My Pages, Recycle bin, Company Pages, Admin, and everything in Admin cannot be deleted. | Manage shared pages; own pages in My Pages | `pages.delete` |
| Discard dirty view state                                                                                                                                                                                                                            | Self                                                 | `pages.revert`                                                          |
| Undo the last record action (one edit, or one edit on several records)                                                                                                                                                                              | Same gate as the action                              | `records.undo`                                                          |
| Dismiss the undo notice                                                                                                                                                                                                                             | Self                                                 | `records.undo_dismiss`                                                  |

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

Departments and Pipeline steps are no longer tables or traits. A studio builds them from fields: a List field such as Stage on Tasks (Company values), grouping by it, and query fields split by it. The former actions `pipeline.structure.*`, `pipeline.steps.assign`, and `schema.table.set_traits` (has_steps / has_departments) are retired.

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
| Open record detail (any table: Events and Info tabs, then the tabs configured for that table)                                   | Read record                       | `detail.open`              |
| Create a tab (right-click a tab > Create new tab, or + Create new tab when no tabs are left). The name must be unique among the tabs. Tabs are never created automatically. | Configure pages | `detail.tabs.set` |
| Delete a tab (right-click it, or Tab menu > Delete tab). A warning comes first. Only the tab goes; no records are deleted. Undo brings it back. | Configure pages | `detail.tabs.set` |
| Change what a tab shows (Configure > Database): the query that decides which records are listed, with the open record available as "This Shot", "This Asset", and so on. Applies to every record of that table, or to one project when projects may customize their own Detail Pages. | Configure pages | `detail.tabs.set` |
| Resize the top card (drag the line under the tabs; double-click to reset) | Self | UI only (no tool) |
| Show / hide header fields                                                                                                       | Configure / personal              | `detail.header.set_fields` |
| Open threaded detail (Notes, Issues)                                                                                            | Read                              | `detail.open_thread`       |
| Open has_tasks detail (Gantt tab, etc.)                                                                                         | Read                              | `detail.open_tasks`        |

---

### Events

| Action                                     | Gate                                                                                             | Tool                   |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------ | ---------------------- |
| Browse Events as a table page              | Company access → Events + Read Event                                                             | `events.find`          |
| Cursor read after ID N                     | Read Event (integration-friendly)                                                                | `events.cursor`        |
| Filter by table / type / actor             | Read Event                                                                                       | `events.find`          |
| Filter by Link: the record an event happened to, or a record reached through it (Link > Versions > Task > Link) | Read Event | `events.find` |
| Export event range (CSV / Parquet)         | Export + Read                                                                                    | `events.export`        |
| Create or delete an event                  | Nobody. The platform writes events.                                                              | —                      |
| Update a system Event field                | Nobody. System Event fields stay read-only, including for admins.                                | —                      |
| Create a custom Event field                | Company admin (Manage fields)                                                                    | `schema.fields.create` |
| Update a custom Event field                | Edit that custom field                                                                           | `events.update_custom` |
| Archive / remove hosted range after export | Company admin + policy. This conflicts with the 2026-12-16 rule that nobody can delete an event. | `events.archive_range` |
| Write custom application event             | Integration permission. This conflicts with the 2026-12-16 rule that nobody can create an event. | `events.log_custom`    |

---

### Export and import

| Action                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Gate                            | Tool                    |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- | ----------------------- |
| Export selection CSV                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Read fields exported            | `export.csv`            |
| Export XLSX / PDF reports                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Report permission               | `export.report`         |
| Copy selection                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Read                            | `records.copy`          |
| Paste records (new ids; unique required fields such as the name get " copy", then " copy 2". Copied required values that are still valid are kept. If a required field holds a value that is no longer valid, a modal names how many records, the field, and the legacy value, and asks for a valid replacement. After a pick, the next distinct legacy value and field is asked, until every new record can be created. The view stays on the page the person is on. New records on that page scroll into view if needed and flash green. If they land on another page, a notice says where they went) | Create on table                 | `records.paste`         |
| Import rows / media (bulk)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Create + import tool permission | `import.run`            |
| Bulk upload thumbnails                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Edit image fields               | `media.bulk_thumbnails` |

---

### Fields (schema)

| Action                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Gate                           | Tool                                                            |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ | --------------------------------------------------------------- |
| List fields (Company configuration)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Read schema or Manage fields   | `schema.fields.list`                                            |
| Open a field's configuration from its column header with Configure database (Configure > Database, field selected; Task fields from the gantt open with Task selected). Detail-page tabs, including Events, open the same Configure modal on Database for the tab's table, with that field selected                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Read schema or Manage fields   | UI only (no tool)                                               |
| Open the current view's display settings from a column header with Configure display (Configure > Display on the view showing now, field selected). Detail-page tabs open the same Configure modal on Display for the view showing now, with that field selected                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Configure pages                | UI only (no tool)                                               |
| Wrap text from a column header (text, the name column, web links, Link and Multiple links, formulas; shown disabled on the gantt, which can't wrap). On a record's Events tab, When follows the same wrap: off cuts overflow with an ellipsis; on wraps the value                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Configure / own page           | `pages.wrap.set`                                                |
| Create custom field (one form with Permissions and Create field below them; saved at once with its permissions, for every project and Company permission that can apply to the table, including optional per-permission conditions; a Required checkbox marks whether a new record needs a value in the field; Create field lights up once it has a name, a type, and what the type requires, such as a List's first value or a finished formula; a name already used on that table keeps Create field dark and shows "Name already taken on" that table beside the Name label until the name is valid; a Query is built one step at a time — the table, a finished filter, and what it shows; including a Link or Multiple links to one table or any number of tables; a Link to several holds one record from any of them)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Manage fields                  | `schema.fields.create`                                          |
| Edit custom field (top row shows the display name, API name, and type as text, with Edit Field name like a system field; type cannot be changed; linked tables, except removing a table the field still holds links to, unique values, Required, list values, and permissions including optional conditions save at once, and the control that changed flashes green; a finished formula saves with Save formula, and a finished query saves with Update query; Delete field stays on the form and saves at once, and asks first when the field holds values; leaving with an unfinished formula or query asks whether to keep it)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Manage fields                  | `schema.fields.update`                                          |
| Configure field (uniqueness, Required, defaults). Required is a checkbox in Configure > Database, including on a system field that a person can fill. Turning it on or off changes which fields the Create record modal lists under Required fields. On a connection table, Required is greyed out on every field, with the reason: linking a pair creates the record, so nobody is asked for a value. A system field the platform writes has no Required checkbox and no uniqueness checkboxes: ID, Date created, Created by, Date updated, Updated by, Project, Started from, Archived, API key, Template Version, Person Type, Table System name, Table System, and every Event system field. Event Kind and Person Type keep their shipped values. Started from keeps Template and Project.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Manage fields                  | `schema.fields.configure`                                       |
| Rename a field (Edit Field name on the field's top row in Configure > Database, including a custom field and a reverse link field; Keep / Enter / blur to keep; Escape cancel; green flash on keep). A blank name, or a name already used on that table, stays open with "Name already taken on" that table beside the name. Escape restores the saved name.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Manage fields                  | `schema.fields.update`                                          |
| Edit Company status list (Configure > Database, Status field: tick Show or untick to move a status to Not shown, which keeps it on records that hold it; drag shown statuses to reorder; add; edit a status's name, short name, icon, and color, asking first when records hold it; delete a status not shown that nothing uses and no project shows), Company field configuration; Status is a system field, only its values change                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Manage fields                  | `schema.status_list.edit`                                       |
| Set a project's own statuses (+ Per project configuration beside Configuration on a Status field, on that project's pages only, until the project has its own list; Company pages have no link; Company and project tabs above Permissions; the project tab ticks which statuses the project shows and drags their order, starting from Company's; a status created there also joins Company's list, not shown, and only that project edits it; Use Company statuses goes back to Company's list and order; a Company admin sees a tab for every live and template project that has its own statuses). Needs Admin > Settings > Projects to allow projects to customize their own system Status fields. If that setting is later turned off, existing project Status lists stay, and further changes wait until it is turned back on.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Manage status fields (project) | `schema.status_list.set_project`                                |
| Edit List field values (edit a value's name, short name, optional icon, and optional icon color, asking first when records hold it; removing a value nothing uses deletes it; add with a long name and an optional short name, icon, and icon color; reorder; remove; replace-in-use), Company field configuration                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Manage fields                  | `schema.list_values.edit`                                       |
| Set a field permission condition (limit Read / Create / Edit / Delete to when a person field is the current person, a checkbox is true / false, or, on People, this person is the current person)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Manage fields                  | `schema.fields.access.condition.set`                            |
| Create / edit calculated field (expression tree): numbers, dates, and text (join with + or &, text functions such as REGEXMATCH, SUBSTITUTE, LEFT; IF(), AND(), OR() as in Google Sheets, or if … then … else). Fields are named only by API name; with the formula focused, click a field's API name in the Database field list (links open to any depth) to add it                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Manage fields                  | `schema.fields.formula.set`                                     |
| Create / edit query field (create is numbered steps: Quick Start from a detail link, or Build from scratch through table, filters, and what it shows; each step has a why and two examples; after add, Database keeps those steps. Cmd+click a summary cell opens or closes every row in that column. A table, filter groups that can walk links and compare to This record, then a summary — record count, status percentage, status breakdown, sum, earliest, and the other column-summary kinds — or one record by a sort, or a list; optional one column per value of a List or Status field, with the query field's name once in a row above its columns (drag that header's right edge to resize the group: the width change is shared equally across its columns), and a Column headers step for a Status or a List where a value has an icon (name, pill with name, pill with short name, icon only; a List with no icon on any value always shows each value's name); fields and order of the list it opens, set like Display's field list: shown fields with grips to reorder, Not shown below, and a + on every link to list a field of the linked record; open on every row). A column can be sorted. Update query saves a finished change to the field's steps; it stays dark until the steps make a valid query. Planned: filter and group a page by a query field; project / company scope | Manage fields                  | `schema.fields.query.set`                                       |
| Open a query value to list the linked records behind it                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Read records                   | UI only (no tool; `schema.fields.evaluate` returns the records) |
| Delete / revive field                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Manage fields                  | `schema.fields.delete` / `revive`                               |
| Hide / show field without deleting data                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Manage fields                  | `schema.fields.visibility.set`                                  |
| Show a hidden reverse link field                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Manage fields                  | `schema.fields.reverse.show`                                    |
| Hide a reverse link field                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Manage fields                  | `schema.fields.reverse.hide`                                    |
| Edit a reverse link field's label and availability (API name stays)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Manage fields                  | `schema.fields.reverse.update`                                  |
| Edit the records in a reverse link field (writes the owning field)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Edit the owning field          | `records.reverse.set`                                           |
| Set field permissions (who sees/edits), from Permissions or Configure > Database pane 3                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Manage permissions             | `permissions.set_field`                                         |
| Evaluate query/calculated field for rows                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Read field                     | `schema.fields.evaluate`                                        |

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

| Action                                            | Gate                     | Tool                               |
| ------------------------------------------------- | ------------------------ | ---------------------------------- |
| Enable Finance module                             | Company admin            | `finance.module.enable`            |
| Toggle Production ↔ Finance view                  | User has both accesses   | `finance.view_toggle`              |
| CRUD Finance-only tables (GL, rates, benefits, …) | Finance Permission roles | `finance.records.*`                |
| Add Finance-owned field onto Production table     | Finance manage fields    | `finance.fields.add_on_production` |
| Run payroll processing workflows                  | Finance payroll role     | `finance.payroll.run`              |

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
| Set bar labels (left/right/none), saved with the page                                                                                             | Configure / personal                      | `gantt.bar_labels.set`               |
| Group / sort tasks on gantt                                                                                                                       | Configure / personal                      | `gantt.group.set` / `gantt.sort.set` |

Dates never move automatically from dependency edits; violations stay visible.

---

### Global search

| Action                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Gate              | Tool          |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- | ------------- |
| Search record names from the top Global search field. As the person types, up to 10 matching names appear, limited to records they can read and to tables included in Admin > Settings > Global Search. The list updates with each character. Clicking a result opens that record's detail page, including a record that is not on the page you are on. The detail breadcrumbs are the path you took, then the record. Escape or a click outside leaves the search field. | Read those tables | `search.text` |
| Search within a page, a detail-page tab, or a list of linked records. Finds records whose name, or any field shown in the table, contains the text, in every view. The count reads "11 of 131 shots". Escape clears it. It works on top of Filters, is not saved with the page, and never matches the name of a linked record the person cannot read. | Read page table   | `search.page` |
| Search navigation tree                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Visible nav only  | `search.nav`  |

---

### Grouping and sorting

| Action                                                                                                                                                                                                                                                    | Gate                           | Tool                       |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ | -------------------------- |
| Open Group dialog (detail-page tabs; table pages group in Configure > Display or from a column's right-click Group by)                                                                                                                             | Read page                      | `pages.group.open`         |
| Ungroup from a column header's right-click menu: removes every grouping on that view, not only the grouping on that column                                                                                                                                | Read page                      | `pages.group.set`          |
| Set up to ten group levels                                                                                                                                                                                                                                | Configure / personal then save | `pages.group.set`          |
| Set multi-level sort                                                                                                                                                                                                                                      | Same                           | `pages.sort.set`           |
| Click column header to sort                                                                                                                                                                                                                               | Read                           | `pages.sort.toggle_column` |
| Set a field's summary per view (Configure > Display, or column right-click > Summary…): record count, filled, empty, unique, sum, average, median, min, max, range, earliest, latest, date range, checked, unchecked, percentage, status breakdown | Configure / personal then save | `pages.summary.set`        |
| Choose where each field's summary shows in a view: Total row, group headers, kanban column headers                                                                                                                                                        | Same                           | `pages.summary.places`     |

---

### Notes on Home and notifications

Addressed notes live under Home → Notes (not a separate left-nav Inbox).

| Action                               | Gate                  | Tool                              |
| ------------------------------------ | --------------------- | --------------------------------- |
| Open Notes on Home                   | Company access → Home | `nav.open` (`home`) / Notes tab   |
| List notes (read/unread)             | Home → Notes          | `inbox.list`                      |
| Mark read / unread                   | Own notes             | `inbox.mark_read`                 |
| Create smart folders / labels        | Home → Notes          | `inbox.smart_folders.set`         |
| Manage notification subscriptions    | Self                  | `notifications.subscriptions.set` |
| Set email delivery preferences       | Self / group admin    | `notifications.email.set`         |
| Send / suppress group email controls | Group email admin     | `notifications.group_email.set`   |

---

### Issues (threaded)

| Action                                                                                                                                                                                                                   | Gate                      | Tool                      |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------- | ------------------------- |
| CRUD Issue                                                                                                                                                                                                               | Table access              | [Records](#records-crud)  |
| Reply public / internal note on thread                                                                                                                                                                                   | Create Note + link policy | `issues.reply`            |
| Set which of a link field's tables the company links to (Configure > Database, "Tables this field links to"; links already made stay). Task Link can also add a table, including one created later, with "Add a table…". | Manage fields             | `links.allowed_types.set` |
| Enable a connection table for one of the tables a Multiple links field links to (Configure or Settings > Database, third pane, "Tables it can link to": the checkbox right after each table, "Enable ShotAssetConnection_assets"). Each linked table has at most one, named from the two tables, then Connection, then the field's API name. Checking it creates the table with one record for each pair already linked, flashes green, and then greys the checkbox out: once enabled, it cannot be disabled and must be deleted. The table is Company-owned, appears in Admin Tables, gets the usual system fields, and an admin can create pages of it and custom fields on it. Those custom fields also show, read-only, on the detail tabs that follow the link (a Shot's Assets tab, an Asset's Shots tab). A single Link field has no connection table, and neither do a connection table's own fields. | Manage schema | `schema.connection_table.enable` |
| Create a connection record by linking a pair. Each pair has exactly one record. Its two links and its name come from the pair and are read-only; Linking is the only way: nobody, including Admins, can create a record on the connection table. + Add, Paste, and the Create permission are greyed out and say to link the pair instead. The API refuses it too. | Edit on the owning field | `connections.link` |
| Unlink a pair that has a connection record (from either side, or from several records at once). A warning names the records that go to Recycle bin; Cancel keeps the link. Linking the pair again, or restoring from Recycle bin, brings the record and its data back. After Recycle bin is emptied, linking the pair starts a new, empty record. Unlinking is the only way: nobody, including Admins, can delete a record on the connection table. Delete and the Delete permission are greyed out and say to unlink the pair instead. The API refuses it too. | Edit on the owning field | `connections.unlink` |
| Delete a field a connection table depends on (either of its two links, or the Multiple links field it was made from). A danger-bordered warning names every connection table that stops working and how many records go with them. | Manage schema | `schema.fields.delete` |
| Toggle thread order                                                                                                                                                                                                      | Read                      | `issues.thread.set_order` |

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
| Lock record (user lock)             | "Lock and unlock records" on the project permission; Company "Manage schema" for a record with no project | `records.lock`                                        |
| Unlock user-locked record           | Same as Lock record               | `records.unlock`                                      |
| Observe system lock (payroll, etc.) | Read                              | _(read-only; unlock denied always)_                   |
| Explain lock state to user          | Always (explain)                  | `help.explain_feature` / `permissions.explain_denial` |

A locked record cannot be edited, linked, unlinked, or deleted from any page until it is unlocked. A system lock cannot be unlocked.

- **Links count from both sides.** Another record cannot link to a locked record or unlink from it. In a link editor and in Create, locked records are greyed out and say why.
- **Delete** is greyed out for a locked record, for any record linked to one, and for a project that holds one.
- **Paste** is greyed out when a copy would link to a locked record. **Restore** from Recycle bin waits for the same reason.
- **Archive** and **Unarchive** are greyed out for a locked project.
- The Locked field itself stays editable for people who can lock and unlock.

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

### Home / My Pages (user home)

| Action                                           | Gate                      | Tool                   |
| ------------------------------------------------ | ------------------------- | ---------------------- |
| Open Home (Notes, Tasks, Timecards, Events tabs) | Company access → Home     | `nav.open` (`home`)    |
| Open My Pages                                    | Company access → My Pages | `nav.open` (`myPages`) |

---

### Navigation and folders

| Action                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Gate                                      | Tool                                 |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------- | ------------------------------------ |
| Open left-nav destination                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Company/project access for that item      | `nav.open`                           |
| Open a Company table row on the Company page for that table, with no project filter                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Company access → that table               | `nav.open`                           |
| See a listed page as a dead link when it belongs to a project the viewer has no permission on                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Project permission on that page's project | UI only (no tool)                    |
| Open Admin > Permissions                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Company access → People                   | `nav.open` (`permissions`)           |
| Open Admin > Settings                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Company access → Admin                    | `nav.open` (`settings`)              |
| Switch the showing theme between light and dark (top bar, left of Inbox). Every person can do this. The chosen theme stays the same.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Self                                      | `themes.user.set_mode`               |
| Choose an avatar: a pre-made one, or an uploaded picture that is moved and resized in a square. Saves at once. Opens from the picture on the person's page or Home, and from Avatar on the Info tab | Edit on Person > Avatar in the Company permission. Executive, Accounting, and Default have it only when this person is the current person | `people.avatar.set` |
| Remove an avatar, so initials show instead | Same as choosing one | `people.avatar.clear` |
| Open Admin > Settings > Database. The first pane lists every table. The next panes are the same field list and field configuration as Configure > Database. Query and Query (API) stay hidden. Every change saves at once; there is no Save or Revert to Saved. Only a field form's own unsaved typing asks whether to keep it when leaving (another Settings tab, another table, or leaving Settings).                                                                                                                                                                                                                                                                                                                                                                                                                 | Manage schema                             | `schema.fields.configure`            |
| Include or exclude a table in Global Search (Admin > Settings > Global Search). Events, Tables, and Permissions start excluded. A change takes effect at once. Permission filtering still applies.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Company access → Admin                    | `search.settings.set`                |
| Allow Projects to customize their own system Status fields (Admin > Settings > Projects). On by default. Turning it off leaves existing project Status lists in place and blocks further changes until it is turned back on. While it is off, Create, Edit, and Delete on Manage status fields stay disabled on Project permissions. Changing a project's statuses still needs the Manage status fields project permission.                                                                                                                                                                                                                                                                                                                                                                                                    | Manage schema                             | `schema.status_list.allow_project`   |
| Allow Projects to customize their own Detail Pages (Admin > Settings > Projects). Off until turned on. Turning it off leaves existing project Detail Pages in place and blocks further changes until it is turned back on. While it is on, tab changes made in a project apply to that project only; while it is off, they apply to every project.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Manage schema                             | `pages.detail.allow_project`         |
| Pick a preset or custom theme (Admin > Settings > Themes). Themes start collapsed. Expand one to see its Dark and Light color swatches. The choice changes the colors on screen. Presets are Studio, Classic, Bold, and Vintage. The light or dark set showing follows the toggle in the top bar.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Manage schema                             | `themes.user.set`                    |
| Resize the Themes color swatches with the same size slider as Thumbnail view (Admin > Settings > Themes). The swatches start 25% smaller than the previous default. That starting size sits in the middle of the slider, with the same travel left to make them smaller and right to make them larger.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Self                                      | `themes.swatch_size`                 |
| Create a custom theme (Admin > Settings > Themes > + Custom theme). The dialog asks for a theme name first. Then "Pick your starting point" has a list labeled "Pick an existing theme", and a link "Or, pick a starting palette." The link opens the Status color picker, already set to the current Accent color, with Monochromatic, Complementary, Triadic, and Analogous below it. Each shows its harmony color bar, then a Dark bar and a Light bar with every color that will be in the theme. The name must be unique. Picking an existing theme and leaving the name blank fills the name as that theme plus " copy". Choosing an existing theme closes the palette section and returns the dialog to its narrower width. Create theme adds both a dark set and a light set. The new theme appears on Themes.         | Manage schema                             | `themes.company.create`              |
| Rename a theme (Admin > Settings > Themes). Edit theme name sits to the right of the name. A blank or taken name stays open with the error beside the name. Escape restores the saved name. Keep shows the green flash.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Manage schema                             | `themes.company.edit`                |
| Delete a custom theme (Admin > Settings > Themes). Delete sits beside Edit theme name on each custom theme. Preset themes have no Delete. The current theme's Delete stays disabled, and says to choose another theme first.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Manage schema                             | `themes.company.delete`              |
| Change a theme color (Admin > Settings > Themes), including a preset. Expand the theme to see Dark and Light. Click the swatch or its label. A row opens below that swatch's row, the swatch moves to the left of that row, and the old place stays blank. The Status color picker sits beside the swatch, already set to the current color: the theme's colors as swatches, then Other. Clicking a swatch or Other changes the color and leaves the row open. Done, at the far right, moves the swatch back and collapses the row. Escape does the same. Save lights up after a color changes. Revert to Saved puts back the colors last saved. A preset also has Revert to original, to the left of Revert to Saved, which puts back the shipped name and colors. After Save, the undo notice at the top can undo that save. | Manage schema                             | `themes.company.edit`                |
| Open / collapse left nav                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Self preference                           | `nav.toggle`                         |
| Resize left nav width                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Self preference                           | `nav.resize`                         |
| Create a folder or a page from the left nav (right-click > Create new folder / Create new page). Folders can hold folders. My Pages holds pages only. | Manage shared pages; anyone can create a page in My Pages | `nav.folders.set` / `pages.create` |
| Delete a folder (right-click > Delete folder). A warning comes first. Its pages and folders move up one level; no records are deleted. | Manage shared pages | `nav.folders.set` |
| Rename a folder (not built yet) | Manage shared pages or admin | `nav.folders.set` |
| Move a page or folder (right-click > Move to). Lists the folders in the same company or project space, and the top level of that space when it is inside a folder. A folder cannot move into itself. | Manage shared pages | `nav.folders.place_page` |
| Recompute page level from query (company vs project)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | On save query                             | _(automatic with `pages.query.set`)_ |

---

### Teams

| Action                                                                  | Gate                        | Tool                     |
| ----------------------------------------------------------------------- | --------------------------- | ------------------------ |
| Create / edit / delete a team                                           | Company permission on Teams | `teams.set`              |
| Set company / project availability (`at_company`, `projects`)           | Edit Teams                  | `teams.set_availability` |
| Edit team members                                                       | Edit Teams.members          | `teams.members.set`      |
| Address a note to a team (stored as the team; Inbox expands to members) | Create Note + read Team     | `notes.set_addressing`   |

---

### Notes

| Action                          | Gate                               | Tool                            |
| ------------------------------- | ---------------------------------- | ------------------------------- |
| Create note / reply in thread   | Create Note                        | `notes.create` / `notes.reply`  |
| Edit / delete note              | Edit/Delete Note                   | `notes.update` / `notes.delete` |
| Set note status (open/close, …) | Edit status                        | `notes.set_status`              |
| Address / CC people and Teams   | Create/Edit; Teams read for picker | `notes.set_addressing`          |
| Set multi-links on note         | Edit links + allowed types         | `notes.set_links`               |
| Read thread                     | Read Note                          | `notes.thread_read`             |
| Subscribe to note thread        | Self                               | `notes.subscribe`               |

---

### Pages (Saved Pages)

| Action                                                                                                                                                          | Gate                                     | Tool                   |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- | ---------------------- |
| Create page                                                                                                                                                     | Create shared or personal per permission | `pages.create`         |
| Delete page                                                                                                                                                     | Manage shared pages or owner             | `pages.delete`         |
| List pages visible to user                                                                                                                                      | Read                                     | `pages.list`           |
| Share a page with people (Page menu > Share with people). It appears in their My Pages, under Shared with Me, and gives no access to records. The dialog warns about anyone with no permission on the project. | Anyone who can open a shared page; only the owner of a personal page | `pages.share` |
| Remove a page shared with you from your own list (right-click it in Shared with Me). The page stays for everyone else. | The recipient | `pages.share.leave` |
| Share by link (Page menu > View-only links): Data only as of a date, or Dynamic page | Share by link, on the project or in the Company permission | `pages.share_link` |
| Compare: personal override vs shared                                                                                                                            | Read                                     | `pages.overrides.read` |
| Open any saved table page from the navigation (every table uses the same views, toolbar, and Configure; Gantt only when the table is Tasks or has tasks) | Read the page's table                    | `pages.open`           |

---

### Permissions admin

| Action                                                                                                                                              | Gate                                    | Tool                             |
| --------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- | -------------------------------- |
| List company / project Permission roles                                                                                                             | Manage permissions (or read-only admin) | `permissions.list`               |
| Create permission (copy or blank). A permission name is required and must be unique. The error shows beside Permission name, and Create stays dark. | Manage permissions                      | `permissions.create`             |
| Rename permission. A blank or taken name stays open with the error beside the name. Escape restores the saved name.                                 | Manage permissions                      | `permissions.rename`             |
| Edit access matrix (config + tables/fields)                                                                                                         | Manage permissions                      | `permissions.set_matrix`         |
| Set field/row conditions (tokens)                                                                                                                   | Manage permissions                      | `permissions.set_condition`      |
| Assign user company permission (Admin > Permissions, or the Company permission cell in Admin > People). Refused when nobody could manage permissions afterwards. Written to Events. | Manage permissions | `permissions.assign_company` |
| Add a person to a project, change their permission, or remove them (People and permissions, from the project's right-click menu in the left nav or in Admin > Projects, or Admin > Permissions). Someone who can manage Company permissions can add themselves. Written to Events. | Manage permissions and members on the project, or Manage permissions in the Company permission | `permissions.assign_project` |
| Remove user from permission                                                                                                                         | Same                                    | `permissions.unassign`           |
| Compare two Permission roles side-by-side                                                                                                           | Manage or read permissions              | `permissions.compare`            |
| Read Permission (API) JSON (copy; Ctrl/Cmd+A selects JSON)                                                                                          | Manage permissions                      | `permissions.export_json`        |
| Confirm blast-radius change (“all users with this permission”)                                                                                      | Manage permissions                      | `permissions.apply_with_confirm` |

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

| Action                                                                                                                                                                             | Gate                                        | Tool                               |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- | ---------------------------------- |
| List / open projects                                                                                                                                                               | Company access → Projects + Read            | `projects.list` / `projects.open`  |
| Create project from template or existing. The project name must be unique among projects that are not deleted. The error shows beside Project name, and Create project stays dark. | Create Project                              | `projects.create`                  |
| Review who will have access before creating a project                                                                                                                              | Create Project                              | `projects.create`                  |
| Grant read-only access to all new projects                                                                                                                                         | Manage permissions                          | `permissions.grant_new_projects`   |
| Delete project (Context menu item on the Project table). A warning says deleting the project also deletes all of its records. The project and those records go to Recycle bin.     | Delete                                      | `projects.delete`                  |
| Set a project's icon (double-click the Icon cell on Admin > Projects to open the icon picker; the left nav shows it beside the project)                                            | Edit on the Project Icon field              | `records.update`                   |
| Archive project (Context menu item on the Project table). The project stays on Admin > Projects, leaves the live Projects list, and appears in Archived.                           | Project admin                               | `projects.archive`                 |
| Unarchive project (Context menu item on the project row in Archived)                                                                                                               | Project admin                               | `projects.unarchive`               |
| Open Archived folder under Projects                                                                                                                                                | Project permission on that project          | `projects.archive.open`            |
| Open Template projects folder under Projects (one entry per template project you are on, each with its own pages)                                                                  | Project permission on that template project | `projects.template.open`           |
| Add and edit records in a template project (sample records; they stay out of Company pages, dashboards, queries, and other projects)                                               | Project permission on that template project | `records.create`, `records.update` |
| Update project last accessed                                                                                                                                                       | Self                                        | `projects.touch`                   |
| Show a Company table in a project through configured views                                                                                                                         | Configure pages                             | `projects.views`                   |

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

Applies to **every** system and custom table (Shots, Assets, Tasks, Versions, People, Jobs, …) under that table’s field gates.

| Action                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Gate                         | Tool                                      |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------- | ----------------------------------------- |
| Create record (+ Add on a table page opens Create {record}. Required fields lists every field marked Required. Other fields starts collapsed and, when opened, shows the other fields a person can fill out. Create stays greyed out, saying why, until required fields are filled in. A bad number, a bad date, or a unique clash shows beside the field label, including on a filled Other field. Unique values must not clash. The record is made in the page's project and stays in the view you were in: it scrolls into view and flashes green, or, when it lands on another page, a notice gives its place in the sort order and the record count flashes green on OK. On Company pages + Add is greyed out for tables whose records belong to a project, and says why) | Create on required fields    | `records.create`                          |
| Read / find one                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Read                         | `records.get` / `records.find`            |
| Update field(s) (double-click a value in a table, card, kanban, or thumbnail view, or on a record's detail page: its header and its Info tab. Links and people edit as bricks with autocomplete. A read-only viewer, a locked record, a read-only field, or a permission condition says why, and the Info tab says so at the top when the record is locked or view-only. Bookkeeping fields and the lock stay read-only on the detail page. In table, card, and thumbnail view, when several records are selected, double-clicking a field on one of them opens the usual editor with a header such as "Edit Status on the 10 selected Shots", and the chosen value is written to every selected record that can be edited. Each of those fields then flashes green. One selected record keeps the single-record edit)                                                                                                           | Edit those fields + unlocked | `records.update` / `records.update_field` |
| Delete                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Delete                       | `records.delete`                          |
| Open Recycle bin                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Everyone; it lists only records they may read | `recycle.list`                            |
| Restore from Recycle bin                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Delete, on the record's own permission | `recycle.restore`                         |
| Empty Recycle bin                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Delete on every record in it | `recycle.empty`                           |
| Inline cell edit (UI). A value the field cannot keep flashes red, restores the previous value, and shows the reason at once beside the cell.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Edit field                   | `records.update_field`                    |
| Open selection context menu (copy / export / delete)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Per command                  | `records.selection_action`                |

---

### Related fields and relationships

| Action                                                                                                                                                                                                                                                                                            | Gate                                           | Tool                            |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- | ------------------------------- |
| Traverse links to any depth (Configure > Database and Display field lists, table, card, thumbnail, kanban, gantt, page filters, query fields, group, sort, formulas, conditional formatting). A link to many records lists each value                                                             | Configure pages + Read related                 | `pages.view.set_related_fields` |
| Read inverse relationship lists (two-way links; e.g. Shot.task_link_reverse ↔ Task.link, Asset.shot_assets_reverse ↔ Shot.assets)                                                                                                                                                                 | Read                                           | `records.related.list`          |
| Add / remove links (Link and Multiple links fields, to any table with records, e.g. Shot > Reels)                                                                                                                                                                                                 | Edit the link field                            | `records.links.set`             |
| Open a linked record's detail page from a hyperlink (any table; same layout as Shot detail)                                                                                                                                                                                                       | Read the linked table                          | `records.get`                   |
| Go back to an earlier page through the navigation-path breadcrumbs (returns to the tab you left). The trail is the path taken, including when Global search opened the record from Home, Permissions, Settings, Recycle bin, or a dashboard. The page crumb and Back name that same previous page | None (client navigation)                       | n/a                             |
| Hide a column in this view from the column header menu (table and gantt; on the table, not the column that names each row; the gantt can hide its Task column)                                                                                                                                    | None until saved; saving needs Configure pages | `pages.view.set_fields`         |
| Display or hide fields from the eye (after the last column header in Table and Gantt; end of the Totals bar in Cards, Thumbnails, Kanban), which opens Configure > Display on that view's tab                                                                                              | Configure pages                                | `pages.view.set_fields`         |
| Open every linked record from a count hyperlink (gantt for Tasks, table otherwise)                                                                                                                                                                                                                | Read the linked table                          | `records.related.list`          |
| Configure allowed link types (Notes/Issues/…) as Company field configuration                                                                                                                                                                                                                      | Manage fields                                  | `links.allowed_types.set`       |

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
| Create view-only link (snapshot or live). Not while the page has unsaved changes. Records from projects where you may not share by link are left out. Written to Events. | Share by link | `pages.share_link.create` |
| List a project's or Company pages' active links, copy one, or preview what it shows | Share by link | `pages.share_link.list` |
| Revoke link. You are asked first, and it cannot be turned back on. Written to Events. | Share by link | `pages.share_link.revoke` |
| Open shared link (external)              | Token validity | `pages.share_link.open`   |

---

### Shots (records)

[Records](#records-crud) on Shot + detail/follow/gantt as traits allow.

| Action                                                                                                           | Gate                       | Tool                  |
| ---------------------------------------------------------------------------------------------------------------- | -------------------------- | --------------------- |
| Open shot detail tabs (Events, Shot info, then the Shot table's configured tabs: Tasks, Versions, Notes, Assets) | Read                       | `detail.open`         |
| Dispatch to render (when approved final)                                                                         | Render dispatch permission | `render.dispatch`     |
| Read render job manifest                                                                                         | Read                       | `render.manifest.get` |

---

### Status display

| Action                                              | Gate              | Tool                                |
| --------------------------------------------------- | ----------------- | ----------------------------------- |
| Set status cell value                               | Edit status field | `records.update_field`              |
| Set how status shows (long / short / icon) per view | Configure pages   | `pages.view.set_display` (`status`) |

---

### Tables (schema admin)

| Action                                                                                                                                                      | Gate                                   | Tool                      |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- | ------------------------- |
| List tables                                                                                                                                                 | Company access → Tables or schema read | `schema.tables.list`      |
| Set a table's icon (double-click the Icon cell on Admin > Tables to open the icon picker; the left nav and the rest of the UI show that icon for the table) | Edit on the Table Icon field           | `records.update`          |
| Create custom table (Company-owned; a project-based table has `project`)                                                                                    | Manage schema, a Company permission    | `schema.tables.create`    |
| Enable a connection table from a Multiple links field (Configure or Settings > Database). See Links.                                                 | Manage schema                          | `schema.connection_table.enable` |
| Set table traits (has_tasks, has_steps, has_departments, threaded, has_timecards)                                                                           | Manage schema                          | `schema.table.set_traits` |
| Delete / revive table                                                                                                                                       | Manage schema                          | `schema.tables.delete`    |

---

### Tasks, sub-tasks, and to-dos

| Action                                                                                                                                                                    | Gate                              | Tool                                 |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- | ------------------------------------ |
| CRUD Task / sub-task (parent link; any table with a parent field shows sub-rows under their parent, with an arrow)                                                        | Task field access                 | `tasks.*` → [Records](#records-crud) |
| A parent task's status follows its sub-tasks (the shared status, else the earliest in the Status field's order); it cannot be set by hand, and trying says why on the row | Read                              | derived, no tool                     |
| Open a task's detail page from its name (Tasks table, gantt, and a record's Tasks tab): Events, Task info, the Task table's tabs, and every Task field in the header      | Read Task                         | `records.get`                        |
| Assign people / groups                                                                                                                                                    | Edit assignee fields              | `tasks.assign`                       |
| Add / toggle to-do items                                                                                                                                                  | Edit to-dos                       | `tasks.todos.set`                    |
| Read open to-do summary                                                                                                                                                   | Read                              | `tasks.todos.summary`                |
| Apply task template(s) à-la-carte with provenance                                                                                                                         | Create Task + template permission | `tasks.templates.apply`              |
| Set scheduling gap after dependency                                                                                                                                       | Edit schedule fields              | `tasks.schedule.set_gap`             |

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

| Action                                                                                                              | Gate                | Tool                    |
| ------------------------------------------------------------------------------------------------------------------- | ------------------- | ----------------------- |
| Pick shipped theme                                                                                                  | Self                | `themes.user.set`       |
| Toggle light / dark                                                                                                 | Self                | `themes.user.set_mode`  |
| Open theme designer                                                                                                 | Company theme admin | `themes.designer.open`  |
| Create company theme (fork or blank)                                                                                | Same                | `themes.company.create` |
| Edit theme colors                                                                                                   | Same                | `themes.company.edit`   |
| Pick a theme, or create a custom theme, from Admin > Settings > Themes. Light and dark are switched in the top bar. | Manage schema       | `themes.company.create` |
| Switch light or dark from the top bar                                                                               | Self                | `themes.user.set_mode`  |
| Delete a custom theme from Admin > Settings > Themes. The current theme cannot be deleted.                          | Manage schema       | `themes.company.delete` |

A preset theme can be edited. Revert to original puts its shipped name and colors back.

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

### People

| Action                                                          | Gate                                    | Tool                               |
| --------------------------------------------------------------- | --------------------------------------- | ---------------------------------- |
| List / search people                                            | Company access → People                 | `users.list`                       |
| Open person detail (Events, Tasks, Notes, Timecards)            | Read Person                             | `people.open`                      |
| Invite person                                                   | Manage people                           | `users.invite`                     |
| Edit profile / department / rates (rate fields often Finance)   | Edit People fields as allowed           | `users.update`                     |
| Deactivate person                                               | Manage people                           | `users.deactivate`                 |
| Add a reverse column to a page                                  | Manage pages                            | `pages.columns.add`                |
| Rename a reverse link field label                               | Manage fields                           | `schema.fields.reverse.rename`     |
| Open the owning field from a reverse                            | Manage fields                           | `schema.fields.reverse.open_owner` |
| Load more links in a cell                                       | Read records                            | UI only                            |
| Page the linked-records list                                    | Read records                            | UI only                            |
| Page a table, cards, thumbnails, or gantt, 50 records at a time | Read records                            | UI only                            |
| Load more cards in a kanban column when it is scrolled          | Read records                            | UI only                            |
| Create a team                                                   | Company access → Teams                  | `teams.create`                     |
| Address a note to a team                                        | Create notes                            | `notes.to.team`                    |
| Set memberships / permissions                                   | [Permissions admin](#permissions-admin) | `permissions.assign_*`             |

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
| Edit wiki pages                  | Wiki pages                                   | `wiki.edit`               |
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
2. Project configuration row (`PROJECT_CONFIG_ITEMS`, which includes Lock and unlock records + future: Follow config, Export, Render dispatch, Footage charts, …)
3. Per-table / per-field Hidden·Read·Create·Edit·Delete (+ conditions)
4. Hard platform rule (document here; not a tick box)

**Already in Permissions pitch today:** company nav baselines, project configure/manage pages/wiki pages/fields/roles/approve/share-by-link, per-field CRUD matrix, conditional row rules, Permission (API) JSON, assign users.

**Still to add as explicit matrix rows (or field-level only):** follow, export, import, webhooks, automations, render dispatch, Finance module, Template Builder, Migration Assistant, Footage charts, AMI manage, theme designer, billing, client review site, desktop pipeline admin, query-field manage (subset of Manage fields), page-level vs project-wide conditional formatting scope, timecard approve vs payroll process.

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
- Grouping of custom-table actions (always via `records.*` + table name, never per-table tool names).
- AMI permission model detail (per AMI ACL vs reuse entity Edit).
