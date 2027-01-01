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

Living document under Documents. Companions: [Expectations_Fundamentals.md](Expectations_Fundamentals.md) (product requirements the API must serve), [architecture.md](architecture.md) (stack and Event/query decisions), [Product_roadmap.md](../Product_roadmap.md) (§1.12 Public API and SDK), [product_master_plan.md](product_master_plan.md) (vision). Where this plan and the fundamentals overlap, the fundamentals win on *what* the product does; this plan wins on *how the public API exposes it*.

Working product name: **SGPipeline**. The API is the product surface that pipeline TDs, DCC tools, the web app, the companion mobile app ([mobile_plan.md](mobile_plan.md)), the desktop agent, MCP agents, and client automations all share. There is no private UI-only API. Mobile is a first-class API consumer under the same permissions. Timecard totals (regular, OT, and PTO hours by day and by week) are computed server-side for every client, including the phone.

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
9. **Events, webhooks, and Action Menu Items (deep dive)** — Flow analysis + fully baked SGPipeline contract
10. **Surface design** — REST, Python SDK, OpenAPI, events, uploads, MCP
11. **Migration and familiarity** — Shotgun-shaped SDK without locking ourselves to their bugs
12. **Phased delivery** — tied to roadmap
13. **Open** — unresolved decisions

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

**Our parity:** OIDC / SAML via IdP (architecture), named API keys as first-class integrations with their own Permission roles, user tokens, optional sudo with audit, session correlation IDs on every write.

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

**Status and List values by name (decided 2026-12-16):** reads, writes, filters, and exports use a value's long name ("In Progress"); writes and filters also accept the short name ("IP"). Values are per project, so the same name may differ in look between projects, and cross-project queries match by name. The internal id that keeps renames safe stays private.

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

Inventory only—**full analysis in §9**.

| Job | Flow |
| --- | --- |
| EventLogEntry entity | Poll via `find` (classic event daemon pattern) |
| Event type naming | `Shotgun_{Entity}_{New|Change|Retirement|Revival}` plus Toolkit / custom |
| Webhooks CRUD | REST webhooks + deliveries + redeliver |
| Webhook filters | project, entity, field (partially honored — see traps) |
| Signed payloads | secret token + signature headers |
| Custom / system events | login, AMI triggered, import, permission rule changes, etc. |
| Exclusions | EventLogEntry itself, API users, connection entities not webhookable |
| Action Menu Items | UI → HTTP / protocol handler with selection context (integration contract) |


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

**Every input is validated on the client and on the server.** The client shows the reason and blocks the save. The server checks the same rule and refuses the write. A request that skips the UI still gets the server check. The error names the field and the reason.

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
4. **Events are transactional with the change** — if it happened, the event exists; strictly increasing IDs per company; immutable system fields. The Event table is a system table. Nobody can create or delete an event. System Event fields stay read-only to everyone, including admins. A Company admin can add custom Event fields, and only those custom fields can be updated.
5. **Query fields and calculated fields evaluate on the server** and are returnable/exportable (fundamentals §29) — clients must not re-implement the query. `schema.fields.evaluate` takes the parent ids on the page and returns every query field's values in one grouped query. A query per row is the Flow performance bug. Evaluation uses the same permission filters as reading records.
6. **Tokens** (`current_person`, `today`, `assigned_to`, …) work in filters, permissions, and formulas the same way in API and UI. `this_record` is the exception: it lives in saved queries (a detail-page tab, a query field), where the app knows which record is meant. A script sends the record's ID. A request that sends `this_record` without saying which record is refused with an error that says so.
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
| Event poll / daemon pattern | Yes | Cursor API + monotonic ids (§9) | Must / Beat |
| Webhooks + deliveries | Yes | Signed + **enforced** filters + health (§9) | Must / Beat |
| AMI-like actions | Yes | Actions as data + invoke Event (§9) | Must / Beat |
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

See **§9** for the fully baked contract (schema, ordering, webhooks, AMIs, automations, traps we refuse to copy). One-line summary: transactional write + event; monotonic cursor; enforced webhook filters + health; Actions as data; export with gap markers.


### 8.3 Performance and honesty

- Sparse fieldsets; related-entity payloads lean by default (Flow’s optimization as env flag → our default).
- Explain / estimate endpoint for expensive queries and query fields.
- The query builder already warns before saving a query that can't match anything or looks slow, from its shape alone (`queryCheck.ts`). `records.explain_query` should replace those guesses, and the query response should carry its record count and duration for "Query returned 30 records in 2.1 seconds".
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

## 9. Events, webhooks, and Action Menu Items (deep dive)

Flow’s integration power is not the CRUD alone—it is the **EventLogEntry stream**, **webhooks**, and **Action Menu Items (AMIs)**. Studios automate pipelines by reacting to that stream. Our earlier sections only sketched this; this section is the contract. Roadmap: [../Product_roadmap.md](../Product_roadmap.md) §1.5, §1.12, §2.3, §8.3. Architecture guarantees: [architecture.md](architecture.md) §4.8. Agent tools: [all_app_actions.md](all_app_actions.md).

### 9.1 How Flow / ShotGrid handles events

**EventLogEntry is an entity.** Every meaningful action creates a row studios can `find` / REST-search like any other type. Common fields TDs rely on: `id`, `event_type`, `attribute_name`, `meta`, `entity` (type/id/name), `user`, `created_at`, `project`, and session correlation.

**How a record's history is found.** `entity` shows as **Link** in the UI. A detail page's Event Log Entries tab filters by "Link is Current Shot", so it lists only events on that Shot, not on its Tasks or Versions. When the record is deleted, `entity` goes null and its history can no longer be found by Link. Ours keeps the id and name. Sources: [History tab](https://community.shotgridsoftware.com/t/how-can-i-quickly-tell-who-changed-what-on-my-shotgun-site/8630), [Retired entity](https://community.shotgridsoftware.com/t/events-not-visible-when-entity-is-retired/3817).

**Event type grammar.** Lifecycle pattern:

`Shotgun_{EntityType}_{New|Change|Retirement|Revival}`

Examples: `Shotgun_Task_New`, `Shotgun_Shot_Change`, `Shotgun_Version_Retirement`. Toolkit and custom tools may use their own application prefix. **Change** events typically include which attribute changed and old/new values inside `meta`.

**Who generates events.** Web UI, Python/REST API scripts, Toolkit, imports, logins/logouts, AMI triggers, preference and permission-rule changes, and other custom system events (see webhook custom-event lists in Autodesk docs).

**Ordering reality (Flow sharp edge).** Autodesk documents that under transactions, event IDs may **gap** and may appear **out of order**. The self-hosted **event daemon** waits for gaps so plugins see ID order. **Webhooks deliver as events appear**, not necessarily in ID order. Consumers must dedupe and tolerate holes. Sources: [Writing Event-Driven Triggers](https://developers.shotgridsoftware.com/0d8a11d9/), [Webhooks Guide](https://help.autodesk.com/view/SGDEV/ENU/?contextId=WE_WEBOOK_GUIDE), Python API Event Types.

### 9.2 How clients use the event stream to automate

Flow leaves **business logic to the studio**. The platform emits the stream; plugins and webhooks do the work.

| Pattern | Typical use |
| --- | --- |
| Self-hosted **event daemon** + Python plugins | Firehose; resume from last ID; backlog; register plugin paths; hand events to callbacks |
| Poll `EventLogEntry` in scripts | Lightweight / one-off jobs |
| Status cascade | Upstream Task Final → open downstream Tasks |
| Disk / path create | Shot/Asset New → mkdir via Toolkit templates |
| Note → Task signal | Note created → Task status “retakes” / notify assignee |
| External systems | Farm submit, Slack/email, ShotGrid↔ftrack/Jira bridges |
| AMI + events | AMI stores payload on an EventLogEntry (`meta.ami_payload`); light payload returns event id for fetch |

Daemon responsibilities studios babysit today: remember last processed id, recover backlog, reconnect, plugin load/reload, ordered processing. That ops burden is a primary one-up target for us.

### 9.3 Webhooks — Flow analysis and our requirements

From Autodesk’s webhook docs ([Webhooks](https://developers.shotgridsoftware.com/3d448f5e/), Webhooks Guide):

| | Flow webhooks | Flow event daemon |
| --- | --- | --- |
| Scope | Few selected event types | Firehose; filter in plugin |
| Ops | Managed by Autodesk | Customer-hosted Python service |
| Language | Any (HTTP) | Python |
| Throttling | ~6s per delivery; site can be quarantined | None (your box) |
| Failed recovery | Resend via UI/API | Restart from event ID |
| Delivery log retention | ~7 days | Your event retention prefs |
| Ordering | As events appear (not always ID order) | Waits for gaps; ID order |

**Subscriptions:** entity lifecycle (create/update/delete/revive) for API-visible entities; **custom** events (login, AMI triggered, import, preference/permission changes, …). **Excluded:** EventLogEntry itself, API users, connection entities.

**Filters:** project / entity / field—**partially honored in practice** (probes report filters accepted then ignored). Signed secret, SSL validation, batching, acknowledgements, redeliver.

**Community pain:** opaque rate-limit / quarantine with no admin banner ([Webhook Rate Limiting](https://community.shotgridsoftware.com/t/webhook-rate-limiting/13543)).

**SGPipeline webhook requirements (fully baked):**

1. Validate and **enforce** filters; reject unenforceable config at create/update time.  
2. Signed payloads; at-least-once delivery; **event id** for dedupe.  
3. Delivery log with redeliver; **health / backlog / throttle visibility** in UI and API (admin events when degraded).  
4. Delivery log retention longer than seven days **or** exportable before purge.  
5. Firehose still available via **cursor API** for daemon-class consumers.  
6. Optional hosted workers; self-hosted consumers first-class.

### 9.4 Action Menu Items (AMIs) — Flow analysis and our requirements

From [Custom Action Menu Items](https://developers.shotgridsoftware.com/67695b40/):

**Config fields.** Title; entity type (or all); URL (HTTP(S) or **custom protocol**); list order; folder (one level); modal iframe; selection required; permission groups; projects; secret token; light payload; poll_for_data_updates; placements (right-click, Add Entity menu, override Add Entity, user-menu Internal Resources).

**Click contract.** HTTP → POST in new window/modal with page context. Custom protocol → GET (size limits → **light payload** recommended). Payload includes: `user_id` / `user_login`, `entity_type`, `selected_ids`, `ids` (page query), page title/id, hostname, referrer, `session_uuid`, visible `cols` / display names, view, sort/group fields, and `project_id`/`project_name` when uniform.

**Light payload.** Handler receives EventLogEntry id; fetches full AMI data from `meta.ami_payload`.

**Classic studio examples.** Open in Maya; Send to render farm; Build PDF report; Version packager.

**SGPipeline Actions (AMI) requirements:**

1. Actions are **data**—CRUD via API and Permissions admin, not opaque admin-only UI.  
2. Modern JSON selection payload (same information as Flow’s form fields).  
3. HTTP URL and/or desktop protocol via our desktop agent.  
4. Invoke emits `action.invoked` Event; optional realtime/poll refresh of the calling page via correlation/session id.  
5. Per-action ACL **and** the asking user’s record gates ([all_app_actions.md](all_app_actions.md)). Prefer per-action ACL over “anyone who can Edit the entity” (roadmap gate P10).

### 9.5 Fully baked SGPipeline Events model

```mermaid
flowchart TB
  Mutate[Record or config mutate] --> Tx[Same DB transaction]
  Tx --> Row[Domain row committed]
  Tx --> Ev[Event row committed]
  Ev --> Cursor[Event cursor API]
  Ev --> WH[Signed webhooks]
  Ev --> RT[Realtime WebSocket]
  Ev --> Auto[Built-in automations]
  Ev --> UI[Events table pages]
  AMI[Action menu invoke] --> Ev
  AMI --> Handler[HTTP or desktop protocol]
```

#### Event record schema (API)

| Field | Meaning |
| --- | --- |
| `id` | Strictly increasing integer **per company** (cursor resume) |
| `uuid` | Stable public id |
| `type` | Taxonomy below |
| `table` / `link` | Subject record: its table and id (`link` is null for auth events and for changes to a field or page). The id and name stay after the record is deleted |
| `project_id` | When scoped |
| `actor` | `{ kind: user\|api_key\|assistant, id, on_behalf_of? }` |
| `changes` | `[{ field, old, new }]` for updates |
| `meta` | Extensible bag (AMI payload, import batch id, …) |
| `correlation_id` / `session_id` | Tie UI window, AMI, or batch |
| `created_at` | Immutable timestamp |

**Immutability.** The platform writes events. Nobody can create or delete an event, including admins. System Event fields stay read-only. A Company admin can add custom Event fields, and only those custom fields can be updated, for example to mark an event as handled or to record which API user processed it. Retention export may remove a **range** and write a **gap marker** event so consumers know the hole is intentional (architecture open #22 / roadmap P4 — **recommended yes**). Open: removing a hosted range conflicts with nobody deleting an event. Writing a custom application event is still open.

#### Type taxonomy

- Lifecycle: `record.created` | `record.updated` | `record.deleted` | `record.revived`  
- Config: `config.*` (schema, fields, pages, permissions, status lists, formulas, …)  
- Auth: `auth.login` | `auth.logout` | `auth.failed_login` | …  
- Media / review: uploads, approvals, markup as distinct types where useful  
- `action.invoked` — AMI/Action ran  
- `automation.*` — built-in rule fired / failed  
- `events.range_exported` — gap marker after archive download  

#### Ordering guarantee (one-up vs Flow)

Event `id` is assigned in the **same database commit** as the domain mutate. Consumers may assume **monotonic id order per company**. No “wait for gaps because commits reorder ids.” At-least-once webhook delivery still requires idempotent handlers keyed by `id` / `uuid`.

#### Cursor API

`GET /events?after_id=&table=&type=&project_id=&actor_id=&limit=`  
Python: `events.since(id, **filters)`. Lag metrics for ops. Browseable as Company > Events table pages.

#### Built-in automations

“When X then Y” rules consume **this same stream** (not a second bus). Phase 1: MVP + webhooks/cursor. Phase 8: richer rule builder ([../Product_roadmap.md](../Product_roadmap.md) §8.3).

#### Permissions and redaction

Who can read Events (often admin/TD). If a user cannot Read a field, event payloads they fetch must **omit or redact** that field’s old/new—not leak via the audit stream. Actions gated per [all_app_actions.md](all_app_actions.md).

#### Agent tools

`events.find`, `events.cursor`, `events.export`, `webhooks.*`, `actions.list|invoke|define`, `automations.*`, plus `permissions.can` / `explain_denial` before mutate.

### 9.6 Flow traps we refuse to copy

| Trap | Our rule |
| --- | --- |
| Event ID gaps / out-of-order under transactions | Same-commit monotonic ids |
| Webhook filters accepted then ignored | Reject or enforce |
| Opaque throttle / quarantine | Health API + admin-visible state |
| AMI only via admin UI / not API-addressable | Actions as data |
| Daemon as the only serious firehose | First-class cursor + optional hosted workers |
| Short delivery-log retention without export | Longer retention or export-before-purge |
| Silent event holes after client download | Gap marker events |

---

## 10. Surface design

### 10.1 Transports

| Surface | Role |
| --- | --- |
| Versioned REST (`/api/v1`) | Canonical; OpenAPI-generated |
| Python SDK | Primary for TDs; Shotgun-familiar method names where it helps (`find`, `create`, `batch`, `summarize`, `schema_field_read`, …) with clearer errors |
| Generated TypeScript client | Web app only consumer of generated client; still public |
| Event cursor + webhooks | Integration spine |
| WebSocket realtime | UI live updates from the same event stream |
| MCP server | AI / agents; same authz |
| GraphQL | Optional façade later — same query engine, not a second permission model |

### 10.2 Resource groups (v1)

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

### 10.3 Python SDK familiarity map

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

### 10.4 Query shape (shared with UI)

Align with architecture / design registry: one structured `PageQuery` (table, filters, fields, sort, group, summaries, include). The Configure Data builder, saved pages, dashboards, Python `find`, and REST search all serialize the same object. That is the structural one-up over Flow’s split between UI page JSON and API3 filters.

#### Query format (decided 2026-12-30)

What Query (API) shows in Configure > Database is a query a script can send as it is.

1. **Only what the API reads.** No ids of ours for filter groups, no empty groups. `filters` always apply: the project a page is saved in, and a single group that matches all. `filterGroups`, each with its `match`, appears beside them for an `any` group or for several groups; `groupMatch` appears only when there are several, and combines only the groups.
2. **Real IDs.** Where the saved query says `this_record`, the API query has the open record's ID. "ID is any of This Shot's Assets" becomes the Asset field that lists its Shots (`shot_assets_reverse`) with the Shot's ID, so the answer follows the links.
3. **A link that can point at several tables names the table with the ID**, as Flow does: `{ "table": "Shot", "id": "…" }`. A link to one table takes the ID alone. Table and ID stay in one value because a separate table filter would return every Shot's records in a group that matches any.
4. **`is_type` asks for any record in one table**: `{ "field": "link", "op": "is_type", "value": "Shot" }`. It is for links that can point at several tables, and is "is a record in" in the filter builder.
   **`contains` finds part of a text value** and ignores capitals: `{ "field": "task_link_reverse.assigned_to.name", "op": "contains", "value": "hana" }` on Shot. To match one person exactly, use their ID: `{ "field": "task_link_reverse.assigned_to", "op": "is", "value": "p11" }`. A path through a link that holds many records matches when any one of them does.
5. **An ID is not a name.** To query by name, go through the link, which also names the table, and add the project, because names can repeat across projects: `link.Shot.name` is `010_0010`.
6. The project a page is saved in is in `filters`, so it always applies, whatever `groupMatch` says. A project filter inside `filterGroups` is an ordinary filter.
7. **A filter with no value yet is left out**, on the page and in the query, until it has one. The line above the query says how many are left out. "Is empty" (`is_null`) and "is not empty" (`is_not_null`) need no value.
8. **A query field with a result for each value is named with the value**: `{ "field": "asset_status~apr", "op": "is", "value": 1 }` is "Asset status > Approved is 100%". The code is the one its split column has. Percentages are shares, so 100% is `1`, and they compare as they are shown, to the whole percent.
9. **Operators follow the kind of value.** `lt` and `gt` are for numbers and dates; dates are `YYYY-MM-DD` and compare by day. An operator that does not fit its field is an error that names the field, never an empty result.

```json
{
  "table": "Event",
  "filters": [
    { "field": "link", "op": "is", "value": { "table": "Shot", "id": "sh010_10" } }
  ]
}
```

---

## 11. Migration and familiarity

Goals from fundamentals §28 and roadmap migration:

1. **Map** Flow schema → SGPipeline tables/fields/status lists via Migration Assistant (API + agent).
2. **Dual-run** — SGPipeline as slave consuming Flow events/API, then flip master.
3. **Script portability** — Python SDK that feels like API3 for 80% of studio scripts; Toolkit path concepts preserved in desktop agent.
4. **Do not clone bugs** — shim may emulate quirks behind a flag for cutover week only.

Success metric: a TD can port a `find` / `batch` / event plugin in a day, and gain pages + permissions + query fields without inventing a parallel config store.

---

## 12. Phased delivery

Tied to [Product_roadmap.md](../Product_roadmap.md):

| Phase | API deliverable |
| --- | --- |
| **1 — Platform core** | Auth, schema, records CRUD, `PageQuery` find, batch, events cursor, webhooks MVP, uploads MVP, OpenAPI, Python SDK skeleton, API keys with Permission roles (§1.5, §1.12) |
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

## 13. Open

- Redact hidden fields in event payloads vs omit those change rows entirely (lean: redact field values).
- Public REST URLs: **decided 2026-12-16** as `/tables/shots`. Shotgun SDK aliases (`/entity/Shot`) remain a compatibility layer.
- Integer vs UUID external ids per table — strategy per fundamentals §31; decide before public beta.
- How far the `shotgun_api3` compatibility shim goes in v1 vs “familiar but native” only.
- Webhook batching and max delivery concurrency defaults for free vs paid tiers.
- Whether summarize/query-field cost is soft-warn or hard-cap on free tier.
- Self-metering thresholds: what query or page-load time counts as unacceptable, and when a still-slow load files an issue with HQ (see [architecture.md](architecture.md) §4.3.1).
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

## Appendix D — Flow event / webhook / AMI checklists

**Event daemon jobs:** register plugins; poll EventLogEntry; persist last id; ordered processing; reconnect; hand to callbacks.

**Webhook custom events (sample):** login/logout/failed login; AMI triggered; import start/complete/fail; preference/permission rule changes; PAT add/exchange/remove; page setting change; and others listed in Autodesk webhook docs.

**AMI payload keys (Flow):** user_id, user_login, entity_type, selected_ids, ids, title, page_id, server_hostname, referrer_path, session_uuid, cols, column_display_names, view, sort_*, grouping_*, project_id, project_name.

**SGPipeline agent tools:** `events.find`, `events.cursor`, `events.export`, `webhooks.*`, `actions.list`, `actions.invoke`, `actions.define`, `automations.*`.
