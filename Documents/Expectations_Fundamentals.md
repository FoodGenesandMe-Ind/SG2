# Expectations — Fundamentals

Stream-of-thought requirements for the platform. Organized for reading, not rewritten into a different product. Build order lives in [roadmap.md](../roadmap.md); architecture decisions in [architecture.md](architecture.md).

---

## 1. Hierarchy: Company → Projects → everything else

The UI is organized around this hierarchy. Some tables are **system** (Company, Projects, Users, etc.); clients can also create **custom tables**. System tables often live at the same level as custom ones (e.g. Company > Projects > Shots).

- **Company** is the top level (e.g. "Disney"). One company per URL / client. It is the one table clients don't / can't customize.
- Company > Events
- Company > Projects (e.g. "Toy Story 9", "Monsters, Inc. 11", "Finding Nemo, Jr.")
- Company > Assets
- Company > Users
- Company > Templates
- Company > Permissions (we ship template permission sets; clients customize them and/or create their own)
- Company > [Custom Tables] (e.g. Issues, Documentation)
- Company > Projects > Shots, Assets, Departments, Steps, Phases, Versions, Tasks, Notes
- Company > Projects > [Custom Tables] (e.g. Experimental Table, Quarks, Marketing Campaign, Reels)

---

## 2. Projects, pipeline types, and layered configuration

Projects are where clients create work, each with a distinct pipeline **type**—film, animation, manga, design, video games, etc. We ship several pipeline-type templates to start from, and clients can create their own.

Same system table, different meaning per project: in "Nemo" the Shots Status field (system, but customizable) might be Not Ready → Ready to Start → In Story → In Layout → In Animation → In Comp/Light → Final; in "Pirates" they only want Ready to Start, In Progress, and Final Render Complete. Statuses represent progress in _that_ pipeline. Each project owns its statuses and List values: a new project copies its template's, and changing them never reaches another project. People, exports, and the API use the names, never a hidden code.

Related: the app must hide/show fields and their nuances based on project, template, and permissions. That means a robust platform that tracks a lot of **meta** about tables, fields, and data—not hard-coded screens.

---

## 3. Navigation, Saved Pages, and folders

Primary nav is a **left navigation tree** from the hierarchy above. Clients create as many destinations—"Saved Pages"—as they like, and the nav needs a little intelligence:

- I create a Saved Page of all Shots across all projects, grouped by project → it lands at the **Company** level (above Project), because it spans multiple/all projects.
- Later I narrow the query to one project in Page Settings → that page **moves inside** that Project.

Clients can also create **folders** to organize pages. A folder only accepts pages in the same hierarchy—no putting one project's page inside another project's folder.

Every user gets a default company permission that enables **Inbox**, **Tasks**, **Timecards**, and **My Pages** in the left nav.

---

## 4. Fields, statuses, formulas, queries, and formatting

We embrace that clients want customizable colors, status names, and icons; conditional colors (shot row bg red if due date is past); calculated columns (animation due = shot due minus 4 weeks; total budget = sum of three fields; total bid = sum of sub-bids × markup); and summary columns (sum, avg on numeric fields).

**Field types:** all the usual Postgres-ish types, **plus** specialized ones—query fields, calculated fields, Status fields (long: "In Progress", short: "IP", plus a customizable icon).

**Query fields:** e.g. on Shot, "Animation Dept" = Tasks where Link is this Shot and Stage is Animation, shown as a status breakdown or a status percentage; "Latest approved version" = Versions where the task's link is this Shot and Status is Approved, the newest one. Scope can be per-page (saved with the view), per-project, or per-company. Placeholder: computed on the fly (not stored rows), but **exportable and available via the API**—the API runs the same query-on-the-fly rather than making scripts rebuild it, for every parent id on the page in one grouped query.

A query field is a query: a table, filter groups (the same filters as a page, including through links, and a This record value), then a display. The display is a summary (the same kinds as a column summary, including a status breakdown bar and a status percentage), a list, or **one record** picked by an order ("the latest by Submitted"). A one-record result behaves like a link field: it shows the record's name as a hyperlink, and its fields (including its media) can be shown through it like any related field.

**Hops through links** are one path, used everywhere a field is picked: page columns (table, cards, thumbnails, kanban, gantt), page filters, query fields, group, sort, formulas, and conditional formatting. A link opens as far as you click. A link to one record shows that field. A link to many shows each value.

**Media playback (building blocks, never tied to one table):**

- **Play on media.** Any field of type `media` can show a Play button on the image, wherever the field shows: table cell, card, thumbnail tile, kanban card, detail-page header. Showing it is a display option of the field, per view.
- **Playback options per field.** Each media field has a list of playback options (for example HTML5 in the browser, RV, cineSync, QuickTime) and one of them is its default. A studio-wide list supplies the choices and a starting default; each field picks which apply and which is the default.
- **Click plays the default; right-click (or the Options link beside each Play button) lists every playback option** for that field, so someone can open the same media in RV instead of the browser.
- **"Play the latest" is these two pieces together, not a feature of Shot.** A table gets it by having a query field whose one-record result is the latest linked record with media (on Shot: "Latest version" = the newest Version through the shot's Tasks). Its Play button plays that record's media with that media field's playback options. Any table can be set up the same way, for example an Asset's latest turntable or an Episode's latest cut.

**Conditional formatting:** users with permission add ordered rules (order wins when rules overlap). Pick a field → operator → value (or another field). Example: Due Date ≤ Today → font red; also bg / border. After you pick the field, options narrow sensibly—dates get Today / Today + 7; statuses offer only that field's values (Status = Final).

**Tokens** are everywhere in queries, filters, and permissions: e.g. `assigned_to` is `current_user`, or `link` is `current_shot`, …

**Relationships are two-way.** If a Task links to a Shot, Shot automatically gets a Tasks field with hyperlinked tasks. Any relationship (one-to-one, one-to-many, many-to-many) shows up on both sides.

**Traversing links in the UI** is a power feature: display fields related to the current record by walking relationships.

**UUIDs** are used strategically.

---

## 5. Pipelines, table traits, and Tasks

Different companies will use familiar names for stages / phases / steps / departments—we don't care. At the core a **pipeline** is a series of Tasks organized in Steps (Pipeline Steps), sometimes with a second layer of Departments. Example: "Shot Finaling" is a Department (manager, coordinator, …) that contains steps Sandbox, Lighting, Compositing, VFX, Simulation. Sometimes a department has only one step (Animation department → Animation step). We accommodate both.

**Table traits** (can differ per project):

- **Tasks** — including sub-tasks (also tasks, with a Parent Task link)
- `has_tasks = true` — e.g. Shots, Assets
- Steps and departments are built from fields, not traits (decided 2026-11-30): a List field such as Stage on Tasks, set per project, grouped and split by query fields
- **Threaded** — Issues, Notes
- `has_timecards = true` — time can be logged against these; show Time Logged as hyperlinked total hours → modal of timecard rows

**Tasks:** Gantt display; sub-tasks; both can have freeform To Do checklists (binary done/not) with a task-level summary of open items. Tasks and sub-tasks assign to people; to-dos are lighter-weight.

---

## 6. Page views and Detail Pages

**Staple page views:**

- **Table** — dense, one table
- **Card** — flip from table; collapsible widgets; configure which fields show collapsed vs expanded
- **Kanban** — columns default by status, or any eligible field (not plain text / ids; linked fields ok—Tasks by Sequence, Shots by department, Tasks by assignee, Issues by Type). Cards like card view; column-count control in the header; if there are more columns than fit, left/right scroll affordances (icons)
- **Dashboard** — configured rows × columns; each cell picks a widget (pie, heat map, histogram, bar, …)

**Detail Page** = whole page for one record. Flavors:

- Threaded table (Notes, Issues) → Gmail-like conversation
- `has_tasks` table (Shots, Assets) → includes a Gantt tab

Templates are starting points: users add/remove tabs, right-click header to hide/show fields.

**Follow:** admins can allow users to Follow things. Animation default: Follow Shots and Assets.

---

## 7. Notes, inbox, and notifications

**Notes** are a system table—email-like notes users can subscribe to (and get by email). Everyone has an inbox.

Notes addressed to you always land in the inbox: read/unread, from, timestamp, and if it's about production (director note on an asset) a link to that thing. Notes have their own statuses; a new note starts open and stays open until you close it. Threaded like email. Inbox is Gmail-familiar—smart folders by status, label, type, etc.

**Link field on Notes / Issues** is special: multi-link, and which entity types are allowed is **configurable per project**. Animation project: Tasks, Versions, Shots, Assets, People, Sequences, Departments. Teaser/Trailer: just Tasks. Dev project: Issues only to Features or Bugs. You get the idea.

**Notifications:** robust subscription management for key events, on top of the always-on "addressed to me → inbox" rule.

---

## 8. API and the Event table

We embrace that pipelines are deeply wired into other business logic, so the **API is extremely robust**. Key to that is the **Event table**: it tracks _every single thing_ that happens in the pipeline, because clients rely on it to trigger their own processes.

---

## 9. Production management, budgets, and scheduling

Production management (accountants, producers, third-party funders, studio executives, …) needs real tools—budgets, bids, progress reports, scheduling. We have to be really sophisticated about keeping pipelines **artist-centric** while still giving production the numbers, stats, and scheduling / reporting / budgeting they need.

**Budgets and actuals:** managers and producers budget in fields hidden from non-management—dollars, hours, weeks, or all of the above. Actuals / costs to date come from timecards.

**Scheduling (core):** Gantt, task dependencies, basic resource views—already in the staples above.

**Scheduling (enhanced) — Footage Charts:** like Disney / Pixar footage charts (Nephi pioneered sophisticated ones at Pixar/Disney; still used there and at places like Illumination). A detailed plan where each step depends on both **staffing** and **output from previous steps**. **Inventory** is key—no inventory to work on is bad; people sit idle. Inputs are staffing assumptions and that staff's productivity. A series assumes faster output; a big-budget feature assumes lower productivity and higher quality. Full build breakdown: [roadmap.md](../roadmap.md) §5.1.1.

---

## 10. Timecards, locks, and the Finance module

**Timecards** — robust, top-of-class, customizable. Company admins define rules from unions / contracts; multiple unions on one project (editors, voice actors, actors, stage crew, …) with different rules. Employees log time to assigned tasks and approved activities (sick, vacation, …). Sophistication: turnaround, breaks, weekly totals, OT kick-in (1.5× / 2×), holiday OT, violation flagging, etc.

Artists get an intelligent timecard almost pre-filled from where they were working in the app, waiting for approval. Managers / salaried folks get a smart card that infers allocation (salary, but companies still want cost allocation). TBD: timecards as their own table for easy period export. Payroll-period console: who hasn't finished? how close to process? who needs a critical alert? Integrations with Intuit, ADP, and other major processors; also tools for studios that want to **roll their own** payroll (not an ADP service—just make rolling your own as easy). UI is highly interactive and graphical; flip to classic table when managers want it.

**Locks:** every table has a lock field. Permissioned users lock/unlock rows. After approval a timecard locks; after payroll it gets a **system lock** and cannot be unlocked—fixes go into future periods.

**Finance module** (optional, company admin enables): separate left nav / workflow for finance—same UI primitives, different job. Users with both Production and Finance access toggle from the user menu (upper right). Finance can see and pull in Production tables; **no Finance tables appear in Production**. Finance can add fields onto Production tables, but Finance-only data (general ledger, benefits, pay rates, …) is firewalled top-of-class so big companies trust that nothing confidential leaks into Production. From Finance: payroll, timecard rules, books, processing, HR-sensitive stuff.

---

## 11. Themes

Several themes out of the box—artists usually want dark; management / producers usually want light. Each user toggles theme at will; each theme has a light/dark toggle. Plus a **theme designer**: companies create their own (fork a shipped theme, or blank slate color-by-color). Shipped themes don't get overwritten; companies add to the set.

---

## 12. Template Builder (AI)

Company admins get a top-level **Template Builder** for workflows of every kind—organize yourself, build a cabin, charity drive, stamp collection, indie live-action, budgets, outsourced contractors, tract of homes, you name it.

Cursor-style agent in a side panel interviews you: "Give me a summary of what you're building and a high-level description of your workflow." It goes deeper—first-timers speak in their terms; advanced users name tables and relationships. Then: optional flowchart (advanced users can skip) → full template project with **dummy data** → iterate until it's right. Drafts, delete, promote into official Templates in the left nav when approved.

Same idea in the abstract: an agent who knows every tool we have interviews you, pitches a workflow, builds it in-app, you use it and give feedback. Dummy data is mandatory so it feels real and you can pressure-test it. If the workflow can't be accommodated yet, the agent can submit feature requests.

---

## 13. Migration Assistant (AI)

Switching tools is scary. AI-assisted migration: ask for existing schema or API access → map a plan → migrate → QA control numbers → suggest a studio QA process → run both systems in parallel with us as **slave** receiving live updates → when comfortable, cut over to us as **master**, optionally keeping the old system as slave.

---

## 14. Wikis and Agents

**Company and project wikis** (.md? TBD): admins spell out rules and protocols. Each company (and each project) does things differently. The in-app Agent is context-sensitive—if I ask for timecard help, it steers me in ways that match the relevant wiki. Yay.

**Local / air-gapped installs** should still get an Agent panel—TBD how. Ship local agents that get smarter from local data, with VPN-style updates?

**Bring your own agent:** clients use preferred agents and existing subscriptions; we also offer in-app agents with Auto mode or pick-a-major-provider, all with transparent pricing. Shared brain / free agent / BYOA / MCP plan: [App_Brains_and_Agents_plan.md](App_Brains_and_Agents_plan.md) (roadmap Phase 7).

**Voice:** help studios with quick voice-over / voices (connected tech or in-app). Integral: employees use their own voice (or voice models), and agents create / manipulate lines with that voice—"that line is perfect but needs to be half a second faster," or "almost perfect, just a little more raspiness for this character."

**Nephi Notes**

- Some system Tables are not eligible to be a 'link' -- e.g. when creating fields of type 'link' or 'multiple link'. Those tables are: Permissions,
- If configuring a table from scratch, here are a list of all the options / legos that can be added: project based? has Tasks?

**What ships as "System"**
Tables: Permissions, Users (sometimes referred to as People), Notes, Tasks, Issues, Timecards, Projects, Templates, Tables (a list of all the Tables in the Company),

**Automated backups on the cloud if you like, and the option to back everything up and store locally manually, at will.**
This gives multiple layers of fail-overs: we have timely backups of clients data that is stored in a secure location, one that is separate and accessed via a security / 2fa that originates with the client, so even if our entire tech stack is compromised, clients have a fire-walled backup they can fail over to.
