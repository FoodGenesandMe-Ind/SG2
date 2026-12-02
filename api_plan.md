---
name: API plan
overview: "Deep analysis of Autodesk Shotgun / ShotGrid / Flow Production Tracking APIs, a full parity checklist, and a one-up plan driven by documented gaps and real user feedback."
todos:
  - id: parity-matrix
    content: Maintain Flow parity matrix as REST/Python surfaces evolve
    status: pending
  - id: one-up-specs
    content: Spec the one-up surfaces (query fields, pages, permissions, events cursor, GraphQL-ready OpenAPI)
    status: pending
  - id: sdk-shape
    content: Lock Python SDK method names for TD familiarity with Shotgun API3
    status: pending
isProject: false
---

# API plan

Living document at the repo root. Companions: [Expectations_Fundamentals.md](Expectations_Fundamentals.md) (product requirements the API must serve), [architecture.md](architecture.md) (stack and Event/query decisions), [roadmap.md](roadmap.md) (§1.12 Public API and SDK), [product_master_plan.md](product_master_plan.md) (vision). Where this plan and the fundamentals overlap, the fundamentals win on *what* the product does; this plan wins on *how the public API exposes it*.

Working product name: **SGPipeline**. The API is the product surface that pipeline TDs, DCC tools, the web app, the desktop agent, MCP agents, and client automations all share. There is no private UI-only API.

**Thesis.** Autodesk Flow Production Tracking (formerly Shotgun / ShotGrid) proved that a CRUD + filter + schema + events spine is enough for studios to build decades of tooling. We do everything that spine can do. Then we close the gaps Autodesk documented as “you can’t do this with the API,” fix the traps independent probes keep finding, and ship the capabilities production managers and artists keep asking for in community threads.

## Document outline

1. **Sources** — official docs and community feedback used for this analysis
2. **Flow API surface inventory** — Python API3, REST v1.1, webhooks, Toolkit-adjacent jobs
3. **Documented gaps** — what Autodesk says you cannot do
4. **Behavioral traps** — silent failures and sharp edges TDs hit in production
5. **User wishlist** — Reddit / community synthesis
6. **SGPipeline API principles** — one public API, permissions in SQL, schema as data
7. **Parity matrix** — Flow capability → our answer
8. **One-ups** — where we deliberately beat them
9. **Surface design** — REST, Python SDK, OpenAPI, events, uploads, MCP
10. **Migration and familiarity** — Shotgun-shaped SDK without locking ourselves to their bugs
11. **Phased delivery** — tied to roadmap
12. **Open** — unresolved decisions

---

## 1. Sources

### Official Autodesk / ShotGrid developer docs (primary)

| Surface | What it covers | Reference |
| --- | --- | --- |
| Python API3 (`shotgun_api3`) | Auth, CRUD, batch, summarize, text search, notes, follow, schema CRUD, uploads, work schedule, preferences, activity stream, filter syntax, data types, event types | [python-api](https://developers.shotgridsoftware.com/python-api/), [reference](https://developers.shotgridsoftware.com/python-api/reference.html) |
| REST API v1 / v1.1 | OAuth2, entity CRUD, search, summarize, text search, relationships, note threads, activity, follows, uploads (incl. multipart), schema, hierarchy, preferences, webhooks, deliveries, OpenAPI export | [rest-api](https://developers.shotgridsoftware.com/rest-api/) |
| API Overview | Script keys, PATs, AMIs, event daemon, **explicit “things you can’t do with the API”** | [API Overview](https://developers.shotgridsoftware.com/b6636515/) |
| Webhooks | Lifecycle + custom events, filtering, signatures, throttling, deliveries, batching | [Webhooks](https://developers.shotgridsoftware.com/3d448f5e/) |
| Toolkit / publish path | Templates, context fields, path resolve, next-version via `summarize` | [Toolkit overview](https://developers.shotgridsoftware.com/e95205a8/), [publish path](https://developers.shotgridsoftware.com/836446f3/) |
| Developer Help Center | Integrations, Toolkit, troubleshooting entry | [SGDEV Help](https://help.autodesk.com/view/SGDEV/ENU/) |

### Independent behavioral probes

- [sg-groundtruth findings](https://sg-groundtruth.vercel.app/findings) — empirical REST quirks: silent no-ops, pagination forever-`next`, webhook filters accepted but ignored, page/permission traps, dotted multi-entity read holes.

### User feedback (wishlist / pain)

- r/vfx: [“used to work on shotgrid – curious what sucks for you”](https://www.reddit.com/r/vfx/comments/1m7ik5c/used_to_work_on_shotgrid_curious_what_sucks_for/) (Jul 2025) — artists vs producers, API slowness, regional latency, noise.
- ShotGrid community: [Low Hanging Fruit](https://community.shotgridsoftware.com/t/low-hanging-fruit/20084) (May 2025) — production managers: query fields in filters/reports, rollups, scheduling gaps, timelog missing reports, bulk ops.
- ShotGrid community: [Webhook Rate Limiting](https://community.shotgridsoftware.com/t/webhook-rate-limiting/13543) — opaque throttling, no admin visibility when delivery is quarantined.
- Autodesk support article on pages failing from complex query fields / bad filters — query fields are powerful but fragile and **not API-manageable**.

Nephi’s industry context (master plan): Autodesk cut specialized support; studios want Shotgun-era reliability and service. The API plan treats **debuggability, honesty of errors, and supportability** as product features, not afterthoughts.

---

## 2. Flow API surface inventory

Everything below is something studios already build against. SGPipeline must cover the *job*, even when method names or URLs differ.

### 2.1 Authentication and identity

| Flow capability | Notes |
| --- | --- |
| Script name + API key | `client_credentials` on REST; named Script entity |
| User login + password (+ PAT on modern sites) | `password` grant; PATs required for Identity |
| Session token | `session_token` grant; desktop / launcher flows |
| Refresh tokens | ~24h refresh on REST |
| `sudo_as_login` | Impersonation for support / elevated scripts |
| Session UUID | Correlate batches of API calls in the event log |
| Permissions follow the authenticated principal | Script vs human vs sudo change what you can see |

**Our parity:** OIDC / SAML via IdP (architecture), named API keys as first-class integrations with their own permission sets, user tokens, optional sudo with audit, session correlation IDs on every write.

### 2.2 CRUD and query (the spine)

Python methods / REST equivalents:

| Job | Python API3 | REST (v1.1) |
| --- | --- | --- |
| Create | `create` | `POST /entity/{type}` |
| Read many | `find` | `GET /entity/{type}`, `POST …/_search` |
| Read one | `find_one` | `GET /entity/{type}/{id}` |
| Update | `update` | `PUT /entity/{type}/{id}` |
| Soft delete | `delete` | `DELETE /entity/{type}/{id}` |
| Revive | `revive` | revive endpoint |
| Batch | `batch` | batch execute |
| Summarize / group | `summarize` | summarize endpoint |
| Global text search | `text_search` | search text entries |
| Related records | filters + deep fields | relationship read |
| Multi-entity field update | update with add/remove semantics | documented multi-entity update rules |
| Project last accessed | `update_project_last_accessed` | matching endpoint |

**Filter system (must match power):** basic `[field, op, value]`, nested `and`/`or` hash filters, deep/dotted paths through links, operators by data type (`is`, `contains`, `in`, `between`, `in_last` / `in_next`, calendar offsets, `name_*`, `type_is`, …), additional filter presets (e.g. “my tasks”), sort, pagination, retired-only, archived-project inclusion.

**Data types (must round-trip):** text, number, float, checkbox, currency, date, date_time, duration, timecode, footage, status_list, entity, multi_entity, addressing, tag_list, url / file link (local + remote), image / filmstrip (read), password, serializable, color/status display metadata.

**Status and List values by name:** reads, writes, filters, and exports use a value's long name ("In Progress"); writes and filters also accept the short name ("IP"). Values are per project, so the same name may differ in look between projects, and cross-project queries match by name. The internal id that keeps renames safe is never required and need not be exposed.

### 2.3 Schema as API

| Job | Flow |
| --- | --- |
| List entity types + visibility | `schema_entity_read` / schema all |
| Field schemas | `schema_field_read` / fields endpoints |
| Create / update / delete / revive fields | schema field CRUD |
| Project-scoped schema visibility | `project_id` / project entity param |
| Localization of display names | schema localization |
| Enable custom entities | REST preferences / enable custom entities |
| Hierarchy expand / search | nav-tree style hierarchy endpoints |

### 2.4 Media and files

| Job | Flow |
| --- | --- |
| Upload attachment | `upload` + REST upload URL → put → complete (incl. S3 multipart) |
| Thumbnail / filmstrip | `upload_thumbnail`, `upload_filmstrip_thumbnail` |
| Download / signed URL | `download_attachment`, `get_attachment_download_url` |
| Share thumbnail across entities | `share_thumbnail` |
| Local file link fields | `url` / local path conventions for Toolkit |
| Image field string interpretation | thumbnail URL variants |

### 2.5 Collaboration surfaces

| Job | Flow |
| --- | --- |
| Note thread read | `note_thread_read` / REST note thread |
| Activity stream | `activity_stream_read` |
| Follow / unfollow / followers / following | follow family |
| Preferences read | `preferences_read` (subset) |
| Work day rules read/update | `work_schedule_read` / `update` |

### 2.6 Events and automation

| Job | Flow |
| --- | --- |
| EventLogEntry entity | Poll via `find` (classic event daemon pattern) |
| Event type naming | `Shotgun_{Entity}_{New\|Change\|Retirement\|Revival}` plus Toolkit / custom |
| Webhooks CRUD | REST webhooks + deliveries + redeliver |
| Webhook filters | project, entity, field (partially honored — see traps) |
| Signed payloads | secret token + signature headers |
| Custom / system events | login, AMI triggered, import, permission rule changes, etc. |
| Exclusions | EventLogEntry itself, API users, connection entities not webhookable |
| Action Menu Items | UI → HTTP / protocol handler with selection context (not a CRUD method, but an integration contract) |

### 2.7 Toolkit-adjacent (filesystem / DCC)

Not the same wire protocol, but studios treat it as part of the “Shotgun API world”:

- Tokenized path templates and context → absolute path
- Ensure folders exist
- Publish resolve / next version number (often via `summarize` max)
- Pipeline configs, engines, apps, hooks
- Desktop launcher / session bootstrap

**Our parity:** desktop agent + path templates + publish resolve live on the **same Core API** (architecture), not a second undocumented protocol.

### 2.8 Discovery

| Job | Flow |
| --- | --- |
| Server info | REST get info |
| OpenAPI export | REST OpenAPI v3 |

---

## 3. Documented gaps (Autodesk’s own “you can’t”)

From the [API Overview](https://developers.shotgridsoftware.com/b6636515/) — **things you cannot do with the ShotGrid API**:

1. Access or alter **permission rules**
2. Read or alter **page settings**
3. Access **filter or query settings** for individual pages or widgets
4. Interact with the **UI**
5. Add, edit, or remove **conditional formatting** rules
6. Create or edit **query fields**

These six are not edge cases. They are exactly the surfaces studios rebuild with brittle scrapes, private endpoints, or “ask an admin to click.” They are also the surfaces our fundamentals already declare as first-class data ([Expectations_Fundamentals.md](Expectations_Fundamentals.md) §§3–6, 20, 29; [architecture.md](architecture.md) §§4.4–4.8, 5).

**Rule for SGPipeline:** if a human can configure it in the UI under a permission, an authorized API client can configure it too — same permission check, same validation, same events.

---

## 4. Behavioral traps (parity means “don’t copy the bugs”)

Independent REST probes and community posts show where Flow’s API is powerful but hostile. We treat these as anti-patterns:

| Trap | What happens in Flow | Our requirement |
| --- | --- | --- |
| Silent no-ops | Unknown field, sort, or query param → HTTP 200, ignored | **400** with the illegal name and the legal set |
| Silent absent deep fields | Dotted path through multi_entity returns 200 with key missing | Either return data or **400**; never pretend success |
| Forever pagination | `links.next` even on empty pages | Cursor/offset contract: stop when empty; document clearly |
| Page size | Cap 5000; cost ~flat to 500 | Documented limits + bulk export endpoints for huge pulls |
| Webhook filter lies | Field / project filters accepted then ignored | Validate and **enforce**; reject what we will not honor |
| Webhook opacity | Rate-limit / quarantine without admin banner | Delivery health in UI + API; throttle warnings as events |
| Schema create collisions | Duplicate display name silently becomes `_1` | Conflict error or explicit `ensure` semantics |
| Permission as 500 | Artist schema create → 500 + traceback | **403** with stable error code |
| Batch partial mystery | Batch can return ids for rows it never made (reported) | All-or-nothing transaction per batch request (default); optional continue-on-error with per-item status |
| `in` filter order | `["id","in",[…]]` does not preserve list order | Document; offer `order: preserve_input` when needed |
| Query fields kill pages | Complex query fields break UI and CSV export | Cost budgets, timeouts, explain plans; API returns partial + warning rather than hanging the site |
| Event daemon DIY | Studios run and babysit their own Python daemon | First-class cursor API + managed webhooks + optional hosted workers |

---

## 5. User wishlist (what they wish Flow had)

Synthesized from community threads and Autodesk’s documented gaps. Grouped by who is yelling.

### 5.1 Pipeline TDs / integrators

- **Fast queries at scale** — cloud migration made in-house tools “so slow”; entity optimization was bolted on years later as an env flag. Wish: lean payloads by default, field selection that actually reduces cost, regional / on-prem options for latency (AUS anecdote: minutes of wait on large shows).
- **Honest errors and stable contracts** — no silent filter drops; OpenAPI that matches reality; versioned deprecation.
- **Permissions and pages via API** — so CI can provision a project the way the UI does.
- **Query fields + formulas via API** — create, edit, evaluate, export; same results as the UI.
- **Event consumption that doesn’t need a pet daemon** — reliable cursor, push, and backfill; visibility when webhooks stall.
- **Bulk media** — bulk thumbnail upload, bulk version create for selected tasks (community ask).
- **Graph-shaped reads** — fewer round trips than N+1 `find` calls (GraphQL or include/expand that works).

### 5.2 Production managers (Low Hanging Fruit thread)

- Filter and **report using query fields** (today: often “write a custom script”).
- Custom **rollups** / status percentage summaries with omit rules; dependencies that ignore omitted tasks.
- Task template **scheduling gaps** (start N days after dependency) without fake downtime tasks.
- Apply **multiple task templates** à-la-carte without duplication bugs.
- Matrix views: **entity rows × task columns** without forcing every step.
- **Timelog missing** reports and notifications to artists.
- Clearer **dependency offsets** visible in the site, not only via API gymnastics.
- “Add Version to selected tasks” style bulk actions without engineering.

### 5.3 Artists (r/vfx)

- Less spreadsheet-for-producers noise; **what am I on, when is it due, what are the notes**.
- Fast search that finds people and shots without five menus.
- Predictable ordering and downloads without screenshot workarounds.
- APIs and UIs that don’t require a new tribal map on every show.

### 5.4 Studio ops

- Regional performance / **on-prem** for secret projects (master plan + architecture already require this).
- Support that understands pipelines (service as product).
- Migration paths that don’t strand years of Toolkit scripts.

---

## 6. SGPipeline API principles

Drawn from architecture and fundamentals; restated as API law:

1. **One public API.** Web, desktop, DCC, MCP, and client scripts share endpoints and permissions.
2. **Permissions and layered config applied in the query engine**, not after fetch.
3. **Schema, pages, formulas, conditional formatting, and query fields are data** — readable and writable under permission.
4. **Events are transactional with the change** — if it happened, the event exists; strictly increasing IDs per company; immutable.
5. **Query fields and calculated fields evaluate on the server** and are returnable/exportable (fundamentals §29) — clients must not re-implement the query.
6. **Tokens** (`current_user`, `today`, `assigned_to`, …) work in filters, permissions, and formulas the same way in API and UI.
7. **UUIDs strategically** for public IDs where renumbering/merge would hurt; integer cursors fine for event streaming.
8. **Versioned REST + OpenAPI**; Python SDK is the TD-facing primary; TypeScript client generated for the web app.
9. **Cloud and on-prem same codebase** — no API that only works in Autodesk’s cloud.
10. **Metered** — storage, AI, heavy exports, and agent use emit usage events.

---

## 7. Parity matrix

Status key: **Must** = ship for TD credibility; **Should** = near-term; **Later** = after platform core; **Beat** = we go past Flow.

| Capability | Flow | SGPipeline | Status |
| --- | --- | --- | --- |
| Entity CRUD + revive | Yes | Yes | Must |
| Complex filters + deep links | Yes | Yes (+ tokens) | Must / Beat |
| Batch transactional writes | Partial / sharp | Default atomic batches | Must / Beat |
| Summarize + grouping | Yes | Yes (+ query/calc fields) | Must / Beat |
| Text search / autocomplete | Yes | Yes | Must |
| Schema read (effective + layers) | Flat / project visibility | Layered effective config | Must / Beat |
| Schema field CRUD | Yes | Yes | Must |
| Custom tables / entities | Limited custom entities | First-class custom tables | Must / Beat |
| Uploads + multipart + thumbnails | Yes | Yes (S3 API) | Must |
| Local path / publish resolve | Toolkit | Desktop agent + Core API | Must |
| Notes / threads | Yes | Yes (Notes system table) | Must |
| Activity / follow | Yes | Yes (Follow config per project) | Must |
| Work schedule | Yes | Yes (feeds timecards / Gantt) | Should |
| Preferences | Read subset | Read/write under admin perms | Should / Beat |
| Event poll / daemon pattern | Yes | Cursor API | Must / Beat |
| Webhooks + deliveries | Yes | Signed + honest filters + health | Must / Beat |
| AMI-like actions | Yes | Action hooks / menu items as data | Should |
| Hierarchy nav API | Yes | Nav tree from pages/folders | Must |
| OpenAPI discovery | Yes | Yes (source of truth) | Must |
| OAuth / script keys / user auth | Yes | OIDC + API keys + user tokens | Must |
| Sudo / impersonation | Yes | Audited sudo | Should |
| Permissions via API | **No** | **Yes** | Beat |
| Pages / filters / widgets via API | **No** (opaque PageSetting traps) | **Yes** (`PageQuery` = UI) | Beat |
| Conditional formatting via API | **No** | **Yes** | Beat |
| Query field create/edit/eval via API | **No** | **Yes** | Beat |
| Formulas as expression trees via API | N/A / limited | **Yes** | Beat |
| Built-in automations on events | DIY | Platform automations + webhooks | Beat |
| GraphQL | No | Optional later on same engine | Later |
| MCP tool access | No | Yes over Core API | Beat |
| Finance firewall module API | N/A | Separate nav + hard data wall | Later / Beat |
| Timecard / payroll / union rules | TimeLog basic | Full rules engine API | Later / Beat |
| Migration assistant API | Manual | Schema map + dual-run sync | Later / Beat |

---

## 8. One-ups (deliberate differentiators)

These are not nice-to-haves. They are the answer to Autodesk’s published gaps and to the loudest user feedback.

### 8.1 Close the six “can’t do” gaps

| Gap | One-up |
| --- | --- |
| Permissions | Full permission-set CRUD; field- and action-level rules; dry-run “can user X do Y on Z?”; export/import sets |
| Page settings | Pages, folders, views, columns, sorts, groups, widgets are API resources; same `PageQuery` shape as Configure Data and the Python SDK |
| Page/widget filters | Readable and writable; validation prevents save of illegal filters (Flow can warn then still save broken state) |
| UI interaction | Not remote-controlling DOM — instead **everything the UI stores is API-addressable**, so scripts don’t need to click |
| Conditional formatting | CRUD + evaluation; formatting flags returned with query rows so every client matches |
| Query fields | CRUD + server-side evaluation + export + filter/sort/summarize on query field results |

### 8.2 Events that studios can trust

- Transactional write + event (architecture §4.8).
- Cursor: `GET /events?after_id=&table=&type=` with stable ordering.
- Webhooks that **reject** unenforceable filters; delivery log; redelivery; admin-visible throttle/backlog state (fix the “we were quarantined and didn’t know” failure).
- Hosted automation runners optional; self-hosted workers still first-class.
- Export/archive event ranges (CSV/Parquet) without silent gaps.

### 8.3 Performance and honesty

- Sparse fieldsets; related-entity payloads lean by default (Flow’s optimization as env flag → our default).
- Explain / estimate endpoint for expensive queries and query fields.
- Strict error model: `code`, `message`, `field`, `legal` — never 500 for authz.
- Bulk export jobs for “download the show” instead of paging 5000 forever.

### 8.4 Production-manager features as API, not scripts

- Rollups and omit-aware dependency rules as platform query/summarize options.
- Task template apply with merge semantics and provenance (which template created which task) — fix the duplication class of bugs via API contract.
- Timelog compliance: missing time reports, reminder dispatch, payroll period locks — all evented and queryable.
- Matrix / pivot page types backed by the same query engine.

### 8.5 Artist-centric read models

- “My work” preset: assigned tasks + due + unread notes + latest version — one round trip.
- Note and review summaries for leads (AI optional, human-approved) as a queryable view, not a side chatbot only.

### 8.6 Platform extras Flow never unified

- Template Builder and Migration Assistant as API-driven agents (MCP) on the same permissions.
- Finance module endpoints firewalled from Production (fundamentals §27).
- Render job manifest API when a shot is approved final (architecture).

---

## 9. Surface design

### 9.1 Transports

| Surface | Role |
| --- | --- |
| Versioned REST (`/api/v1`) | Canonical; OpenAPI-generated |
| Python SDK | Primary for TDs; Shotgun-familiar method names where it helps (`find`, `create`, `batch`, `summarize`, `schema_field_read`, …) with clearer errors |
| Generated TypeScript client | Web app only consumer of generated client; still public |
| Event cursor + webhooks | Integration spine |
| WebSocket realtime | UI live updates from the same event stream |
| MCP server | AI / agents; same authz |
| GraphQL | Optional façade later — same query engine, not a second permission model |

### 9.2 Resource groups (v1)

Sketch — names can move; jobs cannot:

1. **Auth** — token, refresh, revoke, sudo, API key management  
2. **Meta** — server info, OpenAPI, feature flags  
3. **Schema** — tables, fields, status values, link rules, layers, effective resolve  
4. **Records** — CRUD, revive, batch, relationships  
5. **Query** — find/search, summarize, text search, query-field eval, explain  
6. **Pages** — pages, folders, views, widgets, conditional formatting  
7. **Permissions** — sets, membership, dry-run  
8. **Files** — upload session, multipart, thumbnails, download URLs, local path register  
9. **Collab** — notes/threads, inbox, follows, activity, notifications  
10. **Events** — cursor, export, automations  
11. **Webhooks** — CRUD, deliveries, redeliver, health  
12. **Schedule** — work days, task dependencies / offsets (as data)  
13. **Actions** — AMI-equivalent action definitions and invoke  
14. **Desktop / publish** — path resolve, context, manifest (may stage after core)  
15. **Admin** — preferences, themes (read), metering readouts  

Finance, payroll depth, and migration dual-run get their own versioned prefixes when those modules land — still on the same authz kernel.

### 9.3 Python SDK familiarity map

Keep muscle memory, drop the footguns:

| Shotgun API3 | SGPipeline SDK | Notes |
| --- | --- | --- |
| `Shotgun(base_url, script_name, api_key)` | `Client(url, api_key=…)` or user token | Same idea |
| `find` / `find_one` | `find` / `find_one` | Identical filter shape + tokens |
| `create` / `update` / `delete` / `revive` | same | |
| `batch` | `batch` | Atomic by default |
| `summarize` | `summarize` | Includes calc/query fields |
| `schema_*` | `schema_*` + `schema_effective` | Layers exposed |
| `upload*` | `upload*` | |
| `text_search` | `text_search` | |
| `follow*` | `follow*` | |
| `note_thread_read` | `notes.thread` | |
| `activity_stream_read` | `activity.read` | |
| *(missing)* | `pages.*`, `permissions.*`, `formatting.*`, `query_fields.*`, `events.cursor` | One-ups |
| Event daemon poll | `events.since(id)` | First-class |

Compatibility shim (Later): optional `shotgun_api3`-like adapter for migration that translates common calls, with a clear unsupported list — never pretend permissions/pages work through the shim if the target still uses Flow.

### 9.4 Query shape (shared with UI)

Align with architecture / design registry: one structured `PageQuery` (table, filters, fields, sort, group, summaries, include). The Configure Data builder, saved pages, dashboards, Python `find`, and REST search all serialize the same object. That is the structural one-up over Flow’s split between UI page JSON and API3 filters.

---

## 10. Migration and familiarity

Goals from fundamentals §28 and roadmap migration:

1. **Map** Flow schema → SGPipeline tables/fields/status lists via Migration Assistant (API + agent).
2. **Dual-run** — SGPipeline as slave consuming Flow events/API, then flip master.
3. **Script portability** — Python SDK that feels like API3 for 80% of studio scripts; Toolkit path concepts preserved in desktop agent.
4. **Do not clone bugs** — shim may emulate quirks behind a flag for cutover week only.

Success metric: a TD can port a `find` / `batch` / event plugin in a day, and gain pages + permissions + query fields without inventing a parallel config store.

---

## 11. Phased delivery

Tied to [roadmap.md](roadmap.md):

| Phase | API deliverable |
| --- | --- |
| **1 — Platform core** | Auth, schema, records CRUD, `PageQuery` find, batch, events cursor, webhooks MVP, uploads MVP, OpenAPI, Python SDK skeleton, API keys with permission sets (§1.5, §1.12) |
| **1 close-the-gaps** | Pages + conditional formatting + query fields + permissions via API (the six Autodesk can’ts) |
| **2 — Entity pack** | Production entities, notes/follow/activity, work schedule, AMI actions, publish metadata |
| **3 — Desktop / DCC** | Path resolve, context, upload/local link, manifest reads |
| **4 — Review / media depth** | Playlist, playback URLs, markup attachments as first-class |
| **5 — Production mgmt** | Summaries/rollups, bids/budgets fields, matrix queries, timelog compliance endpoints |
| **6 — Finance / payroll** | Firewalled finance API, timecard lock rules |
| **7 — Migration** | Flow schema mapper, event bridge, dual-run control plane |
| **Ongoing** | GraphQL façade, MCP richness, regional performance, export jobs |

First production milestone (roadmap): company, template, project, Shots/Assets/Tasks, pages, Notes, Events, **and Python API** — meaning Phase 1 including find/batch/schema/events, not a toy stub.

---

## 12. Open

- Exact URL naming (`/tables/shots` vs `/entity/Shot`) — lean human/REST-friendly with SDK aliases for Shotgun names.
- Integer vs UUID external ids per table — strategy per fundamentals §31; decide before public beta.
- How far the `shotgun_api3` compatibility shim goes in v1 vs “familiar but native” only.
- Webhook batching and max delivery concurrency defaults for free vs paid tiers.
- Whether summarize/query-field cost is soft-warn or hard-cap on free tier.
- GraphQL schedule — after REST query engine is proven only.
- Public changelog / deprecation SLA length (propose: 12 months for stable; 3 months for preview).

---

## Appendix A — Flow Python API3 method checklist

Connection & auth: `authenticate_human_user`, `get_session_token`, `set_session_uuid`, connect/close patterns.

CRUD: `create`, `find`, `find_one`, `update`, `delete`, `revive`, `batch`.

Aggregate / search: `summarize`, `text_search`.

Notes / project: `note_thread_read`, `update_project_last_accessed`.

Schedule / prefs: `work_schedule_read`, `work_schedule_update`, `preferences_read`.

Files: `upload`, `upload_thumbnail`, `upload_filmstrip_thumbnail`, `download_attachment`, `get_attachment_download_url`, `share_thumbnail`.

Social: `follow`, `unfollow`, `followers`, `following`, `activity_stream_read`.

Schema: `schema_entity_read`, `schema_field_read`, `schema_field_create`, `schema_field_update`, `schema_field_delete`, `schema_read`, `schema`.

Plus filter syntax, data types, event type conventions, localization on schema reads.

## Appendix B — Flow REST v1.1 endpoint groups checklist

Auth grants · Info · OpenAPI · Entity CRUD · Batch · Search · Text search · Summarize · Relationships · Note thread · Project last accessed · Activity · Follows · Upload (URL, put, complete, multipart, abort) · Schema (entities, fields CRUD, revive) · Hierarchy expand/search · Preferences · Enable custom entities · Webhooks CRUD · Deliveries list/detail/update/redeliver.

## Appendix C — Feedback → requirement trace

| Feedback | Requirement ID |
| --- | --- |
| “Horrible API / bogs down” | Lean defaults, explain, bulk export, on-prem |
| “Can’t use query fields in filters/reports without scripts” | Query fields first-class in query engine + API |
| “Permissions/pages/formatting not in API” | Close Autodesk’s six gaps |
| Webhook quarantine invisible | Webhook health API + admin events |
| Artist “what / when / notes” | My-work read model |
| Timelog missing reports | Compliance query + notification APIs |
| Task template merge bugs | Template apply API with provenance |
| Regional latency | On-prem / regional deploy (architecture) |
| Dual-run migration anxiety | Migration Assistant API |

---

## Misc

This plan does not claim SGPipeline is a clone of Autodesk products. It inventories the jobs those APIs do, the gaps Autodesk documents, and the wishes users still post in 2025 — then requires our public API to cover and exceed that set under our own model (Company → Projects, layered config, Events, one API for everyone).
