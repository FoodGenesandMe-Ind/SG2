# SGPipeline product roadmap

**Order in which we build the software.** This is the dedicated product tracker. Company, legal, GTM, hiring, and money live in [Business_roadmap.md](Business_roadmap.md). Detail plans live under [`Documents/`](Documents/). Competitive surface of Autodesk Flow Production Tracking (formerly ShotGrid): [Flow Help Center](https://help.autodesk.com/view/SGSUB/ENU/).

Working product name: **SGPipeline** (renameable).

**How to read this.** Phases are sequential: later phases assume earlier ones ship. Within a phase, items are roughly dependency order. Competitive parity with Flow is necessary but not sufficient—our differentiators (usage-based pricing, AI template builder, Finance module, migration assistant, indie-first AI path) are called out explicitly. UI comes only from the approved design library ([`design/registry.md`](design/registry.md)); missing pieces get proposed there first.

**Business note.** Public signup / hard free-tier numbers wait on [Business_roadmap.md](Business_roadmap.md) (G2 name, G5 quotas). Soft caps and all Storybook / Phase 1 platform work do **not** wait.

## Storybook and prototype (now)

Full guide: **[Documents/storybook_work_guide.md](Documents/storybook_work_guide.md)**.

**Storybook stays forever** as the approved library (`packages/ui` + [design/registry.md](design/registry.md)). New UI always starts there (Proposed → you Approve → real app imports it). i18n **plumbing** starts here (§0.4.1); translations wait. Most of these weeks should deepen the **platform spine** (nav, table page, detail, permissions)—not Phase 5–10 surfaces. Start the real API/app when that spine is Approved enough that mock data teaches nothing new; keep using Storybook for every later feature.

### Prototype to-do (Nephi)

Suggested order (see guide for week-bands):

- [x] Refine new record creation from project and from company page
- [ ] Create table form - include [thumbnail-and-image-fields.plan.md](Documents/thumbnail-and-image-fields.plan.md)
- [ ] Deep dive into Table creation: is_gantt, has_system_thumb, has_replies (aka 'threaded'),
- [ ] Articulate what happens for Table display / view options when Table `is_gantt` _and_ has tasks linked to it -- do I have two gantt views??; or I create a Table with multiple is_gantt links -- do I have to pick one for the Gantt view? Can I have multipole gantt views??
- [ ] Query Builder
- [ ] Refine import to create / update

- [ ] Define how left-nav management works
- [ ] Define how to customize statuses per project
- [ ] Theme designer UI
- [ ] How Template projects work and where they live
- [ ] Articulate how template projects work (every project is a template project, in that any new project can start from any existing project's config)
- [ ] Fine-tune the Permissions page
- [ ] Refine the add-new-project workflow and dialog
- [ ] Notes, follow, notifications
- [ ] Articulate how to-dos work
- [ ] Refine the wiki, add to Permission configurations 'Manage Company Wiki' in Company, and 'Manage Project Wiki' in Project.
- [ ] Ask for an inventory of plans that have not been built yet
- [ ] Design the agent chat panel and Agent config for 'bring your own agent' and explore in-app agent that is a resident (free to use, but maybe not as good -- knows how to use the app but may not be as able to 'create a template project for building a theme park')
- [ ] Define workweeks -- per person? Per project? Gantt should reflect and have system fields: calendar_days and work_days
- [ ] Go over all unapproved elements in Storybook, look for dups, scrub, organize, optimize before building production version

---

## Unresolved product questions (gate)

Resolve or **consciously defer** these before treating the next product stretch as unblocked. Owner doc linked. Recommended defaults noted where the docs already lean.

### Blocks Phase 1 (platform core) or first production milestone

| #   | Question                                                                            | Owner                                                          | Lean / note                                                                                                                                                                                     |
| --- | ----------------------------------------------------------------------------------- | -------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P1  | Data grid: AG Grid (license) vs TanStack Table (more work)                          | [architecture.md](Documents/architecture.md) §14               | Prototype both against mock data, then choose                                                                                                                                                   |
| P2  | Public API URL shape and Shotgun SDK aliases                                        | [api_plan.md](Documents/api_plan.md) §12                       | **Decided 2026-12-16:** `/tables/shots`. SDK aliases for Shotgun names still planned.                                                                                                           |
| P3  | Integer vs UUID external ids per table                                              | api_plan §12, fundamentals                                     | Decide before public beta; UUIDs strategically                                                                                                                                                  |
| P4  | Event export gap markers after download/delete (“range exported on date X”)         | architecture §14 #22, api_plan Events                          | **Yes (recommended)** so integrations don’t treat silence as “nothing happened”. Open: removing a hosted range conflicts with nobody deleting an event. Custom Event fields may be updated.     |
| P5  | Webhook concurrency / batching defaults by free vs paid tier                        | api_plan §12                                                   | Set before selling paid support SLAs                                                                                                                                                            |
| P6  | Query / summarize cost: soft-warn vs hard-cap on free tier                          | api_plan §12                                                   | Soft-warn first                                                                                                                                                                                 |
| P7  | Query fields: always ephemeral vs optionally materialized                           | architecture formulas                                          | Ephemeral with optional materialization later                                                                                                                                                   |
| P8  | Personal multi-project pages: Company Personal folder vs Multi-project pages folder | architecture §14 #21                                           | **Company Personal folder (current assumption)**                                                                                                                                                |
| P9  | Two upstreams on Incoming changes (source project + root template)                  | architecture §14 #20                                           | **Yes, labeled by source (recommended)**                                                                                                                                                        |
| P10 | AMI permission model: per-action ACL vs reuse entity Edit                           | [all_app_actions.md](Documents/all_app_actions.md) Open        | Spec in api_plan Actions; prefer per-action ACL                                                                                                                                                 |
| P11 | Agent `help.*` when Agent panel is Hidden                                           | all_app_actions Open                                           | Product help yes; site-data tools no                                                                                                                                                            |
| P12 | Naming leftovers                                                                    | [rules_and_conventions.md](Documents/rules_and_conventions.md) | **Decided 2026-12-17.** Schema key for tables and fields is `api_name`. Field types are `link` / `multi_link`. Status/List records store private short `ListValue.code`; API maps long ↔ short. |

### Blocks later product phases (defer OK for Phase 1)

| #   | Question                                                                                     | Owner                                              | Phase                                                                                        |
| --- | -------------------------------------------------------------------------------------------- | -------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| L1  | Asset assembly: OpenUSD day one vs .blend linking first                                      | architecture §14 #6                                | 4                                                                                            |
| L2  | `shotgun_api3` compatibility shim depth in v1                                                | api_plan §12                                       | 1–7 (migration)                                                                              |
| L3  | GraphQL schedule                                                                             | api_plan §12                                       | After REST proven                                                                            |
| L4  | API deprecation SLA length                                                                   | api_plan §12                                       | Propose 12 mo stable / 3 mo preview                                                          |
| L8  | Payroll “roll your own” depth vs integrations-only for v1                                    | fundamentals, Phase 6                              | 6                                                                                            |
| L9  | Timecards as their own table (export)                                                        | Expectations fundamentals                          | 6                                                                                            |
| L10 | Wiki format (.md?) and air-gapped agent approach                                             | Expectations §14                                   | 7 / 9                                                                                        |
| L11 | Footage Charts defaults (work unit, apply writes dates and/or assignments, status→inventory) | Product_roadmap 5.1.1                              | 5                                                                                            |
| L12 | Community edition / open-sourcing client SDKs                                                | Deferred polish                                    | 9+                                                                                           |
| L14 | Companion mobile toolkit (Expo vs Flutter after fixture spike)                               | [mobile_plan.md](Documents/mobile_plan.md) §5, §11 | Before mobile app                                                                            |
| L15 | `TimecardLine` shape (presumed system table; not yet spiked)                                 | mobile_plan §2 / §12; Phase 6                      | 6                                                                                            |
| L16 | First shipped UI language after English (likely Japanese; then demand-led)                   | Product_roadmap §0.4.1 / §8.5                      | **Wait for a real market block.** Do **not** wait on i18n plumbing—that is Storybook **now** |

---

## Document map (product)

1. [Vision — product_master_plan.md](Documents/product_master_plan.md)
2. [Fundamentals — Expectations_Fundamentals.md](Documents/Expectations_Fundamentals.md)
3. [Architecture — architecture.md](Documents/architecture.md)
4. [Storybook work guide — storybook_work_guide.md](Documents/storybook_work_guide.md)
5. [API — api_plan.md](Documents/api_plan.md)
6. [Actions — all_app_actions.md](Documents/all_app_actions.md)
7. [Agents brain — App_Brains_and_Agents_plan.md](Documents/App_Brains_and_Agents_plan.md)
8. [Companion mobile — mobile_plan.md](Documents/mobile_plan.md)
9. [UI registry — design/registry.md](design/registry.md)
10. [Rules and conventions — rules_and_conventions.md](Documents/rules_and_conventions.md)
11. [Competition — competition_research.md](Documents/competition_research.md) (context)
12. **This file** — software build order
13. [Business_roadmap.md](Business_roadmap.md) — company / money / GTM

Agent coding rules: root [AGENTS.md](AGENTS.md). Index of both roadmaps: [roadmap.md](roadmap.md).

---

## Phase 0 — Engineering and design foundation

Stand up the delivery machine and design library so Phase 1 has somewhere to land. Legal, brand, marketing site, support SLAs, and commercial Stripe packaging: [Business_roadmap.md](Business_roadmap.md) Phase B0.

### 0.1 Cloud tenancy and ops foundation

- [ ] Multi-tenant hosted control plane (one company ≈ one site / URL)
- [ ] Per-company Postgres isolation strategy (schema or database) as decided in [architecture](Documents/architecture.md)
- [ ] S3-compatible object storage with cold tiers for archived projects
- [ ] Container images + Helm chart + Docker Compose (same artifacts for cloud and on-prem)
- [ ] CI/CD, preview environments, staging, production
- [ ] Observability: logs, metrics, traces, error tracking, per-tenant cost dashboards
- [ ] Backup, point-in-time recovery, restore drills
- [ ] Secrets management, certificate management
- [ ] Regional hosting plan (latency matters; Flow already offers EU hosting)

### 0.2 Security baseline (competitive with Flow’s “end-to-end security”)

- [ ] Keycloak (or equivalent) for OIDC / SAML / SSO
- [ ] Email + password with 2FA
- [ ] IP allowlisting
- [ ] Project isolation
- [ ] Encryption in transit and at rest
- [ ] Audit logging wired to the Event table from day one
- [ ] Vulnerability scanning and dependency updates
- [ ] Penetration test before first paying enterprise

### 0.3 Metering hooks (product side)

Required by [Business_model](Documents/Business_model.md). Commercial plans, invoices, and support-band SKUs: [Business_roadmap](Business_roadmap.md).

- [ ] Usage event pipeline: storage bytes, bandwidth, AI / agent tokens or minutes, optional compute
- [ ] Free-tier soft / hard quotas and clear upgrade prompts in the app (exact numbers from Business G5)
- [ ] Internal admin console: tenants, usage, support tier, flags

### 0.4 Design and product process

Guide: [storybook_work_guide.md](Documents/storybook_work_guide.md).

- [ ] Design tokens + Storybook library (`packages/ui`) with Approved / Proposed registry
- [ ] Prototype app shell in `apps/prototype` on `@sgp/mock-data`
- [ ] Icon + tooltip standard on every control
- [ ] Copy grammar pass on all shipped strings
- [ ] Product docs site skeleton (admin, artist, producer, TD / API)—parity with how Flow structures role guides
- [ ] Platform-spine screens Approved enough to wire a real API (nav, table page, detail, permissions)—see Storybook guide week-bands A–E

### 0.4.1 Internationalization plumbing (do in Storybook **now**)

**Decided:** Ship English first. Do **not** translate the UI out of the gate. Do **not** treat browser “Translate this page” as a product plan. **Do** make the design library language-ready while components are still being born—that timing _is_ critical. Retrofitting hundreds of hard-coded strings and glued sentences later is the expensive path. Full UI languages wait until a studio or region is actually blocked (L16; first candidate Japanese, because Flow already has it).

**Do in** `packages/ui` **/ Storybook as each Approved or Proposed component lands:**

- [ ] One string catalog (or equivalent) for chrome copy: buttons, menus, tooltips, empty states, errors, dialogs—no raw English literals scattered through components
- [ ] No glued sentences (`"Deleted " + n + " shots"`). Use ICU / message templates with placeholders so plurals and word order can change later
- [ ] Layouts tolerate longer labels (German / French run long); truncation + tooltips already help
- [ ] UTF-8 end to end; people names, shot codes, notes, and wiki text in any script must round-trip
- [ ] Stories stay English; the catalog is the readiness, not a second language yet

**Defer (not Storybook work now):** professional UI translations, RTL layout, per-language marketing sites, translated starter templates. Studio-authored table / field / status labels already live in whatever language the studio types—that is not product l10n.

---

## Phase 1 — Platform core (everything else sits on this)

**Detail docs:** [Expectations_Fundamentals.md](Documents/Expectations_Fundamentals.md), [architecture.md](Documents/architecture.md), [api_plan.md](Documents/api_plan.md), [all_app_actions.md](Documents/all_app_actions.md), [design/registry.md](design/registry.md).

Flow’s power is a configurable entity database with pages, permissions, and events. Our fundamentals demand the same spine, with stronger layered configuration and template branching. **Ship this before specialized creative tools.**

### 1.1 Tenancy, users, and company shell

- [ ] Company (one per URL; not client-customizable)
- [ ] People, groups, invitations, project membership
- [ ] Login, sessions, basic profile
- [ ] Theme picker (shipped themes + light/dark per user); theme designer deferred to Phase 8
- [ ] Person locale preferences: preferred language (English only at first), timezone, date / number / currency display defaults—wired to the string catalog from §0.4.1 so a later language is a data pack, not a rewrite

### 1.2 Schema engine (tables and fields as data)

- [ ] Metadata catalog: tables, fields, links, status values, departments, pipeline steps
- [ ] System tables, all Company-owned (Projects, People, Teams, Permissions, Templates, Events, Assets, Shots, Sequences, Tasks, Versions, Notes, …). A project-based table has the system `project` field.
- [ ] Client-created custom tables, Company-owned. A project uses any Company table with no enable step, and sees records through configured views.
- [ ] Real Postgres DDL generation for new tables/fields (normalized, not a blob store)
- [ ] Self-indexing: the platform adds indexes for filters it sees used often, including Event actor and `created_by` / `updated_by` (see [architecture.md](Documents/architecture.md) §4.3.1)
- [ ] Self-metering: record query and page-load time; when a load is unacceptable, index, narrow, page, or materialize it; if it stays unacceptable, file an issue with HQ
- [ ] Field types: text, number, currency, percent, date, duration, checkbox, list, status (long / short / icon), link, multi_link, person, media, file/publish, URL, color, calculated, summary, query
- [ ] Bidirectional relationship visibility (link on either side)
- [ ] Configurable multi_link field (Notes / Issues / Timecards can target different table sets per project)
- [ ] Table traits: `has_tasks`, `has_steps`, `has_departments`, threaded, `has_timecards`
- [ ] System fields on every table: ID, created/updated timestamps and users, lock
- [ ] Record lock (user lock) and system lock (cannot unlock after payroll / similar)

### 1.3 Layered configuration

- [ ] Field configuration (labels, values, defaults, required, new fields) is a Company permission. A project configures display: pages, views, columns, grouping, and sort. Permissions still restrict what a person may see and edit.
- [ ] One Status field and one Company list of values. A project view chooses which values it shows.
- [ ] Hide/show fields without deleting data
- [ ] Schema API that returns effective config to every client (web, desktop, scripts, AI)

### 1.4 Templates as projects (git-like branches)

- [ ] Templates live as projects under Company > Templates
- [ ] Create project from template or from existing project
- [ ] Configuration versioning; production data never copies with config
- [ ] Queued incoming template changes; accept one change at a time
- [ ] Contribute project config changes back to template selectively
- [ ] Starter template shells: Film, Animation, Episodic, Games, Design, Manga, Live Action, Stop Motion, VR, VFX (content filled as platform matures)

### 1.5 Query engine and Event table

Primary detail: [api_plan.md](Documents/api_plan.md) (Events deep dive), [architecture.md](Documents/architecture.md) §4.8.

- [ ] Shotgun-style find: filters (including through links), fields, sort, group, summaries, pagination
- [ ] Calculated / summary / query fields compiled to SQL; available via API (not client-only)
- [ ] Query field results: count, summary, list of records, or one record by an order (the latest); one-record results act as a link and expose the record's fields, including media
- [ ] Event table: every create/update/delete and config change, same transaction, immutable system fields, strictly increasing IDs. The table is a system table. Nobody can create or delete an event. System Event fields stay read-only to everyone, including admins. A Company admin can add custom Event fields, and only those custom fields can be updated.
- [ ] Event payload shape: field-level old/new, actor (user / API key / assistant-on-behalf-of), correlation/session id, config vs record types
- [ ] Ordering guarantee for consumers: monotonic per-company event ids (no Flow gap / out-of-order copy)
- [ ] Events browsable as a normal table; cursor API (`after_id` + filters); signed webhooks with delivery log
- [ ] Webhook filter **enforcement** (reject what we will not honor); delivery health / throttle visibility; redeliver API
- [ ] Realtime UI updates from the event stream
- [ ] Event retention / export / archive (billable storage); export-then-delete with **gap markers** so integrations see intentional gaps. Open: deleting a hosted range conflicts with the 2026-12-16 rule that nobody can delete an event.
- [ ] Person Activity and other person-scoped Event queries use the self-indexing path, so a person's activity stays a lookup as the Event table grows
- [ ] Built-in automations MVP shares the same Event stream (rule-builder depth can deepen in §8.3)

### 1.6 Permissions

Plan: [permissions_model.plan.md](Documents/permissions_model.plan.md).

Decided 2026-12-15: [Position 7](Documents/project_based_only_or_allow_multi.md). Company owns every table, field, and record. Project permissions govern records of tables that have `project`. Schema and field configuration are Company permissions. Projects configure display and CRUD on their records.

- [ ] Permission roles (Admin, Manager, Artist, Vendor baselines — Flow parity — plus Accounting, Executive, Funder, External Reviewer as needed)
- [ ] Entity permissions: see / create / retire / edit
- [ ] Field permissions: see / edit (hide budget fields from artists, etc.)
- [ ] App / module permissions
- [ ] Advanced permissions: see all projects, save shared pages, edit nav, follow, lock/unlock, etc.
- [ ] Hard platform rules clients cannot disable (e.g. no self-approval)
- [ ] Role compare side-by-side (Flow recently shipped this; we should too)
- [ ] **Near term:** Company permission checkbox **Grant read-only access to all projects**. When on, each newly created project automatically gives that person a read-only project role. A Company Admin may remove that person from a project afterward; the checkbox only adds them by default on create.
- [ ] **Near term:** Creating a project lists who will receive that automatic read-only access, so there are no secrets. If a project must keep someone out, they ask a Company Admin to remove that person's project permission.
- [ ] **Near term:** Pages that omit records the viewer cannot see say so in the page summary, for example "Shots — 131 shots, grouped by Sequence. Excludes 15 restricted Shots."

### 1.7 Navigation and Saved Pages

- [ ] Left nav tree from Company > Projects hierarchy
- [ ] Saved Pages with query/filter/grouping; auto-place at company vs project level from query scope
- [ ] Nav folders that only accept pages of the same hierarchy level
- [ ] Personal vs shared pages
- [ ] Page settings: filters, columns, sorts, groupings, conditional formats

### 1.8 Page views (UI staples)

- [ ] **Table** view (dense grid, one table)
- [ ] **Card** view (collapsible widgets; configurable collapsed/expanded fields)
- [ ] **Thumbnail** view
- [ ] **Kanban** view (columns by status or other eligible fields; horizontal scroll when many columns)
- [ ] **Dashboard** view (row/column layout + widget library: pie, bar, histogram, heat map, etc.)
- [ ] View switcher with state tooltips
- [ ] Grouping, summaries (sum / avg / count), per-stage query fields
- [ ] Conditional formatting (ordered rules; page-local or project-wide)
- [ ] Nested / linked fields in columns and filters
- [ ] Copy / paste / export CSV / delete selection
- [ ] Selected-record count and grid footer affordances

### 1.9 Detail pages

- [ ] Standard record detail (header fields, tabs, activity)
- [ ] Threaded detail (Notes, Issues — Gmail-like)
- [ ] Has-tasks detail (Tasks tab, Gantt tab)
- [ ] User-editable tabs and show/hide fields in header
- [ ] Follow / unfollow records (configurable which tables)

### 1.10 Tasks, pipelines, and scheduling (core)

Baseline scheduling every production needs. Enhanced **Footage Charts** (inventory-aware, staffing- and productivity-driven plans) land in Phase 5.1 on top of this.

- [ ] Tasks and sub-tasks (parent task link)
- [ ] Pipeline steps and optional departments
- [ ] Assignments to people / groups
- [ ] To-do checklists on tasks/sub-tasks with open-item rollup
- [ ] Task dependencies (FS / SS / FF / SF)
- [ ] Gantt view (resize, link, update feedback)
- [ ] My Tasks page
- [ ] Basic resource / workload views (full Resource Planning and Footage Charts in Phase 5)

### 1.11 Notes, inbox, and notifications (core)

- [ ] Notes as threaded, email-like records with statuses
- [ ] multi_link field configurable per project
- [ ] Inbox: read/unread, smart folders, labels
- [ ] Subscriptions and email delivery; group email controls
- [ ] Notification preference center

### 1.12 Public API and SDK

Primary detail: [api_plan.md](Documents/api_plan.md), [all_app_actions.md](Documents/all_app_actions.md).

- [ ] Versioned REST + OpenAPI (CRUD, search, schema, uploads)
- [ ] Event cursor API + webhook CRUD / deliveries / health (not only “events” buried in OpenAPI)
- [ ] Python SDK (primary for pipeline TDs), including `events.since` / familiar find/batch
- [ ] Generated TypeScript client for the web app
- [ ] API keys as named integrations with their own Permission roles
- [ ] Batch create/update/delete
- [ ] Thumbnail and file upload / local-path link patterns (Flow parity)

---

## Phase 2 — Production entity pack and first templates

Stand up the entities studios expect from Flow’s schema, then prove the platform by authoring real templates in-product (Nephi builds templates _with_ the product).

### 2.1 Standard production entities (Flow schema parity)

- [ ] Project, Sequence, Shot, Asset (project assets; a company library is something a studio can build)
- [ ] Episode / Season (episodic TV)
- [ ] Level / Game entities where needed for games template
- [ ] Task, Step (pipeline step), Department / Phase
- [ ] Version (iteration submitted for review)
- [ ] Note, Playlist, Cut / Cut Item (editorial context)
- [ ] Delivery, Ticket / Issue
- [ ] TimeLog / Timecard (basic logging first; full payroll rules in Phase 6)
- [ ] Publish / dependency metadata for “latest approved” tracking
- [ ] People / HumanUser fields studios rely on (department, supervisor, etc.)

### 2.2 First usable templates with dummy data

- [ ] 3D / Animation feature
- [ ] Episodic TV
- [ ] Games
- [ ] Live action / VFX vendor
- [ ] Design / automotive-style tracking (Flow markets this)
- [ ] Minimal indie film template (fewest tables that still feel real)

### 2.3 Admin site configuration (Flow Admin parity)

- [ ] Site preferences / project tracking settings
- [ ] Fields admin page (field code vs display name)
- [ ] Enable/disable entities per project
- [ ] Default page layouts and create forms
- [ ] **Action menu items (AMI / Actions)** — definitions as data (API CRUD): title, table(s), HTTP URL and/or desktop protocol, order, folder, selection required, permission/project scope, secret ([api_plan](Documents/api_plan.md); [all_app_actions](Documents/all_app_actions.md))
- [ ] Invoke from right-click / selection; emit `action.invoked` Event; light-payload or full payload pattern
- [ ] Desktop protocol handler via desktop agent (Phase 4 wires local handler; Phase 2 ships definition + HTTP invoke)
- [ ] Poll or realtime refresh of calling page after action mutates data

---

## Phase 3 — Review and media collaboration

Competitive core of Flow + RV: track work is incomplete without reviewing it.

**Two review bars (decided).** Frame.io is the bar for easy external review: a link, a browser or phone, frame-accurate comments, no workstation or install. RV / Open RV is the bar for picture-critical review: sequences, color, high-resolution media, screening-room sessions. Our browser player aims at Frame.io-ish shareability. Open RV covers the high end. Do not try to make the browser player replace RV, or RV replace a shareable client link.

### 3.1 Versions, playlists, and media ingest

- [ ] Version create from upload or pipeline publish
- [ ] **Must-have: local media storage.** Clients can store their media locally.
- [ ] SG2 also lets clients store media in the cloud, in many sizes and formats.
- [ ] Proxy generation (FFmpeg workers), thumbnails, color management hooks (OCIO)
- [ ] Playlists for dailies
- [ ] Cuts and reviewing in context of a cut (Flow Review workflows)
- [ ] Client Review Site (external reviewer permissions, no full site access)

### 3.2 Playback and markup

- [ ] Browser player (WebCodecs / frame-indexed proxies, canvas overlays), aiming at Frame.io-ish shareability: a link, a browser or phone, frame-accurate comments, no install
- [ ] Frame-accurate stop, draw, shapes, text annotations
- [ ] Attach note to frame / version / task / shot
- [ ] Version compare
- [ ] Open RV (or compatible) desktop review path for high-end sessions: picture-critical sequences, color, and screening-room review
- [ ] Play button on any media field (display option per view); per-field playback options from a studio list, one default; click plays the default, right-click or Options lists the rest (HTML5, RV, cineSync, QuickTime, …)
- [ ] "Play the latest" on any table through a one-record query field (Shot: Latest version), never coded to Shot
- [ ] Approval as a permissioned action (not a free status flip); no self-approval

### 3.3 Sandbox vs submit

- [ ] Private working files until artist submits
- [ ] Submit creates Version + event; producers see submitted work only
- [ ] Activity stream on the entity

---

## Phase 4 — Desktop agent, Toolkit-class pipeline, DCC integrations

Flow’s Toolkit / Desktop layer is how studios keep disk and DCC tools honest. Architecture calls for a Tauri desktop agent + Python DCC add-ons.

### 4.1 Desktop agent

- [ ] Sign-in once, stay signed in
- [ ] Storage roots / path mapping per OS
- [ ] Local file cache and sync against object storage or studio NAS
- [ ] Launch DCC with shot/task context
- [ ] “Open shot” resolves latest approved publishes into the session

### 4.2 Pipeline toolkit

- [ ] Filesystem templates / naming
- [ ] Publish tools writing Versions / Publishes into SGPipeline
- [ ] Work-area vs publish-area conventions
- [ ] Studio-writable apps / hooks (Python) without forking the core

### 4.3 DCC integrations (order of attack)

- [ ] Blender (first; indie + OSS path)
- [ ] Maya
- [ ] Houdini
- [ ] Unreal Engine
- [ ] 3ds Max / Nuke / others as demand warrants
- [ ] OpenUSD / OpenAssetIO / OpenTimelineIO interchange where it reduces glue code

### 4.4 Shot manifest / data truth

- [ ] Per-shot required publishes (model, rig, prop, matte, anim, texture, vfx, lighting, comp)
- [ ] Latest approved / latest submitted / in progress
- [ ] Missing-dependency diagnostics (feeds AI assistant later)

---

## Phase 5 — Production management depth

Flow sells “pulse on tasks, budgets, timelines,” Resource Planning, Production Insights, and AI Generative Scheduling. Fundamentals require artist-centric _and_ producer/executive-grade tools on the same data—including Footage Charts–class scheduling ([Expectations_Fundamentals](Documents/Expectations_Fundamentals.md)) that major animation studios still run by hand or in bespoke tools.

### 5.1 Scheduling and resources (beyond core Gantt)

- [ ] Richer Gantt + calendar
- [ ] Resource Planning views: capacity, workload, balance, export
- [ ] Soft warnings / ripple from dependency date changes (schedulers decide; platform never auto-moves dates without an explicit plan action)
- [ ] AI-assisted / generative scheduling scenarios (competitive with Flow Generative Scheduling)—after solid manual planning and Footage Charts work

### 5.1.1 Footage Charts (enhanced scheduling)

Studio-grade planning charts in the Disney / Pixar / Illumination tradition: a time-phased plan where each pipeline step’s throughput depends on **staffing**, **assumed productivity**, and **inventory** arriving from upstream steps. Idle people with nothing to work on is a first-class failure mode the chart must make visible and preventable.

**What “inventory” means here.** Units waiting at a step that are ready to start (shots, assets, feet/frames, or other countable work). A step with staff but empty inventory starves; a step with inventory but no staff piles up. The chart models both.

- [ ] **Footage Chart as a first-class plan object** (not just a report): scoped to a project (or episode / sequence slice), versioned, comparable side-by-side
- [ ] **Work unit** configurable per plan: feet, frames, shots, assets, or a custom count—so feature, episodic, games, and design templates all fit
- [ ] **Step graph with inventory edges:** each step consumes inventory produced by one or more upstream steps (and optional non-pipeline gates, e.g. editorial lock)
- [ ] **Staffing assumptions over time:** headcount (or FTE) per step / department by week (or day), including ramps, holidays, and known downs
- [ ] **Productivity assumptions:** expected output per person per period at that step (e.g. feet/week, shots/week), editable per plan
- [ ] **Production-profile presets:** series / episodic defaults assume higher throughput; feature / high-budget defaults assume lower productivity and higher quality bar—both overrideable; templates can ship sensible starting rates
- [ ] **Forward simulation:** given staffing + productivity + starting inventory + upstream completion curve, project inventory, completions, and staffing utilization week by week
- [ ] **Starvation and pile-up signals:** highlight periods where inventory → 0 while staff > 0 (idle), or inventory grows while staff is flat (bottleneck); drill into which upstream step is the constraint
- [ ] **Target end dates and “what if”:** change staffing or rates and see slip / pull-in; save scenarios (e.g. “+4 lighters in Q3”) without mutating the live task schedule until a producer applies a chosen plan
- [ ] **Bridge to live production:** chart assumptions vs actuals (completed units, real inventory by step status, actual timecard effort); variance views for producers
- [ ] **Optional apply-to-schedule:** push a chosen scenario into task date ranges / assignments as an explicit action (never silent), respecting the Phase 1 rule that dependency violations stay visible for humans to resolve
- [ ] **Permissions:** producers / production managers edit plans; artists see only what Permission roles allow (often none of the assumption rates)
- [ ] **API + Events:** create/update plans and scenarios via API; assumption and apply actions emit events for downstream tools
- [ ] **Export:** chart grids and curves to XLSX / PDF for exec and funder packs

This is a deliberate differentiator versus Flow’s Resource Planning and Generative Scheduling: those balance people against tasks; Footage Charts optimize the **flow of inventory through a dependent pipeline** under explicit staffing and productivity assumptions.

### 5.2 Bids, budgets, actuals

- [ ] Budget fields (dollars, hours, weeks) permission-gated
- [ ] Bids and sub-bids with rollups / markup
- [ ] Actuals from timecards
- [ ] Progress reports by sequence / shot / step
- [ ] Sandbox vs submitted vs approved vs rendering visibility for producers

### 5.3 Reporting and insights

- [ ] Production Insights–class saved reports and dashboard packs
- [ ] PDF / XLSX / CSV exports
- [ ] Executive and funder read-only views
- [ ] Status summary rules (e.g. exclude statuses from rollups)

---

## Phase 6 — Timecards, payroll, and Finance module

Fundamentals §§23–27: top-of-class time + a firewalled Finance module. This is a major differentiator vs Flow’s lighter TimeLog.

### 6.1 Timecards

- [ ] Timecard entity + graphical interactive UI (and classic table flip)
- [ ] Log against tasks and approved non-task activities (sick, vacation, …)
- [ ] Smart pre-fill from app activity; manager/salary allocation inference
- [ ] Union / contract rule engine (breaks, turnaround, OT 1.5× / 2×, holiday OT, weekly caps, multi-union projects)
- [ ] Violation flagging
- [ ] Approve → user lock; payroll processed → system lock
- [ ] Payroll-period console: missing cards, deadlines, critical alerts
- [ ] Export for period; integrations with Intuit, ADP, and other payroll processors
- [ ] Optional in-app payroll tools for studios that roll their own (not an ADP replacement service)

### 6.2 Finance module

- [ ] Enable/disable per company
- [ ] Separate left nav / view toggle from user menu
- [ ] Finance can see Production tables; Production cannot see Finance tables (hard firewall)
- [ ] Finance may add fields onto Production tables without leaking Finance-only data
- [ ] General ledger, pay rates, benefits, HR-sensitive records
- [ ] Payroll processing workflows living only in Finance

---

## Phase 7 — AI collaboration path (indie differentiator)

Master plan: platform first, then story → world → visualize → artist pipeline. AI drafts; humans approve.

**Brains & agents (summary).** Target: an in-app agent as good as Cursor. Quality comes from a **frontier model**, a **multi-step harness**, a **few general tools** over the one public API, and **ground-truth verification** (dry run, diff, read-back), with drafts and Event-backed undo so users trust it to act. Knowledge (docs, company/project wikis) is one ACL-filtered tool, not the core. **Evals first:** a benchmark of real tasks graded by final state gates every stage. No foundation model trained on customer data. BYOA (Claude, Cursor, etc.) uses the **same** tools via API and optional MCP. Full plan: [App_Brains_and_Agents_plan.md](Documents/App_Brains_and_Agents_plan.md).

### 7.1 In-app assistant and shared brain

- [ ] Shared knowledge base: product docs, action catalog, schema intros, company/project wikis (ACL-scoped retrieval)
- [ ] Free built-in agent (hosted model + retrieval + tools) as the default “expert on the app”
- [ ] Site-data Q&A under permissions (Flow Autodesk Assistant parity)
- [ ] Propose formulas / filters / page setups from plain language
- [ ] Tool access over the same public API; optional MCP wrapper for IDE agents
- [ ] BYOA: same knowledge + tools jumpstart Claude / Cursor / customer agents (no second brain)
- [ ] Company switch: hosted models vs local models vs “no data leaves the building”
- [ ] Metered agent usage ([Business_model](Documents/Business_model.md)); quotas for free tier
- [ ] Feedback → docs / retrieval / evals loop (aggregated, not raw cross-tenant training)

### 7.2 Template Builder agent

- [ ] Company > Template Builder with Cursor-style side panel interview
- [ ] Flowchart (optional) → full template project with dummy data
- [ ] Draft / iterate / promote into official Templates
- [ ] Feature-request escape hatch when a workflow cannot be modeled yet

### 7.3 Script and story tools

- [ ] Collaborative script (CRDT) as upstream truth
- [ ] AI-assisted drafting and revision; human authority retained
- [ ] Breakdown into sequences / shots / assets

### 7.4 World bible and visualization

- [ ] Characters, sets, props, rules, tone as structured records
- [ ] 2D / 3D visualization assists (hosted + optional ComfyUI on-prem)
- [ ] Hand-off into Blender / DCC via desktop agent

### 7.5 Migration Assistant agent

- [ ] Interview + schema / API mapping from incumbent (especially Flow/ShotGrid)
- [ ] Migrate + control-number QA
- [ ] Parallel run: SGPipeline as slave receiving live updates, then cutover to master
- [ ] Optional keep-old-as-slave mode

---

## Phase 8 — Themes, polish, and studio-grade customization

### 8.1 Themes

- [ ] Multiple shipped themes (artist-dark / producer-light families)
- [ ] Per-user theme + light/dark toggle
- [ ] Company theme designer (fork a shipped theme or blank slate)

### 8.2 UX depth (Flow “what’s new” class)

- [ ] Copy/paste page filters across same-type pages
- [ ] Key-field emphasis in Fields widgets
- [ ] Relative vs absolute date display
- [ ] Renamed column headers retain original-name tooltip
- [ ] Rich text in review notes
- [ ] Nested linked fields in calculated fields (deeper than one hop as needed)

### 8.3 Automations

Webhook/cursor MVP ships in Phase 1 (§1.5 / §1.12). This section is rule-builder depth on the **same** Event stream—not a second bus. See [api_plan.md](Documents/api_plan.md) Events deep dive.

- [ ] Built-in “when X then Y” rules on the Event stream (UI + API)
- [ ] Retire / restore records; soft-delete policies
- [ ] Cross-project pages and global search

### 8.4 Companion mobile

Detail: [mobile_plan.md](Documents/mobile_plan.md). Clear the [before-any-mobile-app checklist](Documents/mobile_plan.md#11-before-any-mobile-app-is-built-checklist) first. Toolkit is a recommendation only until the fixture spike is logged (L14).

- [ ] Notes-capable companion after API + Notes, including annotated stills
- [ ] Table-agnostic playback with markup overlay tied to Notes / Replies (with Phase 3 review media)
- [ ] Tasks on the system `Task` table
- [ ] Timecards and Timecard lines with server-computed day / week totals (with Phase 6; L15)
- [ ] Schema-driven screens for non-system tables
- [ ] Phase-two security options that pass the experience test
- [ ] Expand toward near-parity; store listing / enterprise MDM later

### 8.5 UI localization (only when demand is real)

Depends on §0.4.1 catalog discipline. Do not start here during prototype or first production milestone.

- [ ] First shipped UI language after English when a market is blocked (likely **Japanese**; Flow already offers it)
- [ ] Translation workflow + QA for chrome strings; API codes stay stable (`shot`, `status`); display labels may translate
- [ ] Optional later: French, Spanish, Simplified Chinese, Korean—demand-led, not a world map
- [ ] In-app agent may help a person _read_ a note or wiki in their language; that does not replace a proper UI pack
- [ ] Browser translate remains a personal fallback, never a supported studio workflow

---

## Phase 9 — Deployment modes (product packaging)

Commercial packaging, SLAs, and payouts: [Business_roadmap.md](Business_roadmap.md). This phase is the **software** that makes each mode real.

### 9.1 Multi-tenant SaaS (default)

- [ ] Self-serve signup
- [ ] Quotas and metering UI in the app
- [ ] Soft delete / export / leave

### 9.2 Single-tenant hosted

- [ ] Dedicated stack / database
- [ ] Custom domain support

### 9.3 Local / air-gapped install

- [ ] Same containers as cloud
- [ ] Installer / Compose / Helm docs
- [ ] Local identity (Keycloak) and local object storage
- [ ] Local or air-gapped AI options
- [ ] License / update channel for on-prem

---

## Phase 10 — Render, delivery, and late pipeline

### 10.1 Render dispatch

- [ ] Flamenco default integration
- [ ] Bring-your-own farm adapters (OpenCue, Deadline, cloud GPU)
- [ ] Dispatch only after approved-final (principle from master plan)

### 10.2 Delivery and archival

- [ ] Delivery entity workflows
- [ ] Project archive to cold storage (events included)
- [ ] Client delivery packages and watermarks as needed

---

## Cross-cutting checklist (every phase)

Keep these true continuously; they are not a separate phase.

| Concern                     | Requirement                                                                                                                                                                                                                                                                                    |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Platform over hard-coding   | New workflow = tables, fields, pages, permissions, events—not a one-off screen                                                                                                                                                                                                                 |
| One public API              | UI, desktop, DCC, AI, and client scripts share endpoints and permissions                                                                                                                                                                                                                       |
| Input validation            | Every input is checked in the client and again on the server. The server is the authority. A bad value is refused with the field and the reason. The client check shows that reason and does not replace the server check. The same rule applies to the UI, the API, desktop, DCC, and agents. |
| Design library              | Only Approved components; propose missing ones in registry + Storybook                                                                                                                                                                                                                         |
| Tooltips                    | Every icon states purpose and current state; disabled controls say why                                                                                                                                                                                                                         |
| i18n plumbing               | New chrome copy goes through the string catalog (§0.4.1); no glued sentences; UTF-8 and locale-aware dates/numbers. Ship English until L16                                                                                                                                                     |
| Metering                    | Billable resources emit usage events before the feature leaves preview                                                                                                                                                                                                                         |
| Events                      | If the change happened, the event exists (same transaction)                                                                                                                                                                                                                                    |
| Permissions                 | Field-level secrecy for money and HR; Finance firewall when that module exists                                                                                                                                                                                                                 |
| Accessibility & performance | Dense tables and media review must stay fast on modest hardware                                                                                                                                                                                                                                |
| Docs                        | Ship admin + artist + TD docs with each user-visible capability                                                                                                                                                                                                                                |

---

## Suggested near-term sequence (first ~18 months)

Software cut only. Parallel business work: [Business_roadmap.md](Business_roadmap.md).

1. **Now:** Storybook / prototype on the platform spine ([storybook_work_guide.md](Documents/storybook_work_guide.md)) + Phase 0 design items (i18n plumbing §0.4.1). English UI only; translations wait (L16 / §8.5). Real API/app when that spine is Approved enough—Storybook continues for all later UI.
2. **First production milestone:** Phase 1 complete enough to create a company, a template, a project, Shots/Assets/Tasks, Saved Pages (table/card/dashboard), Notes inbox, Events, and Python API.
3. **Second milestone:** Phase 2 templates + Phase 3 browser review (Versions, playlists, markup, approve).
4. **Third milestone:** Phase 4 Blender bridge + desktop agent + publish/submit.
5. **Fourth milestone:** Phase 5 producer views (budgets, resource planning, Footage Charts MVP, reports) + Phase 6 timecards MVP.
6. **Then:** Shared brain + free in-app agent + BYOA/MCP (Phase 7.1; [App_Brains_and_Agents_plan.md](Documents/App_Brains_and_Agents_plan.md)), Template Builder + Migration Assistant (rest of Phase 7), Finance module depth, on-prem packaging (Phase 9), generative scheduling on top of Footage Charts, and render farm (Phases 5.1 / 10).

---

## Competitive coverage map (Flow Help Center → our phases)

| Flow Help area                                                    | Our phase                            |
| ----------------------------------------------------------------- | ------------------------------------ |
| Getting started / film, TV, games, automotive                     | 2 (templates), 7 (Template Builder)  |
| Entities, pages, filters, detail pages                            | 1                                    |
| Permissions, site config, user management                         | 1                                    |
| Tasks, pipeline steps, scheduling                                 | 1.10, 5                              |
| Resource Planning                                                 | 5.1                                  |
| _(no Flow equivalent)_ Footage Charts / inventory-flow scheduling | **5.1.1**                            |
| Production Insights / reporting                                   | 5.3                                  |
| Review, RV, Client Review Site, cuts                              | 3                                    |
| Media / versions / playlists                                      | 3                                    |
| Time logs                                                         | 1 (basic), 6 (full)                  |
| Toolkit / integrations / Maya / Unreal                            | 4                                    |
| REST / Python API / events / webhooks / AMI                       | 1.5, 1.12, 2.3; contract in api_plan |
| SSO, 2FA, IP allowlist, project isolation                         | 0.2                                  |
| Generative Scheduling / Autodesk Assistant                        | 5.1, 7.1                             |
| What’s New polish                                                 | 8.2                                  |

**We deliberately go beyond Flow in:** usage-based unlimited-users pricing, **Footage Charts** (inventory-aware pipeline scheduling with staffing and productivity assumptions), shared app brain + free in-app agent + BYOA jumpstart, Template Builder agent, Migration Assistant, Finance firewall module, union-aware timecards/payroll, company theme designer, and the indie script-to-screen AI path.

---

## Deferred product polish

Non-blocking notes; tracked in the **Unresolved product questions** gate above with owners. Do not duplicate long debate here—update the gate when you decide.

---

## Related docs

See **Document map** above. Business tracker: [Business_roadmap.md](Business_roadmap.md). Index: [roadmap.md](roadmap.md). All planning narratives: [`Documents/`](Documents/). UI: [`design/registry.md`](design/registry.md). Agents: [`AGENTS.md`](AGENTS.md).
