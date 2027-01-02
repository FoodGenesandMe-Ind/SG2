# SGPipeline architecture (brainstorm)

Status: preliminary. This is a working document for brainstorming with agents and people. Every recommendation here is a starting position, not a decision. Decisions get recorded in the Decision log at the bottom.

Companions: [product_master_plan.md](product_master_plan.md) (vision), [Expectations_Fundamentals.md](Expectations_Fundamentals.md), [Business_model.md](Business_model.md), root [Product_roadmap.md](../Product_roadmap.md) (software build order), and [Business_roadmap.md](../Business_roadmap.md) (company / GTM).

## 1. Constraints that drive the architecture

Any technology choice has to satisfy all of these.

From the master plan:

1. **Cloud and on-prem from one codebase.** The hosted product and a licensed install behind a studio firewall (including air-gapped "secret project" installs) run the same software. No cloud-only managed service can sit in the critical path unless it has a self-hosted equivalent, or does without (e.g. agents from Anthropic, OpenAI, etc.)
2. **Cheap to run, free to start.** Pricing is usage-based with a thin markup, so infrastructure cost per user must be low and measurable. Every billable thing (storage, AI, compute, admin seats) must be metered from day one.
3. **Platform over hard-coded logic.** Users define their own tables, fields, pipeline types, and statuses. The starter templates are built with the same tools users have, not special code.
4. **Normalized data.** Even complex pipelines should read as a clean relational model.
5. **Huge files, latest-file truth.** Multi-gigabyte publishes, image sequences, caches. Fast "load the latest approved inputs for this shot."  File tracking/management: We need to gracefully help users manage / track their local files while using a hosted product.
6. **Frame-accurate review.** Stop on a frame, draw, note, compare versions.  Support Open RV and simple html5 (or better) browser playback tools.
7. **DCC integration.** Blender first, then Maya, Houdini, and others. Pipeline TDs write Python.
8. **Permissions with hard rules.** Customizable Permission roles, project membership, field-level visibility, sandbox privacy, and rules like "no self-approval" that the AI cannot get around either.
9. **AI everywhere, but optional and swappable.** Hosted models in the cloud, local models on-prem, and a company-level switch for "no data leaves the building."
10. **Payments.** Work-for-hire payouts through the app with a small processing fee.
11. **Design-driven.** UI comes from an approved component library (see section 11).

From the fundamentals:

12. **A fixed hierarchy with flexible contents.** Company > Projects is fixed. System tables and client-created custom tables live at either level (section 4.1).
13. **Layered configuration.** Every table is Company-owned. A project decides how its records are displayed: pages, views, columns, grouping, and sort. Field configuration, including labels, values, and new fields, is a Company permission (section 4.4). Visibility still resolves through the template, the project, and permissions. Templates work like git: every project is a branch that evolves freely, accepts template changes only one at a time when it wants them, and can contribute its changes back (section 4.9).
14. **Pages are data.** Navigation is a tree of client-created Saved Pages and folders whose placement follows each page's query (section 5).
15. **Calculated fields and conditional formatting** are part of the platform, not plug-ins (section 4.6).
16. **The Event table records everything** and is a public integration surface that clients build business processes on (section 4.8).
17. **Production management is first-class.** Bids, budgets, schedules, and reports for producers, accountants, executives, and funders, alongside artist-centric pipelines (section 6).

## 2. System overview

```mermaid
flowchart LR
  subgraph clients [Clients]
    WebApp["Web app (React)"]
    Mobile["Companion mobile app"]
    Desktop["Desktop agent (Tauri)"]
    DCC["DCC add-ons: Blender, Maya, Houdini"]
    Scripts["Client scripts and integrations (Python SDK, REST)"]
    ExtAgents["External agents via MCP"]
  end

  subgraph core [Core services]
    API["Core API: schema engine, layered config, queries, formulas, permissions"]
    Realtime["Realtime gateway (WebSocket)"]
    Collab["Collab service (CRDT docs)"]
    AIGateway["AI gateway and assistant"]
    Jobs["Job workers: media, AI, render dispatch, reports"]
    Webhooks["Event delivery: webhooks and event cursor API"]
    Metering["Metering and billing"]
  end

  subgraph data [Data]
    PG[("PostgreSQL + pgvector")]
    Obj[("Object storage, S3 API")]
    Events[("Event table")]
  end

  subgraph external [External or self-hosted]
    IdP["Identity: Keycloak, OIDC / SAML"]
    Models["Models: hosted or local"]
    Farm["Render farm: Flamenco / OpenCue / cloud"]
    Pay["Stripe Connect"]
  end

  WebApp --> API
  WebApp --> Realtime
  WebApp --> Collab
  Mobile --> API
  Mobile --> Realtime
  Desktop --> API
  Desktop --> Obj
  DCC --> Desktop
  Scripts --> API
  ExtAgents --> API
  API --> PG
  API --> Obj
  API --> Events
  Events --> Realtime
  Events --> Jobs
  Events --> Webhooks
  Jobs --> Obj
  Jobs --> Farm
  AIGateway --> Models
  AIGateway --> API
  API --> IdP
  Metering --> Pay
  Jobs --> Metering
  AIGateway --> Metering
```

Guiding idea: a small number of boring, self-hostable building blocks (Postgres, S3-compatible storage, containers, OIDC). Everything clever lives in our code, where it can run in both deployment modes.

**One API for everyone.** The web app, companion mobile app, desktop agent, DCC add-ons, AI assistant, and client scripts all use the same public API. There are no private endpoints for our own UI, so anything the UI can do, a client integration can do too, under the same permissions. Mobile detail: [mobile_plan.md](mobile_plan.md).

## 3. Preliminary tech stack

| Layer                               | Preliminary pick                                                                                                                                                                                                        | Main alternative                                                              |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Web frontend                        | React + TypeScript, Vite single-page app                                                                                                                                                                                | Next.js                                                                       |
| Companion mobile                    | Recommendation only (pending spike): Expo / React Native primary, Flutter secondary. See [mobile_plan.md](mobile_plan.md). Not a locked decision. Stack stays provisional while the product is still Storybook.          | Flutter                                                                       |
| UI primitives                       | Radix primitives, Tailwind, design tokens as CSS variables (shadcn/ui as owned starting code)                                                                                                                           | Mantine, MUI                                                                  |
| Component library                   | Storybook as the approved design library                                                                                                                                                                                | decided                                                                       |
| Data grid (table pages)             | AG Grid or TanStack Table + TanStack Virtual (prototype both, then decide)                                                                                                                                              | Glide Data Grid                                                               |
| Charts (dashboard widgets)          | Apache ECharts to start, themed from our tokens and wrapped behind our own widget components so it can be replaced                                                                                                      | Our own chart components, if ECharts can't be made to match the design system |
| Dashboard layout                    | CSS grid driven by the page's row/column configuration                                                                                                                                                                  | react-grid-layout                                                             |
| Core API                            | Python, FastAPI, SQLAlchemy Core, Pydantic                                                                                                                                                                              | decided                                                                       |
| Formulas and conditional formatting | Visual builders in the UI (no syntax to type); stored as structured expression trees (JSON) and compiled to SQL in Python                                                                                               | decided                                                                       |
| Database                            | PostgreSQL (with pgvector, full-text search, table partitioning for events)                                                                                                                                             | none seriously considered                                                     |
| Object storage                      | S3 API: AWS S3 / Cloudflare R2 in cloud; Ceph RGW, SeaweedFS, or MinIO on-prem. Cheaper cold tiers for archived projects and event exports                                                                              | Studio NAS via storage roots                                                  |
| Jobs / queue                        | Postgres-backed queue to start                                                                                                                                                                                          | Temporal, NATS JetStream                                                      |
| Realtime                            | WebSockets fed by the Event table (Postgres LISTEN/NOTIFY first)                                                                                                                                                        | NATS                                                                          |
| Event delivery                      | Event cursor API plus signed webhooks with retries                                                                                                                                                                      | Kafka-compatible stream for large studios                                     |
| Reports and exports                 | CSV and XLSX exports; PDF reports rendered from HTML (for example WeasyPrint)                                                                                                                                           | Headless browser rendering                                                    |
| Collaborative docs                  | Yjs (CRDT) for script and world bible                                                                                                                                                                                   | Automerge                                                                     |
| Identity                            | Keycloak everywhere (self-hostable, OIDC/SAML, LDAP/AD federation)                                                                                                                                                      | decided                                                                       |
| Desktop agent                       | Tauri (Rust core, web UI)                                                                                                                                                                                               | Electron                                                                      |
| DCC integrations                    | Python packages per DCC on a shared pipeline-core library                                                                                                                                                               | none                                                                          |
| Media processing                    | FFmpeg workers, OpenColorIO, OpenImageIO                                                                                                                                                                                | none                                                                          |
| Review playback (web)               | WebCodecs on frame-indexed proxies, canvas overlay for markup                                                                                                                                                           | Image-sequence playback                                                       |
| Review playback (desktop)           | Open RV integration for high-end review                                                                                                                                                                                 | none                                                                          |
| Editorial interchange               | OpenTimelineIO                                                                                                                                                                                                          | none                                                                          |
| Scene / asset interchange           | OpenUSD; OpenAssetIO for asset resolution in DCCs (shot assembly approach deferred: see Open questions)                                                                                                                 | Native .blend linking                                                         |
| Render dispatch                     | Flamenco as the default, ready-made integration; any other farm via a published render-job format and adapter API ("bring your own"); a growing library of ready-to-go adapters (OpenCue, Deadline, cloud GPU services) | decided                                                                       |
| AI gateway                          | Provider-agnostic gateway (LiteLLM or our own thin layer) with per-company provider switches and an "Auto" router                                                                                                       | Direct provider SDKs                                                          |
| Image / visual generation           | Hosted image models plus ComfyUI workflows for local or on-prem                                                                                                                                                         | Provider-only                                                                 |
| Agent tool access                   | MCP server over the Core API                                                                                                                                                                                            | Custom tool protocol                                                          |
| Metering / billing                  | Usage events in Postgres, billed through Stripe; Lago or OpenMeter if needed                                                                                                                                            | Stripe-only                                                                   |
| Payouts                             | Stripe Connect                                                                                                                                                                                                          | Adyen for Platforms                                                           |
| Deployment                          | Containers; Helm chart for Kubernetes; Docker Compose for small installs                                                                                                                                                | Nomad                                                                         |
| Cloud provider                      | AWS to start, kept portable through S3/Postgres/OIDC                                                                                                                                                                    | GCP                                                                           |

### Why these picks

**Python for the Core API.** Pipeline TDs, DCC scripting, and most AI tooling are Python. One language for the server, the public SDK, and the DCC add-ons means shared models, shared validation, and one hiring profile. That also matches how the Shotgun-era community already works. The TypeScript client for the web app is generated from the OpenAPI spec, so the frontend stays type-safe.

**Every input is validated twice.** As each input is built, the client checks it and shows the reason when the value cannot be kept. The server checks the same rule again and refuses the write. A client check never stands in for the server check. The UI, the public API, desktop, DCC tools, and agents share that rule.

**Postgres for everything it can do.** Relational data, custom schemas, formulas compiled to SQL, full-text search, vector search for AI retrieval, the Event table, and the job queue at the start. Fewer moving parts means cheaper hosting and easier on-prem installs. Add specialized systems only when measurements say so.

**SPA instead of Next.js.** The product is an application, not a content site. A static SPA served by the API is trivial to ship inside an on-prem install. The marketing site can be separate.

**ECharts to start, our own charts if needed.** ECharts covers every chart type in the fundamentals (pie, heat map, histogram, bar), handles large data sets, is Apache-licensed, and is configured from plain data, which matters because a dashboard widget is a stored record. Every UI element must look harmonized, so ECharts is themed from our design tokens and hidden behind our own widget components. If it can't be made to match, we replace the renderer without touching stored widgets or pages.

**Formulas without syntax.** Users build calculated fields and conditional formatting with visual tools: pick fields, operations, functions, and linked tables. Nobody types a formula. Behind the UI, each formula is stored as a structured expression tree (JSON), which the server type-checks and compiles to SQL, so sorting, filtering, grouping, and dashboards work on calculated values exactly as on stored ones. The browser never re-implements the logic.

**Tauri desktop agent.** It does what Shotgun Desktop / Toolkit did: sign in once, sync and cache files, map storage paths per OS, launch DCCs with the right context, and resolve "latest approved" for a shot. Tauri is far lighter than Electron, which matters for artists running heavy DCCs.

**Open standards in the asset layer.** OpenUSD, OpenTimelineIO, OpenColorIO, OpenAssetIO, Open RV, and OpenCue are Academy Software Foundation or industry standards. Adopting them makes studios trust the platform and keeps the indie path tool-agnostic.

**License checks before committing.** MinIO's community edition has changed terms, tldraw needs a commercial license for production, and AG Grid's best features are in its paid Enterprise edition. Check each before relying on it.

## 4. The platform core

This is the heart of SGPipeline and the part most worth getting right early.

### 4.1 Hierarchy and scope

```mermaid
flowchart TD
  Company["Company (one per URL, not customizable)"]
  Company --> Events["Events (system)"]
  Company --> People["People (system)"]
  Company --> Permissions["Permissions (system)"]
  Company --> Templates["Templates (system)"]
  Company --> Teams["Teams (system)"]
  Company --> CompanyCustom["Custom tables, e.g. Issues, Documentation"]
  Company --> Projects["Projects (system)"]
  Projects --> Shots["Shots (system)"]
  Projects --> ProjectAssets["Assets (system)"]
  Projects --> Versions["Versions (system)"]
  Projects --> ProjectCustom["Custom tables, e.g. Reels, Marketing Campaign"]
```

- **Company** is the tenant. One company per URL, and the only table clients cannot customize. In architecture terms, a company is a site: its own Postgres schema (or its own database for larger customers).
- **Every table is Company-owned** (Position 7, decided 2026-12-15; see [project_based_only_or_allow_multi.md](project_based_only_or_allow_multi.md)). Company is not a project. A table is project-based when it has the system `project` field: each record belongs to one project, and that project's permissions govern the record. A table with no `project` field keeps its records under Company permissions. Records whose `project` is empty also stay under Company permissions.
- **System tables** (Projects, People, Permissions, Templates, Events, Shots, Assets, Versions, and supporting tables such as Sequences, Tasks, Notes) ship with the product because built-in features depend on them. The review player depends on Versions, for example. Clients can relabel them and add fields to them with Company permission, and cannot delete them.
- **Custom tables** are created with Company permission and behave exactly like system tables in pages, permissions, formulas, events, and the API. A project uses any Company table with no enable step. People in the project see the table and its records through configured views.
- **Assets at both levels.** The 2026-10-31 library decision is superseded. Storybook assets belong to a project. A company library is something a studio can build with the usual tables and links.

### 4.2 Schema as data

A metadata catalog describes each company's world:

- **Table** — table name, display name, whether it has the system `project` field, system or custom, icon.
- **Field** — typed: text, number, currency, percent, date, duration, checkbox, list (dropdown), status, link, multi_link, person, media, file/publish, URL, color, calculated, and summary (roll-up across linked records).
- **Link** — relationships between tables, including many-to-many, with the reverse side visible from both tables.
- **Status values, list values, templates, template versions, pages, folders, Permission roles** — also rows in the catalog, not code.
- **Pipeline organization:** a pipeline is a series of tasks organized however the studio likes, built from fields rather than built-in tables. Steps and departments are not tables: a List field on Tasks (Stage, with Company values) groups and splits tasks, and query fields split by it report progress per stage. A second layer (department over stage) is a second List field, grouped two levels deep. A task's Link is a one-of link: it holds one record, from any of the tables it allows (Shots, Assets, or Sequences). Any custom Link or Multiple links field can allow several tables the same way (`linkTo`), except tables the platform keeps for itself (`linkable: false`: Permissions, Events, Tables). Company field configuration can turn some of those tables off; the field keeps the full list in `linkToAll`. Links already made to a table that is turned off stay. Tasks can have sub-tasks, each assignable to its own person; both can carry a freeform to-do checklist, summarized on the task as open items.
- **Task dependencies** are records of their own: predecessor, successor, and type. FS (finish-to-start), SS (start-to-start), FF (finish-to-finish), and SF (start-to-finish), drawn as labeled arrows in the gantt and listed in a "Depends on" column. Scheduling can later use them to warn about, or ripple, date changes.

### 4.2.1 Table types

Every table has a type, set by Company table configuration (see [Expectations_Fundamentals.md](Expectations_Fundamentals.md), item 15). The type decides which designs, views, and groupings apply.

| Type                              | Traits                                            | Examples                                 | What it unlocks                                                         |
| --------------------------------- | ------------------------------------------------- | ---------------------------------------- | ----------------------------------------------------------------------- |
| Tasks                             | built in (sub-tasks are tasks with a Parent task) | Tasks                                    | Gantt, dependencies, to-do lists                                        |
| Has tasks                         | `has_tasks`                                       | Shots, Assets                            | Gantt of the records' tasks; Tasks tab on detail pages                  |
| Threaded                          | `displayClass: threaded`                          | Notes, Issues                            | Email-style thread with side pane instead of the record detail standard |
| Standard                          | none                                              | People, Reels                            | Table, Cards, Thumbnails, record detail page                            |

Traits live on the Company table definition. Shots and Assets have `has_tasks`. A project that tracks status only still uses those tables; it chooses which pages and views to show.

**Every table has system fields**, maintained by the platform: ID, Date created, Created by, Date updated, Updated by. A record's info tab shows all fields, including system fields and, on request, hidden fields.

**Public ids (line in the sand, open for debate).** Public record ids are UUIDs, stored as Postgres `uuid`, preferably UUIDv7. The event cursor id is an integer, so a consumer can resume. Event `uuid`, session, correlation, and webhook delivery ids are UUIDs. `api_name` and `ListValue.code` stay readable names. Flow integer ids stay in a migration map only. A UUID is not a permission. The other coherent alternative is Flow-style integer public ids. This is not a settled decision.

Date created (`created_at`) and Date updated (`updated_at`) are `TIMESTAMPTZ`. When Postgres is used, each of those columns defaults to `DEFAULT now()`. The prototype field type for both is Date and time (`datetime`).

### 4.3 Real tables, not a key-value blob

Decided: when a client adds a table or field, the platform generates real Postgres tables and columns (with foreign keys and join tables for many-to-many links) through controlled, transactional DDL. One JSONB column per table holds integration metadata. Clients get normalized data, real indexes, and fast queries.

Physical columns are company-wide. A field exists once on the Shots table, whether or not a given project shows it. Per-project differences are configuration (section 4.4), never separate columns or tables.

### 4.3.1 Self-indexing and self-metering

The application watches its own queries and page loads. A filter that is used often, such as Events by actor for a person's Activity tab, or records by `created_by` or `updated_by`, gets an index without an admin asking for one. The platform records how long each query and page load takes. When a query or page load is slower than the acceptable threshold, it acts: add or rebuild the index, narrow the query, page the result, or materialize a costly derived list. If the load stays unacceptable after that, it files an issue with HQ, with the query shape, the table, the duration, and the company, so the platform team can fix the cause.

A person can also ask for an index. When someone saves a page or tab query that is expected to be slow, and an index would help, the app offers one. This is a head start, not a requirement: the platform still indexes what is used often, and drops a requested index that goes unused, because every index makes saving records a little slower. Anyone whose permission lets them configure shared pages there may ask (decided 2026-12-31).

Person Activity is the same kind of cost as a Created or Updated reverse list: both filter a large set by a person. An index on the Event actor, and on `created_by` and `updated_by`, turns that scan into a lookup. The reverse lists stay hidden by default because they are rarely needed, not because an indexed lookup would be too expensive to offer.

### 4.4 Layered configuration

Position 7 splits what a project may change. Field configuration — the field itself, its label, its values, a new custom field, a query field — is a Company permission. A project configures display: folders and pages in the left nav, views, columns, grouping, and sort. The same field can still look different on a project's pages, because the view chooses what to show. Configuration resolves in layers:

```mermaid
flowchart TD
  FieldDef["Field definition (company): type, default label, all possible values"]
  TemplateLayer["Template display: pages, views, columns"]
  ProjectLayer["Project display: pages, views, columns, grouping, sort"]
  PermissionLayer["Permission layer: what this user may see and edit"]
  Effective["Effective display and permissions for this user, project, and page"]
  FieldDef --> TemplateLayer --> ProjectLayer --> PermissionLayer --> Effective
```

The Company field definition sets type, label, values, default, and required. A project layer sets display: which fields a view shows, column order, grouping, and sort. The permission layer sets what this person may see and edit.

Rules:

- The permission layer can only restrict, never widen, what the field and the view allow.
- A project that wants a new field, or any other field change, goes through a Company Admin, or through someone on the project who also holds Company admin permission.
- Hidden fields keep their data. Hiding a field never deletes values.
- The API returns the effective configuration alongside data, so every client (web, desktop, scripts, AI) renders the same thing.
- The schema API returns the Company field and table configuration, so admin tools and integrations can inspect why a field is hidden.

### 4.5 Status values, colors, and icons

- **Status values are rows** in a company-level table: code, display name, short name, color, icon. Changing them is field configuration, and a Company permission.
- **Status values are field configuration,** so adding or changing them is a Company permission. A project view may show the values it needs. "Nemo" and "Pirates" both use the same Status field on the Shots table.
- **Colors and icons are client data,** not design tokens. The design system supplies a default palette and guarantees that any client-chosen color stays legible (automatic text contrast on colored backgrounds).
- **Order is the only meaning (decided 2026-11-30).** Status and List values carry no platform meaning tags. Their order is the order of work. Anything that needs to know more says so in configuration: a summary picks the exact value it counts (for example % Approved), and a conditional field permission says who may change it (for example Artist: Edit Task Status only when 'Assigned to' is the current person).
- **List fields** work like Status: each option has a name and an optional short name, icon, and color. Each List field has its own display setting per view, with the same choices as Status: long name, short name, or icon only. Display with icon turns its icons off beside a name. Changing those options is field configuration, and a Company permission. Status itself is system-only; clients change its values, not the field.

### 4.6 Calculated fields, summaries, and conditional formatting

Decided: no formula syntax for users. All three are built with visual tools in the UI: choose fields (including fields on linked records), operations, functions, and conditions from menus, with a live preview against real records. Under the hood they share one structured expression format that is safe to evaluate on the server.

Examples, described the way the builder would show them:

- **Calculated fields** reference fields on the same record and on linked records:
  - Animation due = Shot due date minus 4 weeks
  - Total budget = Labor plus Equipment plus Contingency
  - Total Frames = (Cut out minus Cut in) plus 1, because both end frames count
- **Required capability (decided):** the builder must support constants and nested arithmetic, not just field-to-field operations. The Total Frames "+1" is the canonical example: production math constantly needs inclusive ranges, offsets, handles (for example "plus 8 frames of handles on each end"), and fixed multipliers.
- **Summary fields** aggregate across linked records:
  - Total bid = (sum of Sub-bid amounts) times Markup
  - Percent complete = (count of Tasks whose status means "complete") divided by (count of Tasks)
- **Conditional formatting** is a list of rules on a page or field: a condition and a style (row or cell background, text color, icon, bold). For example: if Due date is before today and Status does not mean complete, the row background is red.
  - **Rules are ordered (decided).** When rules overlap, the first matching rule in the list sets the format of a row, and separately of each cell. Users reorder rules to decide.
  - **The form narrows choices to the field.** Pick a field, then an operator and a value that fit its type: dates (including calculated dates) compare with Today plus or minus days, a date, or another date field; numbers with a number or another number field; statuses and lists offer only that field's values; text offers contains, starts with, and so on. Several conditions combine with all or any.
  - **Formats:** text color, background, and border (from the default data palette or a custom color) plus bold, applied to the whole row or one cell. Backgrounds render as tints so text stays legible in every theme. Opened from a column header's right-click menu; a live preview counts matching records and shows which ones a higher rule already formats.
  - **This page only, or project-wide (decided).** Each rule applies to its page only (stored as `TablePage.conditionalFormats`, saved from the Page menu like any page change) or project-wide: every page on that table in the project, for everyone, stored with the project's configuration and effective as soon as it is applied. A page's own rules run before the project-wide ones.
  - **Permissions:** page rules follow the rule for saving the page: shared pages need a Permission role that creates shared pages, and anyone can format their own personal pages. Project-wide rules need a Permission role that manages the schema; others see them locked.
  - The form is shown even when the page has no rules, filled with prompts for the column that was clicked. Nothing is added until **+ New rule**, at the bottom of the Format section, and that button stays inactive until every condition is complete (a text "contains" still needs its value; "is empty" does not). A blank value is null, so an unfinished "contains" matches no records. **Apply** stays inactive until the rule list differs from what is saved (an added, edited, reordered, or deleted rule).
  - **Cards and thumbnails choose their fields from a right-click menu**, in the same style as the gantt bar-label menu. A card has one place, the body. A thumbnail has two: inside the image, or below it, and a field lives in only one of them. Card fields flow across the card and wrap only when the next field does not fit; every card uses the same column stops, so a field stays left-aligned down the list. Thumbnail fields do the same under or on the image, and a value is shortened only when that one value is wider than the thumbnail.
  - **The page's formats follow it into every view.** A whole-row rule paints the card, the thumbnail, and (on a Shots gantt) the shot's group row. A rule aimed at one field paints that field only where the view shows it: expanded card fields, the shot and status on a thumbnail caption, the frame count on a thumbnail, and the shot's name and description on its gantt group.
  - **Record actions (decided).** Right-clicking a selection offers Copy (the cells, as text), Export as .csv, and Delete. Delete confirms, and deletes only those records; linked records are kept. Deleting a project is different: a warning says the project and all of its records will be deleted, and both go to Recycle bin. After a copy, right-clicking empty space offers Paste, which confirms how many new records will be created. New records get new ids and fresh reserved fields (Date created, Created by, Date updated, Updated by). A field set **unique within each project** (Shot, on Shots) is renamed on paste, for example "020_0010 copy".

Implementation:

- Each formula is stored as a structured expression tree (JSON), never as text. The tree is type-checked against the schema and compiled to SQL (expressions on the same row, joins for linked fields, subqueries for summaries).
- The same tree format is available through the API, so scripts and the AI assistant can create formulas without a text syntax either.
- The AI assistant can propose a formula from a plain-language request ("animation is due four weeks before the shot") and show it in the builder for the user to confirm.
- Because they compile to SQL, calculated values sort, filter, group, and chart like stored values.
- Expressions that become too slow can be **materialized**: stored in a real column and recomputed by a worker when the Event table reports a change to any input.
- Conditional formatting results come back with the query as per-row style flags, so every client renders identical formatting.
- Changing a formula is itself an event, so reports can explain why numbers changed.

### 4.7 Query API

A Shotgun-style query interface: table, filters (including through links, such as "shots whose sequence status is In Progress"), fields to return (including calculated and summary fields), sorting, grouping with summaries per group, and pagination. Exposed as REST + OpenAPI first, with a Python SDK. GraphQL can be added later.

- The engine compiles queries to SQL and applies permissions and layered configuration inside the query, not after.
- Batch operations (create, update, delete many records in one transaction) for pipeline scripts.
- Script users: API keys that belong to a named integration with its own Permission role, so automations are auditable and revocable.
- Versioned API with a deprecation policy, because studios build years of tooling on it.

### 4.8 The Event table

The fundamentals say clients rely on the Event table to trigger their own processes, so it is a product surface, not just an audit log. Full Flow analysis, webhook/AMI contracts, and API schema: [api_plan.md](api_plan.md) §9.

What it records:

- Every create, update, and delete on every table, with old and new values per field.
- Status changes, publishes, notes, approvals, uploads, render dispatches.
- Configuration changes: schema, fields, layers, status values, formulas, pages, folders, permissions.
- Sign-ins and permission-relevant actions.
- AI actions, attributed as "assistant, on behalf of X."

Guarantees:

- **Written in the same database transaction as the change.** If the change happened, the event exists. If the event exists, the change happened.
- **Strictly increasing event IDs per company,** so consumers can resume from the last ID they processed.
- **Link names the record.** Each event's Link points at the record it happened to, in any table, and keeps its id and name after that record is deleted. A change to a field or page has no Link.
- **Immutable system fields.** The platform writes events. Nobody can create or delete an event. System Event fields stay read-only to everyone, including admins. A Company admin can add custom fields on Events, and only those custom fields can be updated.

How clients consume it:

- **As a table.** Company > Events appears in the navigation like any other table, with pages, filters, and dashboards.
- **Event cursor API.** "Give me events after ID N, filtered by table and type." This is the pattern Shotgun's event daemon made popular with pipeline TDs.
- **Webhooks.** Signed, retried, with delivery logs visible to admins. At-least-once delivery, with the event ID for de-duplication.
- **Realtime.** Open browsers update live from the same stream.
- **Built-in automations** ("when animation is approved, create the lighting task") use the same mechanism.

Retention and cost (decided):

- **Events are kept indefinitely** by default, and they count toward the company's storage footprint, which is billed like any other storage.
- **Download to save money.** Clients can export any date range of events (CSV, or Parquet for large volumes) and then remove that range from hosted storage. The platform records that the range was exported and when, so the history has no silent gaps. Open: removing a hosted range conflicts with the 2026-12-16 rule that nobody can delete an event.
- **Archived projects take their events with them** (section 4.11).
- Scale: the table is partitioned by month in Postgres, so exporting and archiving work on whole partitions or project slices without slowing live queries.

### 4.9 Templates and branches

Decided. Pipelines change and evolve while productions run, so every project is a branch that is free to evolve on its own. Nothing moves between a project and its template unless someone chooses it, one change at a time. A template defines a pipeline type (Film, Animation, Manga, Design, Video games, VR, Stop motion, Live action, or anything a client invents).

**A template is a project.** It lives in Company > Templates instead of the normal project list, but it is built and edited with the same tools as any project: pages, folders, views, columns, grouping, sort, default tasks, dashboards, and optional sample data. Field and table configuration stays at Company. Nephi builds the starter templates by using the product, which also proves the platform is general enough.

**Configuration is versioned; production data is not.** Every configuration change in a template or a project is recorded as a configuration version, like a commit. Shots, versions, notes, and other production records never travel between projects and templates.

**Two ways to start a project:**

- **From a standard template** — the new project begins as a copy of the template's current configuration.
- **From an existing project** — the new project begins as a copy of that project's current configuration (for example "Season 2 starts from Season 1, including everything we learned").

Either way the new project records its source (template or project) and the source's configuration version, plus its template lineage (the template at the root). From then on it is its own branch.

**Branches evolve freely.** There is no "frozen" state and we never use that word. A branch simply keeps its own configuration until its owners decide to take something from elsewhere.

```mermaid
flowchart LR
  TplV1["Template v1"] --> TplV2["Template v2: adds In Previs status"]
  TplV1 -->|"new project"| ProjA["Project A"]
  TplV2 -.->|"queued as an incoming change"| ProjA
  ProjA -->|"new project from existing project"| ProjB["Project B"]
  ProjA -.->|"template adopts selected changes"| TplV3["Template v3"]
  TplV2 --> TplV3
```

**Template to project: never automatic.**

- Changes are **never, under any circumstances, applied to a project automatically.**
- When a template publishes a new version, its changes are added to each branch's **Incoming changes** queue. A template owner can also offer a change to selected projects, which only adds it to their queues.
- The project's owners accept individual changes, dismiss them, or leave them queued indefinitely. Accepting is always per change, never "take everything."
- Most in-flight productions will accept little or nothing from the template. That is normal and the UI should make it comfortable: a long queue is not an error.
- A dismissed change stays visible in the diff as "differs from template," so the project always knows where it stands.

**Project to template: where most of the learning flows.**

- The template's **Proposed from projects** view lists every branch's local changes, grouped by project ("Teaser relabeled Cut in to Plate in").
- The template owner adopts individual changes, not whole branches. Each adoption creates a new template version.
- A project can also send a change to the template deliberately, with a note explaining why it helped.
- Adopted changes then appear in other projects' Incoming changes queues, where those projects decide for themselves.

**Diffs, git-style.** For any project the platform compares three states: its source configuration at the time it was created (the base), the template's latest version (`main`), and the project's current configuration (the branch). From that it shows:

- **Incoming changes** — changed in the template since the base and not yet accepted or dismissed.
- **Local changes** — changed in the project since the base; candidates for the template.
- **Conflicts** — the same setting changed on both sides, for example both edited the Shot status list. Accepting a conflicting change shows both versions side by side and the user chooses per setting.

**Permissions.** Accepting incoming changes into a project and adopting changes into a template are separate permissions, usually held by a project's pipeline lead and the template owner.

**Data model.**

- Every configuration item has a stable ID: page, folder, view, columns, grouping, sort, and permission override. The unit of exchange is one configuration item. Field and table configuration stays at Company.
- Configuration versions are immutable snapshots, which makes three-way comparison simple and reliable.
- A project stores its source (template or project, and version), its template lineage, its local configuration, and a decision per incoming change (accepted, dismissed, or still queued).
- Every queued, accepted, dismissed, proposed, and adopted change is recorded in the Event table, so any setting can be traced to a template version or a local edit.

### 4.10 Tenancy

- **Company = site = URL.** Each company has its own Postgres schema in the shared cloud, or its own database for larger customers.
- **Free and small teams (cloud):** shared database cluster, schema-per-company.
- **Studios (cloud dedicated):** their own database, optionally their own cluster.
- **On-prem and air-gapped:** a single-company install of the same software.
- **Plans (placeholder).** SG2 offers a free-to-start multi-tenant shared plan, with strategic levels of use before charging starts. SG2 also offers a low-cost single-tenant option, also with strategic levels of use before charging. The charge thresholds are not set.

### 4.11 Archived projects

Decided: clients can archive a project to cut storage cost.

- Archiving moves the project and all of its data to cheaper storage: records whose `project` is this project, its slice of the Event table, files and publishes, and review media.
- An archived project is read-only, stays on the Company > Admin > Projects table, and leaves the live Projects list. It appears in the **Archived** folder under Projects in the left nav. Archive is a Context menu item on the Project table. Unarchive is a Context menu item on the project.
- Unarchive is a background job that brings everything back to hot storage, with the same IDs and links.
- Archived data is billed at the cold-storage rate, so the storage footprint, and the bill, drop.
- Implementation: records are exported per table into compressed snapshots in object storage and removed from the live database; files move to a colder storage class (for example S3 Infrequent Access or Glacier in the cloud, or a client-chosen cold target on-prem).
- Templates and company-level records that reference an archived project keep working; links resolve to an "archived" placeholder until it is restored.

### 4.12 Template projects

- Each template has a template project. People on it design its pages, detail pages, and dashboards, and add sample records to give it life.
- Template projects appear in a **Template projects** folder under Projects in the left nav, like Archived.
- A template project's records never reach Company pages, dashboards, query fields, or other projects. Every read outside the template project filters them out by `project`.
- Template projects share the Company schema like any project. A template project's own status list (`projectValues`) is a real schema change: a Company admin sees it as a tab in Configure, and statuses it creates join Company's list, not shown.

## 5. Pages and navigation

### 5.1 Page types

Every page is a stored record: a page type, a query, and view settings.

- **Table page** — data-dense grid on exactly one table. Columns, sort, grouping, filters, inline editing, conditional formatting.
  - **Record-type icon and selection (decided), in every view:** each row starts with its table's icon (a shot, a task, a note), so it is always clear what kind of record you are looking at. In Gantt view the icon starts each task row; in Cards and Thumbnails it sits just left of the linked name, and the header box moves to the bar above the cards. Clicking a row (anywhere that isn't itself a link) selects it and the icon becomes a ticked box; Shift+click selects a range and Cmd/Ctrl+click adds or removes a row. Once anything is selected a tick box appears in the header: faded when some rows are selected, solid when all are. Clicking it selects all, or clears when all are selected. Double-click opens a record.
  - Each column has saved settings, changed from the column header's right-click menu, for example:
  - **Summaries** (sum, average, min, max, count) shown in every group row and in a **Total row at the top**, directly under the column headers. Production data usually spans many pages, so totals for the whole result always appear on the first page, never only at the end. For example, Total Frames (a calculated field: Cut out minus Cut in, plus 1) summed per sequence and in total.
  - **Status display:** long name, short name, or icon only (full name on hover). Long and short names always carry the status's own icon. Short names are a client-defined property of each status value.
- **Views of every table page** — Table, Cards, and Thumbnails always, plus **Gantt** on pages whose records carry tasks (Tasks, Shots, Assets). Switched from the page header. Flipping is a view setting on the same page and query, not a separate page.
  - **Every gantt is a gantt of tasks (decided).** A Shots page in Gantt view is really a page of those shots' Tasks. Nothing is grouped built in; each page saves its own grouping (the Tasks page is saved grouped by Stage). A strip above the chart says so. Bars run from each task's Start to Due, use status colors, group rows show summary bars, and a Today line marks the current date. A time scale slider runs from Days through Weeks, Months, and Quarters to Years, and the two-tier headings change with it.
  - **Bar labels:** bars carry no text by default. Right-clicking the timeline opens a menu to show a field to the left and/or right of the bars (task, assignee, status, dates, bid).
  - **Dependencies** are drawn as lines between bars (no type labels; hover for the type). **SGPipeline never changes task dates automatically (decided).** A dependency that isn't met is drawn red with a "!" at the arrowhead and on the task's row, with an explanation on hover. Schedulers decide what to do; sometimes a violation is deliberate.
  - **Cards:** collapsible cards; settings choose which fields show in the collapsed title and which show when expanded, and how many cards per row (1 to 10, default 4). Collapse controls sit on the left. Cmd+click or Ctrl+click on a collapse arrow toggles every arrow of that kind in the view: every card, or every group at the level that was clicked. If any of them is collapsed they all expand; if all are expanded they all collapse. An arrow at one grouping level does not change arrows at other levels.
  - **Grouping:** table, cards, and thumbnails of a page share one grouping, and it stays as you switch among those three. A gantt on a table that has tasks (Shots, Assets, and any other `has_tasks` table) is a different table, Tasks, so it has its own grouping. Changing the shots grouping does not move the gantt, and changing the gantt grouping does not move the shots; each stays where it was last set. The Tasks page itself is the Tasks table, so its grouping covers every view, including its gantt. A shot's Tasks tab is that tasks table filtered to the shot, with task fields, separate from the Shots page. Up to ten fields, each ascending or descending; drag a grip to reorder. Grouping applies right away. Saving it onto the page, so everyone else opens it that way, is done from the Page menu by someone who can edit the page.
  - **Kanban:** a view a project can turn on per table. The Last Lamplighter has it on for Shots. Columns default to Status and can be any status, list, link, or person field, not plain text or ids. The card looks like the card view, but its fields are configured on their own: showing a field on a kanban card does not show it on a card-view card, and the reverse is also true. The Columns control runs from 1 to 20 (default 4) and is how many columns are on screen; when the field has more, chevrons move the window left and right. Empty columns stay, so the whole list is visible by stepping through it.
  - **Thumbnails:** a wall of thumbnails with caption fields from the page's settings and a size slider next to the page search.
  - View settings (columns, thumbnail size, status display, summaries) are saved with the page.
  - **Columns:** click a column header to sort by it, ascending first; click again to reverse it (an arrow shows the direction). This holds for every field header: the Shots table (per view), the Tasks table (with the page), the gantt's task columns (the gantt's own sort, `ganttSettings.sort`), and record-page tables. A click that ends a move or a resize does not sort. Drag a column header to move the column; drag a header's edge to resize it, or double-click the edge to fit the column to its widest value, as in Excel. Manage fields opens from the gear icon immediately to the right of the page search, lit in every view, and from any column header, where Manage fields and Configure field both open it on the current view with that field selected. Tabs across the top, one per view the page has (Table, Card, Thumbnail, Kanban, Gantt), start on the current view. Each tab has the field list on the left, only as wide as it needs: shown fields first, each with a grip to drag it into order (the standard reorder), then Not shown. Cards and kanban list Inside the header, Inside the body, then Not shown; thumbnails Inside the thumbnail and Below the thumbnail. A field shows in one place only: Show puts it in the body (or below the image), and hovering a row reveals Move to header or Move to body (Move inside, Move below); the right-click menus follow the same rule. A record's own name field has a system name for its table, such as shot_name and task_name and, for the field you click, two sections on the right. Display options belong to the view, each headed with the field's system name, as in "Wrap text in shot_name in the following views:": Wrap text, Conditional formatting (the rules that format the field, listed in place like statuses: a rule that paints only this field, or one that paints the whole record, which then lists under every field; a rule that only tests this field in its condition lists under the field it paints. Drag to reorder, Edit and Remove on each, and + Conditional formatting opens the rule form below the list; the rules can be limited to some views, `ConditionalFormat.views`), Sort ascending or descending, Group by this field (Kanban groups by its columns instead), and by type Number display, Date display (`DateFormat`: DD-Mon-YYYY by default, YYYY-MM-DD, MM/DD/YYYY, DD/MM/YYYY, Mon D, YYYY), and Status display. Each option has a heading ending "in the following views:" and a row of views with their switcher icons. Views compare on what each actually uses: its own setting, or the page's when it has none. Sort and Group by are about the selected field: a view is ticked when it sorts (or groups) by that field, normally when the same way as the view being set and greyed when in the other direction; so with the default sort (Shot, ascending) Shot shows every view ticked, and Description shows none. Ticking an unticked view asks before replacing what it sorts by ("Card view sorts by Shot. Sort it by Description instead?"); unticking stops it sorting by that field. A view using the same setting is ticked and changes with the view being set; untick it to stop that. A view using a different setting is ticked but greyed; clicking it asks "[name] view uses a different [setting]. Replace it with this one?" (Replace, or Keep [name] view's). A view an option cannot apply to (Kanban for grouping, Gantt for wrapping Shot text) is greyed and says why on hover; no greyed checkbox goes unexplained. These are saved per view (`TablePage.viewDisplay`: status display, number display, date format, sort, grouping); a view without its own follows the page's. The Group dialog and the column header's Sort, Group by, and Display as now change the current view. Configuration applies everywhere and needs permission to manage the schema: uniqueness for text, the formula builder for calculated fields, the status list, delete, and a Permissions placeholder for who can see and edit the field. The Gantt tab lists every Task field under Task columns to left of chart (the task name always shows; `ganttSettings.shownColumns`), headed Task > Assigned to and Task > assigned_to, with Group the gantt by that field as its display option and the Task configuration read-only. Save saves every tab to the page and keeps the dialog open; Close leaves. Showing or hiding a column changes the page. Someone who can manage the schema can also create a field, set a text field to be unique in the project or globally, edit a calculated field's formula, and delete a field that is not a system field. Deleting a field that already has values asks them to confirm the data loss. A calculated formula is a row of chips: field names such as `cut_in`, the operators `(` `)` `+` `-` `/` `*` `>` `<` `=` `!=`, and the words `if`, `then`, `elseif`, `else`, `and`, and `or`. The cursor sits between chips. A click or the arrow keys moves it, and the next chip lands there. A piece that is not a field, operator, or one of those words becomes an error chip. Save on that formula lights up when the formula changed and still parses. Configure field, on every column's right-click menu, opens that field's configuration on its own. The Locked field is visible only to them. In every view that shows it (table, cards, kanban, below a thumbnail) a click on Locked changes nothing; a double-click opens a pick list of Locked or Unlocked, and picking one sets it (with the green flash). A locked record's other fields stay closed, but its Locked field still opens, so an admin can unlock it where they see it. A record the system locked reads System lock and cannot be changed; trying to edit it shows the same notice on the record, reading "System-locked records are read-only." Order and widths are saved with the page (`query.columns` and `columnSettings[field].width`). The record-type icon is always the first column and cannot be moved. The thumbnail is a column like any other (a `media` field); widening it enlarges the thumbnail and every record row grows to keep it 16:9. In Gantt view the columns beside the chart move and resize the same way, and the divider between them and the chart can be dragged (double-click to fit the columns); that pane layout is saved in the page's gantt settings.
  - **Sort:** the Group dialog also holds the sort (`query.sort`), as many levels as needed: Sort by, then by, each ascending or descending, dragged to reorder. Records sort inside each group. Statuses sort in workflow order, links by name, and empty values go last. The Shots page starts sorted by Shot, ascending. Each sorted column header shows its arrow, numbered when there is more than one level. Sort is saved with the page like grouping, and the Page menu lists a changed sort.
  - **Cell text:** every cell's value uses the same text as Description (font, size, and color), numbers included. Only hints such as "+2" are quieter.
  - **Fields on cards, thumbnails, and kanban cards:** the right-click menu offers every field Manage fields lists (the same field list: page columns first, then the rest by name), including Locked for people who can manage the schema, and system fields such as Created by, Date created, Updated by, and Date updated. Only the thumbnail is left out, because it is already the card's image. The menu edits the part that was right-clicked: Inside the card header or Inside the card body; Inside the kanban header or Inside the kanban body; Inside the thumbnail or Below the thumbnail. Header fields are saved with the page (`cardSettings.titleFields`, `kanban.headerFields`), starting as Shot and Status; the first sits at the left and the rest at the right, wrapping to a second line when they do not fit. Double-clicking any value that is not a link (for example the status in a header, a body field, or a field below a thumbnail) edits it the same way as a table cell, including the locked-record toast. Values drawn on the thumbnail image open the shot on a double-click instead. People show as a person chip, links by name, dates as DD-Mon-YYYY, and Locked as a read-only lock. In these views the Manage columns icon is disabled, since columns belong to the table view.
  - **Kanban moves:** dragging a kanban card to another column sets that column's value on the shot (its status by default, or whichever field the columns follow), and the card lands where it was dropped. Dragging within a column only reorders it. That order is the board's own (`kanban.order`, saved with the page; cards not placed yet follow the page sort after the placed ones). Dragging one of several selected cards moves all of them. The card dims, its code follows the pointer, the target column tints, and the standard hairline follows the pointer to the gap the card will drop into. Dropping a card back where it was changes nothing and shows no line. Locked records stay where they are and say so on themselves; Escape cancels. Viewers who can only read records cannot move cards.
  - **Number columns** (numbers, durations, and calculated fields that give a number) are right-aligned in the header, the cells, and the totals. Dates and text stay left-aligned.
  - **Number display** is part of a number field's configuration (`FieldDef.display`), set by someone who can manage the schema: Number, Currency, Accounting, Percent, or Scientific, each with 0 to 10 decimals, and a currency for Currency and Accounting. Accounting keeps the symbol at the left edge of the cell and shows negatives in parentheses. Percent shows the stored value times 100. The stored value never changes; totals, cards, thumbnails, copy, and export use the same display. Editing accepts what the display shows, such as $1,050.00 or 12.5%.
  - **Link fields** (such as a shot's Assets) list as many names as fit in the cell and end with "+N" only for the ones that do not fit. Widening the column shows more; hovering shows them all.
  - **Status fields:** Configure field on a status field lists its statuses in order, each with its short name, how many records use it, and a Remove link. Drag to reorder; the order is the field's `validValues` and drives ascending and descending sorts, grouping, kanban columns, and the pick list. Add Status opens a form for a long name, short name (up to four letters), icon, and color (a swatch from the studio's statuses or any other). **Company owns the Status field and the value pool** (one Shot.status for every project). A project configures which values it **shows** and in **what order** (project display layer); hidden values stay in the company pool and on records that already hold them, but drop out of that project's pick list, kanban, and default sorts. An optional Company setting on the field may allow a project to add values it owns without editing another project's list (same pattern as Position 7 / branched Status). Typing a name the starter statuses already have offers that status instead. Long and short names are unique within the field (or within the project when owned values are allowed). Records hold a hidden internal id so renames are safe; people, exports, and the API see and use the long name (the API also accepts the short name). The icon comes from the primary library (Lucide, the default) or the other one (Tabler), chosen in a drop-down, with a search box that narrows the icons as you type; the grid loads more as it scrolls. A Tabler icon is stored as `tabler:name`. Removing a status no record uses takes it off at once. Removing one in use asks which status those records move to; the move happens when the change is saved, and Undo restores it before then. A field always keeps at least one status. Schema permission is required for the Company list. A project's own list starts from "+ Per project configuration" beside the Configuration heading, which adds Company and project tabs (Permissions stays below them), and needs the project's Manage status fields permission. A status created in a project tab also joins Company's list, not shown, and only that project edits it. Use Company statuses drops the project's own list.
  - **Drag to reorder (every list):** status lists, group and sort levels, formula chips, table and gantt columns, and kanban cards between columns all drag the same way. The list holds still; the dragged item dims and a hairline with a dot glides to where it will land (horizontal between rows, vertical between chips and columns). The line shows only when the drop would move something. Releasing moves the item; Escape cancels and leaves any dialog open.
  - **Wrap text:** a view setting saved with the page, like sort (`TablePage.wrapFields`, one list per place: table, card header, card body, kanban header, kanban body, inside a thumbnail, below a thumbnail). Only text and multi-link fields wrap. In the table, right-click a column header and choose Wrap text (checked when on). On cards, thumbnails, and kanban cards, the right-click field menu has a Wrap text column at its right with a checkbox for each text field, for the place right-clicked (header or body, inside or below). In Manage fields, Wrap text is a Display option in the right pane for each text field, with view checkboxes. A wrapped value shows whole over as many lines as it needs; a table row grows to fit its tallest cell, and rows without wrapped content keep the single-line height. The Page menu lists the change as Wrap text.
  - **Dates:** every date reads DD-Mon-YYYY, for example 12-Dec-2026; a timestamp adds the time after a comma. A date cell in edit mode opens a calendar on the cell's month. Picking a day saves it. Typing also works and accepts 12-Dec-2026, 12 December 2026, 2026-12-12, or 12/12/2026 (month first).
  - **Editing:** double-click a text, number, date, or status cell to edit it. Enter, Tab, and clicking away save the value. Escape cancels. A saved change flashes green and fades. A value the field cannot store, such as a letter in a number field, or a duplicate of a unique name, flashes red and fades back to the previous value. A locked record does not open for editing: double-clicking anywhere on it, including cell padding, its icon, its thumbnail, or a calculated field (or dragging its kanban card), lays a grey film over that record only, the whole row in a table or the inside of the card on a card, kanban card, or thumbnail, with "Record is locked. Contact your admin to unlock it." on top. It fades after a moment, or a click dismisses it. Tab skips locked cells. Status, list, and link fields edit in a dropdown over the cell. Typing narrows it to values with a word that starts with what was typed. The list shows ten values and loads ten more as it scrolls, so a long table of assets stays quick. A field that holds several links, such as a shot's Assets, shows them as chips: add one from the list, and remove one with its × or by Backspace. Viewers whose Permission roles are all read-only cannot edit; double-clicking tells them so. Calculated fields and thumbnails are not edited in place. Changing Cut in or Cut out recalculates Total Frames.
  - **Selection:** press and drag selects too, starting on a row or on the empty space around the rows: across rows in tables and gantts, and with a lasso rectangle over cards and thumbnails (hold Cmd, Ctrl, or Shift to add). Dragging never highlights text. Click a row, card, or thumbnail to select it and click it again to deselect it; Shift+click selects a range and Cmd/Ctrl+click toggles one. Clicking empty space or pressing Escape clears the selection. Clicking buttons, menus, and other controls keeps it, so they can act on the selection.
  - **Clean and dirty pages:** any change to the layout (column order or widths, view, thumbnail size, card columns, status display, gantt columns, divider, and time scale), and any change in Configure > Display, makes the page dirty, and the Page icon at the top right of the page shows it. Its menu lists the unsaved changes and offers Revert, Save, Save as new page, and Save into My Pages, filtered by permissions: Save on a shared page and Save as new page need a Permission role that creates shared pages; Revert and Save into My Pages are open to everyone. Most users (artists) therefore see only Revert and Save into My Pages. The owner of a personal page can always save it. Configure has its own gear button to the left of Page. Its Database changes save at once, to the saved page and to what the page shows, and never carry unsaved Display changes with them. Copies open immediately; the original page is left as it was saved.
  - **People and avatars:** each view chooses what its links to people show (`LinkDisplay.person`): initials, full name, first name with last initial, avatar. `Person.avatar` holds the name of a pre-made avatar, or the two small images cut from an uploaded picture. Pages load only the 40-pixel one (about 0.5 KB pre-made, 1 to 2 KB uploaded); the person's own page loads the 192-pixel one. The pre-made set ships with the app (`packages/ui/src/avatars`, licenses beside it), so nothing loads from another site.
  - Totals and group summaries appear in every view, at the top.
- **Dashboard page** — a grid with a configured number of rows and columns. Each cell holds a widget from the widget library, each with its own query. Chart types demonstrated so far: pie, donut, vertical bar, horizontal bar, stacked bar, line, area, heat map, and line plus column combo; number tiles, table snippets, and progress summaries to follow.
- **Detail pages** — clicking any record opens its detail page. The table's type decides the flavor: threaded tables (Notes, Issues) get the threaded standard below, and tables with `has_tasks` (Shots, Assets) get the record standard, which has a Gantt of the record's tasks. The record standard starts from the pattern Flow uses today: a large thumbnail beside key fields, a pipeline strip of step statuses, actions (play latest, open in the DCC, follow), previous and next record, then tabs.
  - **Tabs are pages.** Each tab is a page tucked inside the detail page, filtered to this record, with the same toolbar and views as any page (Table, Cards, Thumbnails, and Gantt on Tasks and tables with `has_tasks`), search, view controls, and a "+" button. The only exception is the record's own info tab, which is a field form.
  - **Tabs are made by people.** Every tab, on every table, is created by a person, usually first in a template. Nothing adds tabs automatically. Each has its own query (Configure > Database), where the open record is "This Shot", "This Asset", and so on. Any tab can be deleted; when none are left the page offers "+ Create new tab". The Shot tabs in the mock data (Events, Shot info, Tasks, Versions, Notes, Assets) are examples.
  - **Adding notes** happens on the Notes tab with "+ Note", which opens a note form (To, Cc, Regarding, labels, body, attachments, markup). Events has no composer.
- **Threaded tables (decided).** Some tables are conversations rather than records: Notes and Issues ship as threaded tables, and clients can mark their own. Their detail pages use a different standard from the record standard used for Shots, modeled on Gmail and Zendesk:
  - one thread, no tabs, filling the width beside the side pane; each message has a collapse arrow at its left and collapses individually (as in Gmail), or all at once with an icon or Cmd+click; a collapsed message shows a paperclip with the number of attachments, and an expanded one lists them;
  - a toggle for oldest first or newest first; the reply box sits at the end of the thread in that order;
  - non-reply events appear inline in the thread: reads ("Hana read this note"), status changes ("Nephi changed the status from Open to Closed"), assignments;
  - public replies and internal notes (tinted, staff only);
  - every piece of metadata (status, type, people, regarding, labels or tags, attachments, dates) lives in a side pane.
- **Specialized pages** — tools that are more than a query: script room, world bible, review player. They still sit in the same navigation tree and respect the same scope rules.

### 5.2 Left navigation tree

- The tree follows the hierarchy: Company-level items sit directly at the top (there is no "Company" grouper), followed by a Projects section with each project the user can access.
- **Docked or undocked.** Docked, the navigation is part of the layout. Undocked, it collapses to a slim rail with a single button so pages get the full width; the button floats the navigation over the page until the user clicks away or pins it back. The choice persists per user across pages and sessions, and the tree keeps its scroll position.
- Under each level: system and custom tables, Saved Pages, and folders. Tables appear directly in the tree (there is no "Tables" grouper); clients can file tables into folders just like pages.
- Every level has a **Personal** folder (the signed-in user's personal pages at that level). The Company level also has a **Multi-project pages** folder.
- Clients can create as many Saved Pages and folders as they like.

### 5.3 The query decides the level; the user decides the folder

A page's **level** in the tree is computed from its query:

1. If the page's table is company-scoped (People, Issues), or the query is limited to company-library records (assets with no project), the page lives at the Company level.
2. If the table is project-scoped and the query's top-level filter restricts it to exactly one project, the page lives inside that project.
3. Otherwise (no project filter, or two or more projects), it is a **multi-project page**. If the user filed it in a folder, it stays in that folder. Otherwise it lives at the Company level, inside the Multi-project pages folder.
4. A dashboard follows the union of its widgets' queries: all widgets in one project means a project page; any widget spanning projects makes it a multi-project page; otherwise it is a Company-level page.

Within that level, **the user chooses the folder** (decided):

- When creating a page, the user picks where it lives. The folder picker only offers destinations that obey the rules: folders at the computed level, and for multi-project pages, the Multi-project pages folder or its sub-folders.
- When a change to the page's settings changes its level (example from the fundamentals: "All shots, grouped by project" narrowed to one project), the save asks the user to choose a folder at the new level, again from valid destinations only.
- Pages have permanent IDs and URLs, so links and bookmarks survive moves.

### 5.4 Folders

- A folder belongs to exactly one scope: the Company level or one project.
- A folder accepts only pages (and sub-folders) of the same scope. Multi-project pages go only in the Multi-project pages folder or its sub-folders. The server enforces these rules, not just the UI.
- **System folders:** Personal (every level) and Multi-project pages (Company level). They cannot be deleted. Users can create their own sub-folders inside them.

### 5.5 Who sees which pages

Decided: two kinds of pages.

- **Creating a page requires permission.** At creation, the user marks the page as shared or personal.
- **Shared pages** are visible to everyone who can open the space they are in, in the folder the creator picked. A page can also be shared with people by name (section 9).
- **Personal pages** are visible only to their owner and live in the Personal folder at their level. A personal multi-project page lives in the Company level's Personal folder.
- A personal page can later be shared, at which point the user picks a shared folder for it (and the reverse).

## 6. Production management

The fundamentals require pipelines to stay artist-centric while producers, accountants, executives, and funders get sophisticated numbers. Both sides use the same tables, so there is no separate finance system to reconcile.

- **Bids** — bid records with sub-bids per department or task, roll-ups, markup, and versions of a bid over time ("bid v3 sent to client").
- **Budgets and actuals** — budget lines compared against actuals from time logs × rates, expenses, and compute/render/AI usage pulled from metering.
- **Schedules** — task dates, dependencies, milestones, resource load per person or department, and a timeline (Gantt-style) view. Calculated dates ("animation due = shot due − 4 weeks") keep schedules consistent.
- **Progress reporting** — dashboards of status by sequence, shot, and stage (any List field), and query fields such as % of tasks Approved per Stage. Reports name the exact value they count, so they work with any client's custom statuses without platform meanings (section 4.5).
- **Point-in-time reports** — because the Event table holds every change, reports can show any date in the past ("where were we on March 1?") and trend lines over time.
- **Exports and scheduled reports** — CSV, XLSX, and PDF, sent on a schedule to people who never sign in.
- **Audiences** — executives and third-party funders get read-only Permission roles that show financial and progress pages without exposing artists' sandboxes or unrelated projects. Financial fields (rates, bids, budgets) are hidden from artists by field-level permissions.

## 7. Files, publishes, and "latest" truth

- **Sandbox.** Each artist has private working storage. Nothing there is visible to anyone else unless they explicitly share it. Producers never see sandbox contents, only that work exists if the artist chooses to show it.
- **Submit.** Submission promotes files from the sandbox into an immutable **Publish**, content-hashed so duplicates are not stored twice, and creates a **Version** for review.
- **Shot manifest.** Each shot declares required inputs (model, rig, props, matte, animation, textures, FX caches, lighting, comp). The manifest resolves to "latest approved," "latest submitted," or a pinned version for each input.
- **Open shot.** The desktop agent resolves the manifest, pulls missing files into a local cache, and launches Blender (or another DCC) with the shot assembled. Where possible, the assembly is an OpenUSD stage or linked .blend libraries.
- **Storage roots.** Studios with existing NAS or SAN storage map platform paths to their own mounts per operating system, instead of being forced to put everything in object storage.
- **Large-file transfer.** Chunked, resumable uploads, with checksums verified on the server.

### Render dispatch

Decided: Flamenco (Blender's open-source render manager) is the default, with a ready-made integration. Any other render farm works too ("bring your own"), because SGPipeline provides the data rather than owning the farm.

- **The data we provide:** when a shot is approved final, the platform produces a render job: the shot, frame range, resolved inputs from the shot manifest (exact publish versions and file paths), output locations and naming, and render settings. It is available through the API, webhooks, and the Event table.
- **Adapters:** a small published adapter interface turns that job into a specific farm's submission and reports progress and finished frames back. Flamenco ships first.
- **Library of ready-to-go adapters,** grown over time: for example OpenCue, Deadline, and cloud GPU render services. Clients and the community can contribute their own.
- Render cost from cloud services flows into metering, so producers see it next to budgets.

## 8. Review and playback

- **Proxies.** On submit, workers generate review media: frame-indexed H.264/H.265 proxies (all-intra or short-GOP for accurate scrubbing), thumbnails, and filmstrips. Color is managed through OpenColorIO configs.
- **Web player.** WebCodecs decoding for exact frame stepping, with frame number and timecode always shown. Supports playlists, A/B compare, wipe, and side-by-side.
- **Markup.** Annotations are stored as vector data keyed to version and frame, drawn on a canvas overlay, and attached to notes routed to the task owner. Burned-in exports are generated on demand.
- **High-end review.** Open RV integration for studios that need full color pipelines, high-resolution sequences, or HDR.
- **Approval.** Approval is a permission check on the server. Approving your own version is rejected by rule, not by UI convention.

## 9. Permissions

- **Permission roles are data** in Company > Permissions. SGPipeline ships starter Permission roles (Admin, Producer, Manager, Director, Lead, Artist, Accounting, Executive, Funder, Client reviewer). Clients edit them or create their own.
- **What a Permission role controls:**
  - per table: see, create, edit, delete
  - per field: see, edit (rates and bids hidden from artists, for example)
  - per page: who can see shared pages, who can create them
  - per action: approve, dispatch to render, manage fields, manage permissions, release payments
- **In five sentences.**
  1. Everyone has one Company permission, and at most one permission on each project.
  2. A record with a project follows that project's permission, wherever it appears.
  3. A record with no project follows the Company permission.
  4. No permission on a project means none of its records, even for a Company admin, who can be added to the project like anyone else.
  5. Where a record appears never changes what someone may do with it, and platform rules such as locks and no self-approval come first.
- **Pages.** "Configure pages" on the project decides who may change its shared pages. The Company permission decides on Company pages. Without it, a person can still sort, group, filter, and save a copy to My Pages. Anyone on a project can also save a shared page into it, and always controls the pages they own. "Manage shared pages" covers moving and deleting other people's pages.
- **Sharing.** Sharing a page with a person puts it in their My Pages, under Shared with Me, and gives no access to records. A view-only link is the one deliberate way to show data to people without access. It needs "Share by link", on each project whose records it shows, and it shows rows and columns only. The server must check a live link against its creator's access every time it is opened.
- **Conditions** name a field by its API name. A condition on a field that no longer exists is never met.
- **Fields a permission does not list.** They are hidden. Creating a custom field writes its access into every project and Company permission that can apply to its table, as set in the field's own form, so this only catches what was missed.
- **Hidden fields.** The value is taken off the record before anything draws, counts, filters, searches, or copies it. On a page that mixes projects the cell reads "restricted". Where every permission that applies hides the field, the page leaves it out. Calculated fields, permission conditions, and a query's own filters still use the value, because the result has its own permission.
- **Locks.** "Lock and unlock records" in a project permission decides who may lock that project's records. The same switch in the Company permission covers records with no project. Nobody can unlock a system lock.
- **Projects** are Company records, so the Company permission decides who may create, edit, or delete one, even without a permission on that project.
- **Totals.** Dashboards, tabs, query fields, and Recycle bin include only what the viewer may read. All but Recycle bin say how many they leave out.
- **Membership.** A person holds one Company permission, and one project permission per project. A project appears in the left navigation only when the person has a role on that project. A link never grants membership.
- **New projects.** A Company permission may grant read-only access to all new projects. Creating a project lists everyone who will have access, including those automatic read-only grants, so the creator can change a permission or remove a person before the project exists. A Company Admin may remove that person from the project afterward.
- **Rules as data, enforced server-side,** for example "approver must not be the version's creator" or "only producers can dispatch a shot to final render." Some rules are locked by the platform: no self-approval cannot be switched off.
- **Events.** The Event table is a system table. Nobody can create or delete an event. System Event fields stay read-only. A Company admin can add custom Event fields, and a permission may allow Edit on those custom fields only. A permission may hide Events or allow Read. Create and Delete stay off. An event about a record or field the viewer cannot read is left out too, because its name spells out the value.
- **Permissions are one layer** of the configuration stack (section 4.4) and can only restrict what the project allows.
- **Position 7.** Company owns every table, field, and record. A person holds one Company role, and one project role per project. A record whose table has `project`, and whose `project` is set, uses that project's permissions, whether the person opens it in the project or on a Company page. A table with no `project` field, and a record whose `project` is empty, uses Company permissions. A Company page omits records the viewer cannot see and says how many restricted records it excluded. A link to a record the viewer cannot read stays visible as `restricted`. Projects set CRUD on their records, including conditions such as `current_person`. The two permissions never add together or override each other, and this holds for Company admins too (confirmed 2026-12-31). Schema and field configuration stay Company permissions. Detail: [project_based_only_or_allow_multi.md](project_based_only_or_allow_multi.md).
- **Tables with no project field.** Company permissions decide who reads and edits those records (Equipment, Teams, Timecard, and any other table with no `project` field). A project permission does not open those records. A member with the Company permission on that table and the project permission on the field that links to it sees and edits those links, as far as each permission allows.
- **Reverse link fields.** A reverse always uses the permissions of the field that owns the links. Those permissions are changed on the owning field. A link never grants access to the records behind it.
- **AI acts on behalf of a user,** with that user's permissions minus anything marked human-only (approval, payment release, deletion of published work). Every AI action is attributed in the Event table as "assistant, on behalf of X."
- **Possible later addition:** a relationship-based authorization service (OpenFGA or Cedar) if rules outgrow the in-app engine.

## 10. AI architecture

- **Gateway.** One internal interface for all model calls. On-prem and secret projects can point to local models (for example vLLM or Ollama for language, ComfyUI for images) or disable external AI entirely.
- **Every major provider, switchable by the client (decided).** OpenAI, Anthropic, xAI (Grok), Meta, Google, and other available services are all options. Admins turn each provider, and individual models, on or off for their company at will. This is one of the main ways clients control cost (for example, turning off a provider they find too expensive). Optional spending limits per provider and per project build on the same metering.
- **Cursor-style chat: Auto or pick a model (decided).** The assistant's chat offers **Auto**, where the platform picks the best available model for the task (writing, code and pipeline scripting, image work, quick lookups) from the providers the company has turned on, weighing quality, speed, and cost. Users can also choose a specific model. Auto never routes to a provider the company has switched off.
- **Model catalog as data.** Providers, models, capabilities, and prices live in a catalog the platform keeps current, so new models appear without code changes and Auto's routing can be tuned.
- **Assistant as a platform client.** The in-app assistant and external agents both use the Core API through an MCP server. That means there is only one permission system and AI cannot do anything a user could not do.
- **Platform-aware help.** The assistant can read the schema and layered configuration, so it can build pages, write formulas, set up conditional formatting, and explain why a field is hidden, all as proposals the user confirms.
- **Retrieval.** Script, world bible, notes, and production data are indexed in pgvector, scoped by permissions.
- **Script and world collaboration.** Yjs documents with AI suggestions as tracked changes the writer accepts or rejects. Screenplay import/export through Fountain and Final Draft (FDX).
- **Visualization.** 2D concept and storyboard generation, scratch voice (text-to-speech, with consent and rights tracking), and 3D generation as pluggable providers. This area is changing quickly, so we avoid hard dependencies.
- **Provenance.** Every AI-generated item records model, provider, prompt, and settings. C2PA content credentials are under consideration. Studios will ask what was AI-made and where data went.
- **Metering.** Every model call emits a usage event with token and compute cost for billing at a thin markup.

## 11. Design-driven UI: how to collaborate

The master plan says all UI comes from a library of approved designs, and new components get pitched to Nephi using existing standards. The recommendations below turn that rule into a working process.

### 11.1 Approach: code-first prototypes plus Storybook as the approved library

Decided. Agents build the designs directly as working React prototypes with realistic mock data. Nephi reviews them in a browser, marks them up, and approves them. Approved components move into Storybook, and Storybook _is_ the library of approved designs.

Why this suits SGPipeline:

- Agents in Cursor are very fast at producing and revising coded UI, and the result is real, not a picture of a UI.
- Dense, interactive screens (table pages, the navigation tree, dashboards, the review player) can only be judged when you can click, scroll, and scrub.
- There is no translation step from mockup to code, so approved designs do not drift.
- The library is machine-readable, so agents can be required to use it.

Figma remains useful later if a human designer joins. Figma's MCP server lets agents read Figma files directly.

### 11.2 The loop

```mermaid
flowchart LR
  Sketch["Nephi: sketch, reference, or description"] --> Variants["Agent: 2-3 coded variations with mock data"]
  Variants --> ReviewUI["Nephi: review in browser, screenshot markup"]
  ReviewUI --> Refine["Agent: refine chosen variation"]
  Refine --> ReviewUI
  Refine --> Approve["Nephi: approve"]
  Approve --> Library["Promote to Storybook as Approved"]
```

1. **Input.** Nephi brings a phone photo of a paper sketch, an iPad drawing, a screenshot of a tool he likes or hates, or a written description. Agents can read images directly.
2. **Variations.** The agent builds two or three distinct takes on the screen in the prototype app.
3. **Review.** Nephi clicks through, then sends annotated screenshots or written notes.
4. **Refine.** Iterate on the chosen variation until it is right.
5. **Approve.** Components and patterns are promoted into Storybook and marked Approved in the design registry.

### 11.3 Foundations first, then the platform screens, then specialized tools

Foundations, because every screen inherits them:

- **Design tokens:** chrome color (dark theme first, as review and color work need a neutral dark UI), a default palette for client-chosen status and data colors, type scale, spacing, radius, elevation, motion.
- **Data colors:** how client-chosen colors render legibly on rows, cells, pills, and charts.
- **Density:** compact and comfortable densities for spreadsheet-speed work.
- **Keyboard model:** shortcuts for tables, navigation, and the player from the start.
- **Chart theme:** dashboard charts follow the same tokens as every other component, so widgets look native rather than like an embedded library.

Platform screens, which every pipeline type uses:

1. **App shell and left navigation tree:** Company and Project levels, tables, Saved Pages, user folders, the Personal and Multi-project pages folders, and the folder picker that only offers valid destinations.
2. **Table page:** the data grid, including the AG Grid vs TanStack Table comparison.
3. **Card view:** flipping a table page to cards; collapsed and expanded field settings.
4. **Page settings:** query, filters, grouping, columns, and conditional formatting rules, plus the visual formula builder (no syntax).
5. **Dashboard page and widget library:** grid configuration and the first widgets (pie, bar, histogram, heat map, number tile).
6. **Entity detail page:** a record with its fields, linked records, notes, versions, and activity from the Event table.
7. **Schema and configuration admin:** tables, fields, per-template and per-project visibility, status values with colors and icons, calculated and summary fields.
8. **Branches and templates:** a project's Incoming changes queue (accept, dismiss, or leave queued, one change at a time), its local changes, conflicts, and the template's Proposed from projects view for adopting changes back into the template.
9. **Permissions admin:** Permission roles, field-level rules, locked platform rules.
10. **Events page:** mostly a table page on the Event table, plus webhook delivery logs.

Specialized tools, which sit inside the same shell:

11. Script room
12. World bible
13. Review player with frame markup
14. Sandbox and submit flow
15. AI assistant panel, with Auto or a chosen model, and the admin screen for switching providers on and off

A producer dashboard is no longer a bespoke screen. It is a Dashboard page built from widgets, which also proves the platform.

**Themes (from the fundamentals).** SGPipeline ships several themes (today: Studio neutral, Classic, Bold), each with a light and dark variant. Every user switches theme and light or dark at will; artists tend toward dark, management toward light. Shipped themes never change. Companies can add their own with a **theme designer**, starting from a copy of a shipped theme or from a blank slate, picking each color. Because every component reads design tokens, a company theme is simply a new token set. Still to design.

### 11.4 Mock data

`@sgp/mock-data` models one company with:

- two projects started from different templates, with the same Company Shot status list; each project's views choose how those records are shown
- template projects with version history: the animated short has one incoming template change queued (and in conflict with its own local change); the teaser has local changes the template could adopt
- project assets on each show; a company library is something a studio can build with the usual tables and links
- custom tables at both levels
- Company field and table configuration shared by every project
- Saved Pages and folders at both levels: the level computed from each page's query, the folder chosen by the user, plus Personal and Multi-project pages folders
- Permission roles, tasks, versions, notes, and events

Every prototype uses it, so screens are reviewed with real-feeling content instead of placeholder text.

### 11.5 Enforcing "agents never invent UI"

- A design registry file listing each component and pattern with status (Proposed, Approved, Deprecated) and a link to its Storybook story.
- A Cursor project rule telling agents to build only from Approved components, and to pitch anything new as Proposed, using existing tokens, for Nephi's approval.
- Visual regression checks on Storybook later, so approved components do not drift.

### 11.6 Repo layout for the design phase

An npm workspaces monorepo:

```
design/
  tokens/          @sgp/tokens: CSS variables for chrome color, data palette, type, spacing, density, motion
  registry.md      component status: Proposed / Approved / Deprecated
  references/      sketches, screenshots, inspiration
apps/
  prototype/       @sgp/prototype: Vite + React clickable prototype (npm run dev, port 5173)
packages/
  ui/              @sgp/ui: component library and Storybook (npm run storybook, port 6006)
  mock-data/       @sgp/mock-data: sample company, projects, configuration, pages, and production data
.cursor/rules/
  ui-design-library.mdc   agents build only from Approved entries in the registry
```

The prototype and component library become the real frontend later. The design phase is not throwaway work.

## 12. Deployment profiles

| Profile                 | Who                           | Shape                                                                     |
| ----------------------- | ----------------------------- | ------------------------------------------------------------------------- |
| Solo / small team cloud | Free tier, indies             | Shared multi-tenant cluster, schema-per-company                           |
| Studio cloud            | Paying studios, SLA customers | Dedicated database or cluster, region choice                              |
| On-prem                 | Large studios                 | Helm chart on their Kubernetes, their storage, their identity provider    |
| Air-gapped              | Secret projects               | On-prem plus offline install bundle, local models only, no external calls |

Same containers in every profile. Configuration, not forks.

## 13. Suggested build order

The platform comes first, because every tool (script room, world bible, review, production management) is built on its tables, configuration, pages, permissions, and events. Script collaboration stays the first specialized tool.

1. **Design phase (now):** foundations, then platform screens, then specialized tools, as prototypes with mock data.
2. **Platform walking skeleton:** Keycloak sign-in, Company and Projects, schema engine with system tables and custom tables, layered configuration, status values, the Event table, the query API, basic permissions, table and card pages, and the navigation tree with Saved Pages and folders. Deployed both in the cloud and with Docker Compose to prove portability early.
3. **Platform depth:** calculated and summary fields, conditional formatting, dashboards and widgets, customizable Permission roles, webhooks and the event cursor API, templates and branches (Incoming changes, Proposed from projects, diffs). Archiving projects and downloading events. Nephi builds the first pipeline templates.
4. **Script room and world bible:** Yjs documents, AI gateway, suggestions, Fountain/FDX, metering. Characters, locations, and rules are platform records, so they appear in pages and link to assets.
5. **Artist pipeline:** tasks, sandbox and submit, publishes, versions.
6. **Review player and markup.**
7. **Desktop agent and Blender bridge:** shot manifest, open shot, layout and animation.
8. **Production management depth:** bids, budgets and actuals, schedules and timelines, point-in-time reports, scheduled exports, executive and funder access.
9. **Downstream departments, render dispatch, payouts.**

## 14. Open questions

1. ~~**Core API language:** Python or TypeScript?~~ Decided: Python (see Decision log).
2. ~~**Custom schema storage:** real generated tables, JSONB, or a blend?~~ Decided: blend (see Decision log).
3. **Data grid:** AG Grid (fast to build, Enterprise license cost) or TanStack Table (free, more work)? Approach decided: build both as prototypes against the mock data during the design phase, then choose hands-on.
4. ~~**Identity:** Keycloak everywhere, or a managed provider in the cloud and Keycloak only on-prem?~~ Decided: Keycloak everywhere (see Decision log).
5. ~~**Render:** which farm first?~~ Decided: Flamenco by default, bring-your-own through adapters, and a growing adapter library (see Render dispatch in section 7).
6. **Asset assembly:** OpenUSD as the canonical shot assembly from day one, or native .blend linking first and USD later? Deferred: to be debated later with other agents.
7. ~~**AI providers:** which models at launch?~~ Decided: all major providers, switchable per company, with Auto or a chosen model (see section 10).
8. ~~**Design source of truth:** code-first with Storybook, or Figma-first with a designer?~~ Decided: code-first (see Decision log).
9. ~~**Build order:** platform core before the script room?~~ Decided: platform first (see Decision log).
10. ~~**Assets at two levels:** one Asset table or two?~~ Decided: one Asset table with an optional project link (see Decision log).
11. ~~**Template link:** stay linked, or copy at creation?~~ Decided: projects are branches (see section 4.9).
12. ~~**Personal and shared pages?**~~ Decided: both; creating pages needs permission; personal pages live in a Personal folder (see section 5.5).
13. ~~**Page leaves its folder?**~~ Decided: the user picks the folder, from valid destinations only (see section 5.3).
14. ~~**Multi-project pages?**~~ Decided: Company level, inside the Multi-project pages folder (see section 5.3).
15. ~~**Event retention?**~~ Decided: kept indefinitely and counted in storage; clients can download events to save money and archive projects (see sections 4.8 and 4.11).
16. ~~**Formula syntax?**~~ Decided: none; visual builders in the UI (see section 4.6).
17. ~~**Charts?**~~ Decided: ECharts to start, behind our own widget components, ready to replace with our own charts.
18. ~~**Default update mode?**~~ Decided: there are no update modes; every branch evolves freely (see section 4.9).
19. ~~**Pushed updates?**~~ Decided: never applied automatically; queued, accepted one change at a time (see section 4.9).
20. **Two upstreams:** when a project was created from another project, should its Incoming changes queue show changes from both that project and the root template, labeled by source (recommended)?
21. **Personal multi-project pages:** confirm they live in the Company level's Personal folder (current assumption), rather than inside Multi-project pages.
22. **Event downloads:** after a client downloads a range of events and removes it from hosted storage, should the API still answer "this range was exported on date X" so integrations can tell a gap from missing data (recommended)?
23. **Public ids:** line in the sand, open for debate. Public record ids as UUIDs (Postgres `uuid`, preferably UUIDv7); event cursor id as an integer; event `uuid`, session, correlation, and webhook delivery ids as UUIDs; `api_name` and `ListValue.code` as readable names; Flow integer ids in a migration map only; a UUID is not a permission. The other coherent alternative is Flow-style integer public ids.

## 15. Decision log

Record decisions here as they are made: date, decision, reasoning, and who decided.

| Date       | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Reasoning                                                                                                                                                 | Decided by |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| 2026-10-31 | UI design is code-first: clickable React prototypes with mock data; Storybook is the library of approved designs                                                                                                                                                                                                                                                                                                                                                                   | Dense interactive screens must be judged hands-on; no mockup-to-code drift; agents can be held to an approved library                                     | Nephi      |
| 2026-12-20 | Every input is validated in the client and again on the server. The server is the authority.                                                                                                                                                                                                                                                                                                                                                                                      | A bad value must be refused even when the request skips the UI.                                                                                          | Nephi      |
| 2026-10-31 | Core API in Python (FastAPI, SQLAlchemy Core, Pydantic); web client generated from OpenAPI in TypeScript                                                                                                                                                                                                                                                                                                                                                                           | One language for server, public SDK, and DCC add-ons; matches pipeline TDs and the AI ecosystem                                                           | Nephi      |
| 2026-10-31 | Custom schemas stored as real generated tables and columns, plus one JSONB column per table for integration metadata                                                                                                                                                                                                                                                                                                                                                               | Normalized data, real indexes, fast reporting; JSONB only where flexibility matters more than integrity                                                   | Nephi      |
| 2026-10-31 | Data grid chosen by building AG Grid and TanStack Table prototypes against the mock production                                                                                                                                                                                                                                                                                                                                                                                     | The grid is the heart of the product; judge feature fit, design-library fit, and license cost hands-on                                                    | Nephi      |
| 2026-10-31 | Keycloak for identity in every deployment profile                                                                                                                                                                                                                                                                                                                                                                                                                                  | One sign-in code path for cloud, on-prem, and air-gapped; SAML/OIDC and LDAP/AD federation for studios; no per-user license cost                          | Nephi      |
| 2026-10-31 | Adopt Expectations_Fundamentals.md as foundational requirements: Company > Project hierarchy, layered per-project configuration, query-driven navigation, calculated fields and conditional formatting, the Event table as an integration surface, production management, and table / card / dashboard page types                                                                                                                                                                  | Defines the platform every pipeline type and tool is built on                                                                                             | Nephi      |
| 2026-10-31 | Build the platform core before the script room; script collaboration is the first specialized tool on top of it                                                                                                                                                                                                                                                                                                                                                                    | Every tool is built on the platform's tables, configuration, pages, permissions, and events                                                               | Nephi      |
| 2026-10-31 | One Asset table with an optional project link; assets without a project form the company library. Superseded: Storybook assets belong to a project, and a company library is something a studio can build.                                                                                                                                                                                                                                                                          | One normalized table instead of two near-duplicates; library assets link into any project                                                                 | Nephi      |
| 2026-10-31 | Templates are projects kept in Company > Templates. A new project starts from a standard template or from an existing project and is a branch that evolves freely (no "frozen" state). Template changes are never applied automatically: they queue as Incoming changes and projects accept or dismiss them one at a time. Templates adopt selected changes from projects, which is where most learning flows. Git-style diffs show incoming changes, local changes, and conflicts | Pipelines evolve during production; in-flight projects must stay in control of their own configuration, while templates learn from what projects discover | Nephi      |
| 2026-10-31 | Render dispatch: Flamenco as the default ready-made integration; any other farm via the published render-job data and adapter API; build a library of ready-to-go adapters                                                                                                                                                                                                                                                                                                         | Indies get a working farm on day one; studios keep the farms they already run                                                                             | Nephi      |
| 2026-10-31 | Shot assembly (OpenUSD vs native .blend linking) deferred, to be debated later with other agents                                                                                                                                                                                                                                                                                                                                                                                   | Not needed until the Blender bridge phase                                                                                                                 | Nephi      |
| 2026-10-31 | AI: all major providers (OpenAI, Anthropic, xAI Grok, Meta, Google, and others) available; clients switch providers and models on or off to control cost; Cursor-style chat with Auto routing or a chosen model                                                                                                                                                                                                                                                                    | Choice and cost control for clients; Auto keeps it simple for everyone else                                                                               | Nephi      |
| 2026-10-31 | Pages: creating a page needs permission; pages are shared or personal; personal pages live in a Personal folder; multi-project pages live at the Company level in a Multi-project pages folder; the query decides the level, the user decides the folder from valid destinations                                                                                                                                                                                                   | Keeps the left nav orderly and predictable without taking control away from users                                                                         | Nephi      |
| 2026-10-31 | Events kept indefinitely and counted in the storage footprint; clients can download events to save money; projects can be archived to cheaper storage with all their data                                                                                                                                                                                                                                                                                                          | Full history by default, with clear ways for clients to control cost                                                                                      | Nephi      |
| 2026-10-31 | No formula syntax for users: visual builders for calculated fields, summaries, and conditional formatting, stored as structured expression trees                                                                                                                                                                                                                                                                                                                                   | Producers and artists should never have to learn a syntax                                                                                                 | Nephi      |
| 2026-10-31 | Charts: start with ECharts, themed from tokens and wrapped behind our own widget components, ready to be replaced by our own charts                                                                                                                                                                                                                                                                                                                                                | Every UI element must look and feel harmonized                                                                                                            | Nephi      |
| 2026-11-01 | Every gantt is a gantt of tasks; Gantt is offered only on pages whose records carry tasks (Tasks, Shots, Assets)                                                                                                                                                                                                                                                                                                                                                                   | Replaces the earlier idea of a gantt on any table with dates                                                                                              | Nephi      |
| 2026-11-01 | Task dates are never changed automatically; unmet dependencies are flagged (red line and "!") for schedulers to resolve                                                                                                                                                                                                                                                                                                                                                            | Real schedules sometimes violate dependencies on purpose                                                                                                  | Nephi      |
| 2026-11-01 | Threaded tables (Notes, Issues) use an email-style detail standard with a side pane instead of tabs                                                                                                                                                                                                                                                                                                                                                                                | Conversations read better as threads; metadata belongs beside them                                                                                        | Nephi      |
| 2026-11-01 | Rows show a record-type icon that becomes a tick box when selected; click, Shift+click, Cmd+click selection                                                                                                                                                                                                                                                                                                                                                                        | Always clear what kind of record each row is; standard selection behavior                                                                                 | Nephi      |
| 2026-11-01 | Table types set by traits (has_tasks, threaded), configurable per template and project, decide which designs apply (has_steps and has_departments retired 2026-11-30)                                                                                                                                                                                                                                                                                                                                     | Designs follow what a table is, not its name                                                                                                              | Nephi      |
| 2026-11-01 | Calculated fields must support constants and nested arithmetic (for example Total Frames = Cut out - Cut in + 1)                                                                                                                                                                                                                                                                                                                                                                   | Production math needs inclusive ranges, handles, and offsets, not only field-to-field operations                                                          | Nephi      |
| 2026-12-15 | Position 7: Company owns every table, field, and record, and is not a project. Project permissions govern records of tables that have `project`. Schema and field configuration are Company permissions. Projects configure display and CRUD on their records. No enable step. Detail: project_based_only_or_allow_multi.md | One owner for the database, with projects free to show their records and decide who may change them | Nephi |
| 2026-12-16 | The Event table is a system table and is strictly read-only to everyone, including admins. Nobody can create, update, or delete an event. | History stays trustworthy for people, integrations, and agents | Nephi |
| 2026-12-16 | Company admins can add custom fields on Events. Only those custom fields can be updated. Nobody can create or delete an event, and system Event fields stay read-only. | Integrations can mark an event handled or record which API user processed it, without rewriting history | Nephi |
| 2026-12-20 | Every input is validated in the client and again on the server. The server is the authority. | A bad value must be refused even when the request skips the UI. | Nephi |
| 2026-12-23 | System fields `created_at` and `updated_at` are `TIMESTAMPTZ`. When Postgres is used, each defaults to `DEFAULT now()`. | A created or updated time needs a time zone, and the database can stamp it. | Nephi |
| 2026-12-24 | Line in the sand, open for debate: public record ids are UUIDs, stored as Postgres `uuid`, preferably UUIDv7. The event cursor id is an integer, so a consumer can resume. Event `uuid`, session, correlation, and webhook delivery ids are UUIDs. `api_name` and `ListValue.code` stay readable names. Flow integer ids stay in a migration map only. A UUID is not a permission. The other coherent alternative is Flow-style integer public ids. | A UUID is hard to guess and can stay stable when an import would otherwise renumber records. An integer cursor lets a consumer resume the event stream. Readable catalog names and short list codes stay cheap to store. Permissions still decide access. | Open for debate |
| 2026-12-29 | Event Link is a system link to a record in any table. A detail page's Events tab lists events whose Link is the open record; events on its Tasks, Versions, or Notes are added with ordinary conditions. | Same model as Flow, and the query can be read and edited | Nephi |
