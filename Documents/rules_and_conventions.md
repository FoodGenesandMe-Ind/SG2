# Rules and conventions

Living catalog of **names, terms, and casing** for SGPipeline. Companions: root [Product_roadmap.md](../Product_roadmap.md) (software build order), [Business_roadmap.md](../Business_roadmap.md), [Expectations_Fundamentals.md](Expectations_Fundamentals.md), [architecture.md](architecture.md), [api_plan.md](api_plan.md), [all_app_actions.md](all_app_actions.md), [AGENTS.md](../AGENTS.md).

This file is the place to look when two words have been used for the same thing. Prototype code may still use an older name; system names are flagged to Nephi and are not renamed by an agent on their own ([AGENTS.md](../AGENTS.md)). N4 is approved: leftover camelCase field codes become snake_case. N5 is approved: record keys follow those schema codes; TypeScript language identifiers stay camelCase.

Working product name: **SGPipeline** (renameable). Brand / legal name is still open (roadmap G2).

---

## 1. How names work

Three layers, always:

| Layer                        | What it is                         | Example                           |
| ---------------------------- | ---------------------------------- | --------------------------------- |
| **UI label**                 | What a person sees                 | People, Assigned to, Date created |
| **Table / field** `api_name` | Stable API and catalog schema name | `Shot`, `assigned_to`             |
| **Token**                    | Query / permission placeholder     | `current_person`                  |

`api_name` **is the shared catalog key** on both `TableDef` and `FieldDef`. Do not use field `code` or table `table_name` for that key. Relabeling changes `label` only.

`code` remains only where it means something else: `ListValue.code` (private status/list short id), and ordinary record fields whose `api_name` is `code` (Project code, Asset code). Project code and Asset code are user-created example fields, not system fields.

Rules already in force:

1. **Field** `api_name` **values, tokens, reverse names, and record keys use** `snake_case`**:** `assigned_to`, `created_by`, `created_at`, `current_person`. No `Id` suffix on a link field.
2. **TypeScript and React language identifiers stay** `camelCase`**:** functions, components, props, local variables (`onSave`, `nameField`).
3. **Table** `api_name` **values are PascalCase singular:** `Shot`, `Person`. The UI label is usually the plural: Shots, People.
4. **The** `api_name` **is set when the table or field is created.** A later rename changes the label only.
5. **System names are not renamed by agents** unless Nephi has already approved that rename (N4). Flag the rest.
6. **UI copy** follows copy-grammar. A field shows its own label; the label does not change with count.
7. **Status and List values:** people see names. The public API accepts the long name and the short name. Records store the private short `ListValue.code` (for example `ip`). The API maps long ↔ short on the way in and out. Do not rename `ListValue.code` to `api_name`.
8. **Very few system things.** Ask Nephi before making anything `system: true`. Stage, Asset type, Level, Department, Step, and Phase are use-case examples of fields a studio can create.
9. **Permissions, not membership.** Say permission or permissions when that is the meaning.
10. **Links, not membership.** Prefer link, links, or the records in the links field.
11. **Teams.** Team wording can say member.
12. **Link field types** are `link` and `multi_link`. UI labels stay Link and Multiple links.
13. **Reverse API names** are `{table}_{field}_reverse`.
14. **Public REST paths** use `/tables/shots`. Table names stay PascalCase (`Shot`).
15. **Company** is the client. **Site** is the URL assigned to that company, for example `SG2.{company}.app`.
16. **A table is project-based when it has the** `project` **field.** There is no `has_project` trait. The table-creation wizard can add that field; the field itself is the rule.
17. **Page** is the destination. **Save** is a verb: you save the page into the left nav; you can save the Page into My Pages; you can save the altered page as a new page and give it a new name.
18. **A field's type cannot be changed after it is created.** The Type picker exists only while creating; every other setting (name, values, formula, query, permissions) can change.
19. **Connection table** `api_name` **and label** are `[Table that owns the Multiple links field][Table the field links to]Connection_[field api_name]`. `Shot.assets` linked to Asset makes `ShotAssetConnection_assets`; the same field linked to Environment makes `ShotEnvironmentConnection_assets`; a second field, `Shot.assets_2`, makes `ShotAssetConnection_assets_2`. Each table a Multiple links field links to can have one. Its two link fields are named for the tables they link to (`shot`, `asset`) and are user-created fields, not system. Its records are made only by linking a pair and ended only by unlinking it: nobody, including Admins, can create or delete one directly. None of its fields can be set Required: its links and name always come from the link, and its custom fields start empty.
20. **The** `api_name` `thumb` **is reserved** for the system Media field that Thumbnail view requires. A custom field that would take it gets `thumb2`, then `thumb3`, and so on. Its label is not changed.

---

## 2. Decided terms

| Pick                                            | Retire / avoid                                     | Definition                                                                                                                                                                                               |
| ----------------------------------------------- | -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **table**                                       | entity (as our product word)                       | A catalog object that holds records.                                                                                                                                                                     |
| **record**                                      | entity                                             | One item in a table.                                                                                                                                                                                     |
| **field**                                       | column as the schema word                          | A typed property of a table.                                                                                                                                                                             |
| **link** / **multi_link**                       | `entity`, `multi-entity`                           | Field type ids. UI: Link / Multiple links.                                                                                                                                                               |
| **datetime**                                    | timestamp, date_time                               | Field type id for a date with a time. UI: Date and time.                                                                                                                                                 |
| **People**                                      | Users (as the table / nav name)                    | The company table of people and API Users.                                                                                                                                                               |
| **Person**                                      | User, HumanUser                                    | One record in People. Table name: `Person`.                                                                                                                                                              |
| **API User**                                    | Integration, Script                                | A type of Person. Holds an API key and Permission roles. Managed on the same Permissions page as People.                                                                                                 |
| **API key**                                     | Script key                                         | The credential an API User uses.                                                                                                                                                                         |
| **person**                                      | user (as the field type)                           | A field that points at a Person.                                                                                                                                                                         |
| **Person detail**                               | User detail                                        | The detail page for a Person.                                                                                                                                                                            |
| **current_person**                              | current_user                                       | Token for the signed-in person.                                                                                                                                                                          |
| **Permission role**                             | permission set, role alone                         | The named bundle of access.                                                                                                                                                                              |
| **project permission** / **company permission** | project membership, company membership             | Access a person or API User holds.                                                                                                                                                                       |
| **Page**                                        | Saved Page                                         | A left-nav destination. Save is a verb.                                                                                                                                                                  |
| **view**                                        | page (for Table, Cards, Thumbnails, Kanban, Gantt) | How a page displays records.                                                                                                                                                                             |
| **Home > Notes**                                | Inbox as a destination                             | Notes addressed to you.                                                                                                                                                                                  |
| **My Pages**                                    | Personal folder                                    | The current person’s personal pages. One folder, locked second in the Company space after Home.                                                                                                          |
| **Recycle bin**                                 | Trash                                              | Left-nav destination for deleted records. Restore or empty. Always last in the Company space.                                                                                                            |
| **Archived**                                    | Archive                                            | Folder under Projects. Archive is a Context menu item on the Project table. Unarchive is a Context menu item on the project. Distinct from Delete.                                                       |
| **Team**                                        | Group                                              | Named group of People used as a note alias.                                                                                                                                                              |
| **Event**                                       | EventLogEntry (our word)                           | One row for something that happened.                                                                                                                                                                     |
| **who**                                         | actor                                              | Event field for the person who did it.                                                                                                                                                                   |
| **link** (Event) | `entity` (Link) | Event field for the record it happened to, in any table. Same name as Task `link`. |
| **Action**                                      | AMI (in our product)                               | What a developer puts into the Context menu. Adding an Action creates a Context menu item.                                                                                                               |
| **Login**                                       | Sign in                                            | Auth and Event wording, and UI copy.                                                                                                                                                                     |
| **Follow**                                      | subscribe                                          | Follow a record or a note thread.                                                                                                                                                                        |
| **Lock**                                        | user lock                                          | A person locking a record. Distinct from system lock.                                                                                                                                                    |
| **Company**                                     | —                                                  | The client.                                                                                                                                                                                              |
| **site**                                        | —                                                  | The app URL for that company.                                                                                                                                                                            |
| **Restore**                                     | revive, retire                                     | Bring a deleted record back from Recycle bin.                                                                                                                                                            |
| **Unarchive**                                   | Restore (for a project)                            | Bring an archived project back from Archived. Works on the project, not on its pages or records.                                                                                                         |
| **Delete**                                      | retire                                             | Send a record to Recycle bin.                                                                                                                                                                            |
| **Configure > Database**                        | Configure > Data                                   | Schema configuration tab.                                                                                                                                                                                |
| **name**                                        | `body` / `description` as the record name field    | The field that holds the record’s name is `name` (including Note and Event). Project code and Asset code stay as ordinary fields whose `api_name` is `code`. Both are user-created examples, not system. |
| **thumb**                                       | `image` as the Thumbnail field `api_name`          | The Shot Thumbnail field `api_name` is `thumb`. The label stays Thumbnail.                                                                                                                               |
| **Media**                                       | image, as a field type                             | Field type for images, system or custom. Type id `media`.                                                                                                                                                |
| **+ Create custom field**                       | + Custom field, Add field                          | The link or button that starts a new field. The button that finishes the form stays Create field.                                                                                                        |
| **api_name**                                    | field `code`, table `table_name`                   | Shared schema key on `TableDef` and `FieldDef`.                                                                                                                                                          |
| **ListValue.code** on records                   | storing the long name on records                   | Private short id for Status and List values (`ip`, `wtg`, …). UI shows names; API accepts long and short.                                                                                                |

### Tokens already named

| Token            | Meaning                                          |
| ---------------- | ------------------------------------------------ |
| `current_person` | The signed-in person                             |
| `current_shot`   | Example token in fundamentals                    |
| `assigned_to`    | Person field; often compared to `current_person` |
| `this_record`    | The record the query is standing on              |
| `today`          | Calendar today in filters and formatting         |

### Link and reverse names

- Forward link: snake_case, no `Id`.
- Reverse: `{table}_{field}_reverse`. Always in the API.
- Reverses of Project, Created by, and Updated by are read-only.

### Pipeline words

Stage, Department, Step, and Phase are ordinary fields a studio can create. Use those words only as use-case examples.

### Project-based tables

A table is project-based when it has the `project` field. The field is the rule. A `has_project` trait would duplicate that.

---

## 3. Casing map

| Kind of name                                    | Casing                             | Status  |
| ----------------------------------------------- | ---------------------------------- | ------- |
| Table `api_name`                                | PascalCase singular                | Decided |
| Field `api_name` / token / reverse / record key | `snake_case`                       | Decided |
| Status / List value `code`                      | Short internal id (`ip`, `wtg`, …) | Decided |
| TypeScript language identifiers                 | `camelCase`                        | Decided |
| UI label                                        | Human labels                       | In use  |
| REST path                                       | `/tables/shots`                    | Decided |
| CSS tokens                                      | `--sgp-*`                          | In use  |
| Permission matrix columns                       | Hidden, Read, Create, Edit, Delete | In use  |
| Status / List API values                        | Long name, also short name         | Decided |

---

## 4. Open decisions

None. N1–N25 are closed.

---

## 5. Glossary (short)

| Term                  | Meaning                                               |
| --------------------- | ----------------------------------------------------- |
| **Company**           | The client.                                           |
| **site**              | The app URL for that company.                         |
| **Project**           | A production (or a template project).                 |
| **API User**          | A Person of type API User.                            |
| **API key**           | Credential for an API User.                           |
| **Permission role**   | Named bundle of access.                               |
| **Page**              | Left-nav destination.                                 |
| **Wiki page**         | A saved page whose written content lives on the page. |
| **View**              | Table, Cards, Thumbnails, Kanban, or Gantt.           |
| **My Pages**          | The current person’s personal pages.                  |
| **Recycle bin**       | Where deleted records wait to be restored or emptied. |
| **Archived**          | Folder of archived projects.                          |
| **Team**              | Named group of People.                                |
| **Action**            | Developer-defined command in the Context menu.        |
| **Context menu item** | The item an Action creates.                           |
| **Event**             | Log row. Field `who` is the person who did it; `link` is the record it happened to.        |
| **Person lock**       | A person locked this record.                          |

---

## 6. Drift to clean up later

Older planning prose may still say “permission set”; the pick is **Permission role**, and the catalog table is `Permission`.

---

## 7. Decision log

| Date              | Decision                                                                                                                                                                                                                                                                                                                                                   | By    |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- |
| 2026-12-15        | Product word is **table**, not entity.                                                                                                                                                                                                                                                                                                                     | Nephi |
| (earlier, AGENTS) | People not Users; `person` not `user`; `current_person` not `current_user`; snake_case API names; link fields without an `Id` suffix.                                                                                                                                                                                                                      | Nephi |
| 2026-12-16        | N1–N4, N6–N7, N9, N11–N21, N24–N25 as recorded earlier today.                                                                                                                                                                                                                                                                                              | Nephi |
| 2026-12-16        | N5: API, schema, and record keys snake_case; TypeScript language identifiers camelCase.                                                                                                                                                                                                                                                                    | Nephi |
| 2026-12-16        | N8: Delete sends records to **Recycle bin** in the left nav. Users restore or empty it. **Archived** is a folder under Projects. Archive is a Context menu item on the Project table. Unarchive is a Context menu item on the project.                                                                                                                     | Nephi |
| 2026-12-16        | N10: **API key** is the credential. **API User** is a type of Person with Permission roles, managed on the Permissions page.                                                                                                                                                                                                                               | Nephi |
| 2026-12-16        | N14: project-based is the `project` field, not a `has_project` trait.                                                                                                                                                                                                                                                                                      | Nephi |
| 2026-12-16        | N20: UI copy harmonizes to **Login**.                                                                                                                                                                                                                                                                                                                      | Nephi |
| 2026-12-16        | N22: say **Page**. Save is a verb.                                                                                                                                                                                                                                                                                                                         | Nephi |
| 2026-12-16        | N23: public API accepts long name and short name. Internal id stays private.                                                                                                                                                                                                                                                                               | Nephi |
| 2026-12-17        | Status and List fields store the private short `ListValue.code` on records (for example `ip`). UI shows names; API accepts long and short and maps to that code. `ListValue.code` is not renamed to `api_name`.                                                                                                                                            | Nephi |
| 2026-12-16        | Company left nav: Home is locked first, My Pages is locked second and is the only My Pages folder, Recycle bin is locked last. Folder name is **Archived**. Unarchive is a Context menu item on the project.                                                                                                                                               | Nephi |
| 2026-12-16        | Field types are `link` / `multi_link`. Archived projects leave the Projects page.                                                                                                                                                                                                                                                                          | Nephi |
| 2026-12-20        | An archived project stays on Company > Admin > Projects. It still leaves the live Projects list and appears in Archived.                                                                                                                                                                                                                                   | Nephi |
| 2026-12-17        | Catalog table `Permission` (label Permissions). One record is a Permission role. Issue name field is `name`. Event field is `record`. `started_from` stores a Template or Project id.                                                                                                                                                                      | Nephi |
| 2026-12-17        | `TableDef.api_name` and `FieldDef.api_name` are the only catalog keys for table and field API names (values: PascalCase table, snake_case field). Note and Event name fields are `name`. Mock record keys snake_cased (`is_template`, `member_ids`, `read_by`, …). `StatusChange.by` (not `byId`). `ListValue.code` unchanged for status/list short codes. | Nephi |
| 2026-12-21        | Event `When` is a date and time. Field type id is `datetime`; UI label is Date and time.                                                                                                                                                                                                                                                                   | Nephi |
| 2026-12-23        | A **Wiki page** is a saved page whose written content lives on the page.                                                                                                                                                                                                                                                                                   | Nephi |
| 2026-12-24        | Shot Thumbnail field `api_name` is `thumb`. The label stays Thumbnail. Retire `image` as that field's `api_name`.                                                                                                                                                                                                                                          | Nephi |
| 2026-12-25        | A connection table belongs to one Multiple links field and is named from Table.field plus Connection: `Shot.assets` makes `ShotAssetsConnection`, `Shot.assets_2` makes `ShotAssets2Connection`. The label is that same name. This replaces `ShotAssetConnection`, which was named from the two tables. | Nephi |
| 2026-12-25        | The image field type is **Media**. `thumb` is reserved for the system Media field that Thumbnail view requires; a custom field that would take it gets `thumb2`, `thumb3`, and so on. The label that starts a new field is **+ Create custom field**.                                                                                                      | Nephi |
| 2026-12-26        | Connection tables are one per linked table, named `[Owner table][Linked table]Connection_[field api_name]`: `ShotAssetConnection_assets`, `ShotEnvironmentConnection_assets`. The label is that same name. This replaces `ShotAssetsConnection` (one table per field). | Nephi |
| 2026-12-26        | Nobody, including Admins, can create or delete a connection table record directly. Linking a pair creates its record; unlinking sends it to Recycle bin. Custom fields on it stay editable by permission. | Nephi |
| 2026-12-26        | Required is greyed out on every connection table field. Linking a pair creates its record right away, with new custom fields empty, so nobody is asked for a value. Uniqueness stays available. | Nephi |
| 2026-12-26        | A lock applies everywhere. A locked record cannot be edited, linked, unlinked, or deleted from any page until it is unlocked, and other records cannot link to it or unlink from it. | Nephi |
| 2026-12-26        | Every detail-page tab is made by a person (first in a template), never automatically. A tab lists what its query in Configure > Database says. Deleting a tab, page, or folder never deletes records. | Nephi |
| 2026-12-26        | Menu wording: **Create new tab**, **Create new page**, **Create new folder**, **Move to**, **Delete tab** / **Delete page** / **Delete folder**. Folders can hold folders. System pages and folders cannot be deleted. | Nephi |
| 2026-12-29        | Event field `record` (text) becomes **Link** (`link`), a read-only system link to a record in any table. A detail page's Events tab starts with "Link is This Shot" (This Asset, and so on), and a person's with "Who is This Person". This replaces the 2026-12-17 name `record` and the "This Shot and the records on its tabs" value. | Nephi |
| 2026-12-30        | Query (API) shows a query that can be sent as it is: real record IDs, no ids of ours for groups. A link that can point at several tables takes `{ table, id }`. `is_type` ("is a record in") matches any record in one table. `this_record` stays in saved queries only. See api_plan.md §10.4. | Nephi |
| 2026-12-30        | Page search looks at the record name and the fields shown in the table, and finds the same records in every view. It skips dates, including calculated ones. Filters and page search are never saved with the page. | Nephi (dates skipped 2026-12-31) |
| 2026-12-31        | A filter with no value yet is ignored by the page and left out of Query (API). | An unfinished filter used to send an empty value and match nothing |
| 2026-12-31        | A list belongs to its table: how many records use a value, and which ones move when it is removed, covers every project, not only the page. Unique values are checked against every record in their scope (project or table), whatever a search or filter hides. | The page's own records were counted, so other projects could keep a removed value |
| 2026-12-31        | A page or tab query does not save as it changes. Changes wait for Update query, which lights up once every filter is finished; Cancel goes back to the saved query. The rest of Configure > Database saves at once. | Nephi asked for it: a half-made query should not change the page |
| 2026-12-31        | Before saving, the app warns about a query that can't match anything or is likely to be slow. It asks; it never blocks. What counts as slow is a proposal: three links in one filter, two links that each lead to many records, or a table of 100,000 records (always Events) with no project, person, or record filter. | Nephi asked for the warnings; the limits need real numbers from a real database |
| 2026-12-31        | After Yes to the slow warning, the app asks "Index this query?", only when an index would fix everything that makes the query slow. It is not offered for "is not", "contains", calculated fields, or fields with few values (Status, List, Checkbox), or twice for the same fields. | Nephi asked for it; what counts as "would help" is a proposal |
| 2026-12-31        | A filter on a link, a person, an ID, or a record name picks records as bricks, ten at a time, like a link cell. Links from other tables (a Shot's Tasks) are in the filter menu. "contains" finds part of a text value and ignores capitals. | Nephi |
| 2026-12-31        | A person field shows the full name and its own label everywhere, and edits like a link: a brick to remove or replace. Fields that say who did something (Created by, Updated by, Who, Author, Reviewed by) are never edited by hand. | Nephi asked for editing; the never-edited list is a proposal |
| 2026-12-31        | A field someone's permission lets them only read cannot be edited in a cell. A link shown from the other side, such as a person's Tasks, follows the permission of the field it writes. | Otherwise an Artist could assign a task to themselves to unlock its Status |
| 2026-12-31        | A filter offers only what can give an answer: operators follow the kind of value, a calculated or query field follows its result, and "This Shot" is offered only where the field can hold a Shot. Left out of the menu: API keys, fields the viewer's permission hides, an ID under a link (the link says the same), Project under a link on a project page, and a link that only leads back to the same record. | Nephi asked for meaningful options only; the list is a proposal |
| 2026-12-31        | A query field with a result for each value is filtered by one value: Asset status > Approved, saved as `asset_status~apr`, the same code as a split column. A query field's own filters can't use query fields, so two can never wait for each other. | A breakdown has no single value to compare |
| 2026-12-31        | A filter compares what people see: percentages and formatted numbers as shown (67% finds two of three), dates by day. A percentage is sent to the API as a share, so 100% is 1. | Nephi's example, "asset_status is 100%", matched nothing |
| 2026-12-31        | Only the project a page is saved in is always required. A project filter someone adds to an "any" group is one of the choices, and does not move the page into that project. | It was silently required, so "any" did not mean any |
| 2026-12-31        | A task has one person in `assigned_to`, never several. | Nephi |
| 2026-12-31        | Project and Company permissions never compete. A record with a project follows that project's permission everywhere, including Company pages. A record with no project follows the Company permission. This holds for Company admins too: with no permission on a project, they see none of its records until they are added to it. | Nephi |
| 2026-12-31        | Creating, pasting, and deleting records follow Create and Delete on the record's own permission, and are greyed out with the reason. Restoring from Recycle bin needs Delete. | Nephi |
| 2026-12-31        | Anyone whose permission lets them configure shared pages may request an index there. It follows the permission, not the Admin name. | Nephi |
| 2026-12-31        | Date filters read "is before" and "is after". | Nephi |
| 2027-01-01        | On a page that mixes projects, a field the viewer's permission hides reads "restricted", like a link they cannot read. A field that is hidden on every record of a page is left out of the page instead. Totals, filters, search, sorting, grouping, copies, and CSV files never use or show a restricted value. Calculated fields and query filters still do, because each has its own permission. | Nephi asked for "restricted"; leaving a field out where it is always hidden is a proposal |
| 2027-01-01        | "Lock and unlock records" is its own line in a project permission. Only the starter Admin has it. Records with no project are locked by people whose Company permission manages the schema. | Nephi |
| 2027-01-01        | Projects are Company records. A Company permission that can delete Projects can delete one the person has no permission on, with all its records. | Nephi |
| 2027-01-01        | Query fields, tabs, widgets, and the query result line say what they leave out, in the words of page headers: "Excludes 15 restricted Shots." Where the record can be read but a field can't: "Excludes 3 tasks where Status is restricted." | Nephi asked for the page header wording; the second sentence is a proposal |
| 2027-01-01        | An event can be read only by someone who can read the record it is about and the field that changed. | Proposal: an event spells out the value, such as "set 020_0010 to In Animation" |
| 2027-01-01        | Configure is its own button with a gear, left of Page (or Tab). Database changes save at once. Display changes only make the page or tab unsaved, and wait for Page > Save. So do a page's own conditional formatting rules; project-wide rules save at once, because they belong to no single page. | Nephi; conditional formatting is a proposal |
| 2027-01-01        | The green flash means saved, so Display controls no longer flash. Configure says "Unsaved changes" beside its tabs instead. | Follows from the rule above |
| 2027-01-01        | Every link to a person has Person display options in each view: initials, full name, first name with last initial, avatar. Full name is the default and at least one stays on. Full name and the short name replace each other. Hovering always shows the full name. | Nephi |
| 2027-01-01        | `Person.avatar` is a system field of type `media`. It is not the record's thumbnail. Every avatar is kept in two sizes, 40 and 192 pixels square. An uploaded picture is cut to those sizes and the original is not kept. Someone with no avatar shows initials. | Nephi |
| 2027-01-01        | Changing your own avatar is a setting in the Company permission, not built in: Executive, Accounting, and Default can read every avatar, and Edit it only when this person is the current person. Company admin can edit everyone's. Edit covers choosing, replacing, and removing. | Nephi |
| 2027-01-01        | A custom field obeys its permissions from the moment it is created. They are part of its configuration, in the third pane of Configure > Database. A field that a permission does not list is hidden for it. | Nephi |
| 2027-01-01        | The third pane sets a field's access for project permissions and for Company permissions, because records with no project follow the Company one. Tables whose records have no project, such as People, list Company permissions only. The Permissions page lists custom fields too. | Follows from the rule above and the project link rule |
| 2027-01-01        | Every Status and List field has its own display setting in each view: long name, short name, or icon only. Changing one field never changes another. The gantt's task columns keep their own, apart from the table's. A query field does not follow the page's Status field. | Nephi; the gantt and query parts follow from the rule |
| 2027-01-01        | The gantt's Task columns have the same display options as the other views, kept apart from them, in `viewDisplay.gantt`. They do not wrap or summarize, because gantt rows are one line tall and there is no Total row. | Nephi; the two exceptions are a proposal |
| 2027-01-01        | Making a conditional formatting rule project-wide asks first, because it changes pages other people use. | Nephi |
| 2027-01-02        | Permission conditions store and test a field's API name, never its label. Renaming the field changes nothing. If the field is missing, the condition is never met, so access stays closed. Deleting a field that a condition tests asks first. | Nephi |
| 2027-01-02        | Company permissions have switches: Configure Company pages, Manage shared pages, Manage permissions, Manage fields and settings, Lock and unlock records, Share by link. They replace the old flags on the Permission table. Managing fields is not a project switch. | Permissions plan; the list is a proposal |
| 2027-01-02        | Someone must always be able to manage permissions. A change that would leave nobody is refused, with the reason. API users do not count. | Proposal: there would be no way back in |
| 2027-01-02        | `Person.company_permission` is edited in its cell, like any link, by someone with Manage permissions. It always holds exactly one Company permission. A new person starts with Default. | Nephi asked for the cell edit; the rest is a proposal |
| 2027-01-02        | Anyone on a project can save a shared page into it. The page's owner can change, move, or delete it. Everyone else needs Configure pages to change it and Manage shared pages to move or delete it. | Permissions plan |
| 2027-01-02        | Sharing a page with people puts it in their My Pages, under Shared with Me. It never gives access to records. Only the owner shares a personal page. | Permissions plan |
| 2027-01-02        | A view-only link shows a page's rows and columns as its creator sees them. It opens no records, and never shows records from a project where the creator may not share by link. A Dynamic page link stops when its creator may no longer share by link there, or the page is deleted. A revoked link never works again. | Permissions plan; the stopping rules are a proposal |
| 2027-01-02        | Every change to who holds a permission, and every link created or revoked, is written to Events. An undo writes its own event. | Permissions plan |

When a new naming decision is made, add it here.
