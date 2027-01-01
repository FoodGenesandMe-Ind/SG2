# Project-based only, or allow multi-project tables?

**Status:** decided 2026-12-15 — [Position 7](#position-7-company-owns-the-database-projects-govern-their-records-nephi-2026-12-15)  
**Started:** 2026-12-10  
**Related:** [permissions model](permissions_model.plan.md), Teams / Groups addressing, Issues, company vs project nav, [Expectations_Fundamentals.md](Expectations_Fundamentals.md)

---

## The puzzle

Most production work is naturally **inside one project**: a Shot belongs to one Project; a Task belongs to one Project. Permissions are also easiest to reason about that way: if you can see the project, you can see its records (subject to field rules).

But several real tables want to live **above** a single project, or **across** several:

- Anyone should be able to file an **Issue** without project permission blocking the submit.
- **Groups / Teams** (IT, Producers, Lighting) are often company-wide address books, not one show’s roster.
- **Equipment**, **Meeting rooms**, and shared **Resources** are studio assets that many projects book.

Nephi’s gut: *conceptually it is easier to think in a strictly project-based world* — if Project A needs Equipment X, give Project A access to X. Even that gut still allows a **Company-level Equipment table** whose records multi-link to one or more Projects. That is **not** the same pattern as Shot, which has a single required `project` link and lives *inside* that project.

So the debate is really about **shapes**, not a single “company vs project” switch:

| Shape | Where the table lives | How it relates to Project | Example |
| --- | --- | --- | --- |
| **A. Project-owned** | `scope: project` | Single system `project` link; record belongs to exactly one project | Shot, Task, Version |
| **B. Company-owned, optionally linked** | `scope: company` | Zero, one, or many projects via a multi-link (or none) | Issue today (`projects`), Team (`projects` + `at_company`) |
| **C. Strict project-only world** | Everything under a project (maybe including a “Studio Ops” pseudo-project) | No company data tables except People / Permissions / meta | “IT Group” only exists as a Group *on* each project that needs it |
| **D. Company is a Project** | Every data table is project-owned; **Company** is itself a Project | Tables may be **enabled for use** by other projects; record visibility differs for owner vs borrower | Asset Library = Asset table owned by Company; Issues/Groups/Notes/Tasks enabled onto shows |

This doc inventories tables and use cases so we can pick a rule set that stays teachable and permission-safe.

**Decided (Nephi, 2026-12-15):** [Position 7](#position-7-company-owns-the-database-projects-govern-their-records-nephi-2026-12-15). Company owns every table, every field, and every record, and is above projects rather than a project itself. Company permissions govern the schema, including custom fields and query fields. Project permissions govern records of tables that have the system `project` field. Projects decide how their records are displayed, and who has CRUD on those records. Earlier positions stay below as debate history.

**Earlier leanings, kept for the record:** Shape **D** (2026-12-10), then [Position 5](#position-5-two-spaces-two-permission-sets-nephi-2026-12-12) (2026-12-12). Both are superseded by Position 7.

---

## Working definitions

- **Project-owned record:** identity and lifecycle are inside one project. Moving it to another project is a transfer (or forbidden).
- **Company-owned record:** identity is studio-wide. Projects are *references* (availability, context, booking), not ownership.
- **Multi-project page / query:** a *view* that spans projects. Distinct from a multi-project *table*. A page can be multi-project even when every row is project-owned (filter `project in …`).
- **Group / Team:** company (or project) address book of People. Today the schema table is **Team**; this debate often says Group. Same thing until we rename.
- **Access vs addressing:** putting someone on a Group does not grant project permission. Delivery of notes still filters by what each person can see (separate debate; see notes inbox rules).

---

## Starting positions (for debate)

### Position 1 — Prefer project-owned; company tables only when forced

Default new tables to **A**. Introduce **B** only when a use case cannot work as project-owned without painful duplication (Equipment inventory, company Issues inbox, studio Groups).

**Pros:** one mental model for artists; permissions follow project membership; fewer “orphan” records with no project.  
**Cons:** studio-wide things get cloned per project, or we invent a fake “Company Ops” project.

### Position 2 — Allow company-owned multi-link tables as a first-class pattern

Ship **A** and **B** as two approved table kinds. Document when to use which. Permissions for **B** are company-level (create/read/write on that table), with optional *project visibility* filters for “what shows in this project’s picker.”

**Pros:** Equipment / Issues / Groups fit naturally; no fake projects.  
**Cons:** two permission stories; pickers and pages must always ask “am I looking company-wide or in-project?”

### Position 3 — Strict project-only (including Groups)

No multi-project data tables. Groups, Equipment, Issues are all project-owned. “IT” on Feature Film means that project’s IT Group; members still need project permission to do anything in that project.

**Pros:** simplest permissions story.  
**Cons:** Issue filing from outside a project breaks; Equipment double-booking across shows is hard; company Groups for notes become awkward.

### Position 4 — Company is a Project (shape **D**) — superseded

**Company is a Project.** **All tables are owned by Company** and can only be **created** by someone with Company permission to create tables. Shows (and templates) **enable** those tables; they do not own a second copy of the schema.

**Templates are projects** tucked under **Projects → Templates**, visible only to Company Admins. Creating a new Project can start **from a template**, **from scratch**, or **from any existing project**. Because every table is Company-owned, every table is available to templates — templates choose which tables to enable and how pages/fields are set up.

Visibility (refined):

- On **Company**: pages can list records across projects (e.g. “All Projects’ assets”), still **filtered by the viewer’s permissions** — you do not see rows you could not see in their home projects. That can make counts/summaries feel “thin” or uneven; see [Company pages](#company-pages-cross-project-presentation). *(Superseded 2026-12-12 by [Position 5](#position-5-two-spaces-two-permission-sets-nephi-2026-12-12): Company permissions alone decide what you see in the Company space.)*
- On a **show** where the table is enabled: you see records **linked to that show** (subject to show permissions).
- **Create on a show (answered):** yes. Line in the sand for now: a record created inside a project is available **there** and on **Company**; in the background it is linked to **Company + that project**. It does not appear on other shows unless linked further.

**Pros:** one table catalog for the whole studio; templates stay first-class; shopping + create-on-show both work; permissions stay project-shaped.  
**Cons:** Company-wide pages must gracefully handle per-project custom fields, divergent status lists, and permission-filtered gaps in summaries.

Full write-up: [§ D. Company is a Project](#d-company-is-a-project).

---

## D. Company is a Project

### Model

```
Projects
  ├── Company                    ← distinguished project (studio home)
  ├── Templates/                 ← folder; Company Admins only
  │     ├── Animation Feature    ← template = a project
  │     └── Episodic
  ├── Feature Film               ← started from template, scratch, or clone of another project
  └── Commercial

Tables (all owned by Company; created only with Company table-create permission)
  ├── Shot       enabled on Feature Film, Commercial, …
  ├── Asset      enabled where needed (library + shows)
  ├── Issue, Group, Equipment, Task, Note, …
  └── …          same catalog available to every template
```

**Create a table** = Company-permission action. Result: one Company-owned table definition.

**Enable table on a project** ≠ copy the table and ≠ show all records. The project may use **the same table** (nav, pages, pickers). Company-defined (system/owner) fields stay locked for borrowers; the project may **add custom columns** but may **not** change those owner fields.

**Link a record to a project** controls show-level visibility. Linking does **not** move table ownership and does **not** grant permissions by itself.

**Create a record on a show (sand line):** allowed. New row is linked in the background to **Company + creating project**. Visible on that project and on Company (permissions permitting). Not on sibling shows until explicitly linked.

### Record visibility **(answered)**

| Where you are | Table enabled? | Which records appear (before field permissions) |
| --- | --- | --- |
| **Company** | Always (owner) | Records linked to Company that you are **allowed to read** — including rows born on shows (bg-linked to Company + show). Not a privileges bypass. |
| Show (e.g. Feature Film) | Yes | Records **linked to Feature Film** that you may read |
| Show | No | Table not in nav / not usable here |

**Two ways rows get onto a show**

1. **Shop:** on a Company library page, filter/query, **link** existing records into the show (~12 of hundreds).
2. **Create on show:** add a new Asset (etc.) while in Feature Film → auto-linked to Company + Feature Film; stays off other shows until linked there too.

### How this lands on the hard use cases

| Use case | Under **D** |
| --- | --- |
| **I2** Anyone files an Issue with no show membership | Create Issue on **Company** (need Company permission that allows create — e.g. Default includes Issue create). Optionally link to a show later so that show’s Issue page lists it. |
| **I3** Bug spans two shows | One Issue owned by Company; linked to both shows; each show’s enabled Issue page shows it |
| **G2** Studio IT Group | Group table owned by Company; members listed there; enable Group on shows for pickers; expand-then-filter for notify still applies |
| **G3** “Enable IT on Feature Film” | Enable Group table (or that Group’s availability) on Feature Film — **picker/visibility**, not auto membership on Feature Film |
| **A3** Asset Library | Asset table owned by Company; “library” is just Company’s Asset pages; shows enable Asset and only see assets linked to them |
| **E1–E3** Equipment | Equipment owned by Company; link (or Booking) to shows; owner sees inventory; show sees linked/booked subset |
| **M1–M3** MeetingRoom | Same as Equipment; Company all-hands bookings live on Company with no show link |

### Record visibility mechanism **(answered — explicit link)**

Enablement ≠ visibility of rows. Of hundreds of Company Assets, Feature Film only sees the ones **linked** to it (e.g. ~12).

Default mechanism for catalog-style shared tables: **multi-link / “used by” on the record** (shop on the owner library page → link to show). Bookable tables (Equipment, MeetingRoom) may still use **child booking rows** as the link equivalent — same idea, time-ranged. Permissions always filter further on top of the linked set.

**Not** “enablement alone lists the whole library.” **Not** “permissions alone replace linking” for the shopping workflow (though permission conditions can still hide linked rows from some people).

### Schema layers on an enabled table **(answered)**

When Asset is owned by Company and enabled on Feature Film:

| Layer | Who controls it | Borrower may… |
| --- | --- | --- |
| **Owner / system fields** | Company (owner project) | Use them; **not** redefine, relabel-as-schema-owner, or delete them. Whether a field (e.g. Status) is system depends on how Company set the table up — often Status would *not* be system. |
| **Borrower custom fields** | Feature Film | **Add** show-specific columns on the enabled table for local workflow |
| **Records** | Owned on Company; linked into Feature Film | See/edit linked rows per Feature Film permissions (below), within field rules above |

### Permissions under **D** **(answered — borrower wins, system fields stay system)**

- Every person has **Company** membership (or equivalent) with a company Permission role.
- Show membership stays separate.
- **On a borrower page, the borrower project’s Permission role wins** for what members may do to fields they are allowed to touch.
- Borrower permissions **cannot override owner/system field protections** — if Company marked a field system (or otherwise owner-locked), Feature Film cannot make it editable by “giving Edit in the show Permission role,” and cannot change that field’s owner definition.
- Example: if Status is *not* system (likely), Feature Film may grant artists Edit on Status for linked Assets while they work the show. If Company made Status system/read-only for borrowers, show permissions cannot unlock it.

So the earlier Lena scenario resolves as: **Feature Film permissions apply on Feature Film**, gated by whether Status is an owner-locked field. Company Read on Status does not block her on the show unless the field itself is locked against borrower edit.

### Enablement vs link vs permission (four knobs)

| Knob | Means | Does not mean |
| --- | --- | --- |
| **Owner project** | Where the table lives; owns system/owner fields and the full record set | That every studio member can read every row |
| **Table enabled on project P** | P gets the same table (nav/pages/pickers); may add custom fields | That P sees all owner records; that P can change system fields |
| **Record linked to P** | Record appears in P’s list | Automatic permission grant; ownership transfer |
| **Permission role on P** | What a member of P may do **while in P**, within system-field limits | Ability to override owner/system field rules |

### Templates under **D** **(answered)**

- A **template is a project** living under **Projects → Templates**.
- That folder is visible **only to Company Admins** (permission-gated, not a separate object type).
- Templates use the **same toolset** as any project: enable Company tables, configure pages, fields, permissions starters, etc.
- **New Project** options: start from a **template**, **from scratch**, or **from any existing project**.
- **Clone from existing project (answered):** copy **config only** — enablement, pages, fields, permissions starters, and similar setup. **No records.** Same spirit as starting from a template.
- Because **all tables are Company-owned**, any table can appear in any template; the template only chooses enablement + page/field setup, not “which tables exist in the universe.”

### Risks / design debt to watch

1. **Company pages are hard** — cross-project lists must reconcile per-project custom fields, divergent statuses, and permission holes. See next section.
2. **Create-on-show sprawl** — every show-born Asset also sits on Company; library hygiene and naming matter.
3. **Nav** — Company vs Templates folder vs shows; Templates hidden from non-admins.
4. **Renaming / deleting Company** — forbidden; distinguished project.
5. **Who may enable a table on a show** — company admin, or producer with enough Company permission; templates can pre-enable.

### Company pages: cross-project presentation

Company-level pages (“All Assets”, “All Issues”, multi-project dashboards) are where shape **D** gets awkward. Permissions already say: **only show rows the viewer could see**. That is correct and can still feel broken (“I thought we had 400 assets; I see 37”) unless the UI explains it.

#### Permission-filtered lists

| Risk | Why it happens | Graceful presentation ideas |
| --- | --- | --- |
| Counts look “wrong” | Viewer lacks project membership or field read on many rows | Show **Matched for you** vs **Total in studio** only if the viewer is allowed to know the total (e.g. company admin). Otherwise: “37 assets you can access” with no fake grand total. |
| Empty-looking groups | Group-by Project hides projects you cannot see | Omit empty/inaccessible projects; optional note “Some projects are hidden by permissions.” |
| Partial threads / linked records | Can see Asset, not its Notes | Same as today inside a project — permission on related tables; don’t leak titles in summaries. |

#### Custom fields created on projects

Show-local columns (Feature Film adds `Hero scale`, Commercial adds `Spot length`) are **not** Company schema.

| Approach | Behavior on a Company “All Assets” page | Pros | Cons |
| --- | --- | --- | --- |
| **A. Owner fields only (default)** | Columns = Company/system fields shared by the table | Clean, stable | Loses show-specific data on rollups |
| **B. Union of all custom fields** | Extra columns appear; cells blank where that project never defined the field | Nothing hidden from admins | Wide, sparse, noisy; name collisions (`Priority` × 3) |
| **C. Union, namespaced** | Columns labeled `Feature Film · Hero scale` | Clear provenance | Still wide; bad for casual dashboards |
| **D. Page-configured extras** | Company page author **picks** which project custom fields to include (or a query field that reaches into one project) | Intentional | Setup cost; templates must teach it |
| **E. Drill-in, don’t union** | Company page stays shared columns; open a row → see that record’s project context / show-only fields on detail | Matches mental model | No cross-show sort on `Hero scale` |

**Answered (Nephi, 2026-12-11): the namespaced union (C) is expected at the Company level.** There is one table at Company, and everything rolls up into it even if it is messy. Fields a project has morphed or added show under the project's name: `lamplighter_status`, `monsters_status`, `monsters_fur_complexity`. Shared columns plus drill-in (**A + E**) remain the tidy default for a page author who does not want the wide view.

#### Status and other list values that differ by project

**Platform requirement (Nephi): support both ends of the spectrum — not one studio policy.**

| Studio posture | How they get it with our toolset | Common where |
| --- | --- | --- |
| **Company locks Status down** | Status (or its options) stays owner/system or otherwise restricted; project permissions cannot redefine values — **possible with the current permission / field-config framework** | Centralized pipelines, shared language across shows |
| **Each project customizes Status** | Company defines the field; each project gets its own validValues / order / look via project layers — **ultimate flexibility** | Feature animation (very common) |

Both are first-class. Templates and Company admins choose how locked or open a given field is; the product does not force one posture.

**Company-page rollups** still need a presentation rule when projects *did* diverge:

| Approach | Company summary / breakdown behavior | Pros | Cons |
| --- | --- | --- | --- |
| **1. Company canonical codes** | Breakdowns use the **table’s Company-level** valid values; project-only values map into an **Other** / show under their code with a project tint | Comparable charts when Company defines a shared core | Loses project-specific nuance |
| **2. Per-project series** | Chart is faceted: one stack per project, each with its own status set | Accurate when every show owns its workflow | Hard to read as one “studio pulse” |
| **3. Code union** | All codes ever used appear as buckets; missing = zero | Simple aggregation | Order/workflow meaning breaks; colors conflict |
| **4. Summary only on shared subset** | Only statuses in the **intersection** (or marked shared) participate in company %; rest in Other | Honest | Many rows fall into Other if shows diverge |

**Dashboard lean (when values diverge):** ship **1 + 2 as display modes** — default = canonical Company values + **Other** when a Company core exists; “By project” facet always available for per-show workflows. Never pretend two different workflows are one scale without an Other bucket (or a facet).

**Answered (Nephi, 2026-12-11):** when each project defines its own workflow, "% complete" means something different per project, so the Company dashboard is expected to carry **one widget per project** rather than one blended number.

Pill color/icon on a Company page: prefer **Company field definition** for shared codes; for project-only codes, use that project’s option look, and show project name in tooltip.

#### Summaries, dashboards, and “weird” views

Principles:

1. **Never invent rows the viewer cannot read** to make a chart look complete.
2. **Label the population:** “Assets you can access” / “Across N projects you can access.”
3. **Prefer shared schema on Company pages;** treat project custom fields as contextual, not default columns.
4. **Divergent lists → canonical + Other, or facet by project** — pick explicitly in the page/widget config.
5. **Empty state copy** when permissions hide most data: explain that sparseness may be permissions, not missing work (final copy TBD; avoid blaming the user).
6. **Admin-only studio totals** if we need true headcount for executives who have broad Company read.

Open product choices for later: whether Company pages are normal pages on the Company project (likely yes), and whether “All Projects” is a scope toggle on any page vs dedicated pages.

### Straw-man under **D**

| Table | Owner | Enabled on shows? | How records appear on a show | Notes |
| --- | --- | --- | --- | --- |
| Shot, Sequence, Version, Reel, Task, Note, … | **Company** | Via template / admin | Usually **create on show** (auto-link Company + show); rarely shop | Same catalog; enablement is the show-specific choice |
| Asset | **Company** | Via template / admin | **Shop** and/or **create on show** | Library page on Company; show sees linked subset |
| Issue | **Company** | Often yes | Create on Company and/or show; link | Anyone-file via Company permission still TBD |
| Group / Team | **Company** | Often yes | Create / enable for pickers | Notify still expand ∩ can-see |
| Equipment, MeetingRoom | **Company** | Often yes | Shop/link and/or bookings | |
| Person, Permission, … | Meta or Company | — | — | |

**Asset (answered):** example table only. Patterns (library, per-show usage, mix) = enablement + linking + permissions + templates — not multiple Asset table kinds. **All tables are Company-owned.**

---

## Review of shape D: gaps and responses (2026-12-11)

Claude reviewed the plan for logic gaps. Nephi's responses are recorded here.

| # | Gap | Nephi's response | Status |
| --- | --- | --- | --- |
| 1 | A record linked to two shows has one value per field, so an edit on one show changes it everywhere. | Intended. An artist rarely has permission to edit the Asset or Shot itself; they make versions and complete tasks, and the Asset or Shot mostly holds metadata. A Film admin who does have permission knows what they are doing. Permissions are per field, so key fields get locked down. | **Edits: answered.** Still open: a field whose value list differs per project (Status) on a record linked to two shows. See [Option B](#option-b-each-project-keeps-its-own-value). |
| 2 | Two rules for reading on Company pages contradict each other: "permissions where you stand" and "never see a row you could not see in its home project". | Good one. The framework must be water-tight. Possible assumptions: nothing is hidden from Company admins, and a completely confidential project runs in its own instance. Not sure yet. | **Answered 2026-12-12** by [Position 5](#position-5-two-spaces-two-permission-sets-nephi-2026-12-12): Company permissions alone decide in the Company space. |
| 3 | Linking is a grant in effect: it is what lets a show's people read and edit the record. Link, unlink, and "remove from this show" versus delete need their own permissions. | Not answered directly. From the answer to gap 5: checking out an Asset is a careful procedure done by admins. Later: anyone with delete permission can delete, with a warning when the record is linked to other projects. Proposal: every record has an owning `project`, and Issue-like tables add `additional_projects`. | **Mostly answered 2026-12-12** by [Position 5](#the-same-rule-through-one-persons-eyes-nephi-2026-12-12): the project link is set by the space and changed only at Company, with Company permission on that field. Delete is answered in outline; see [Delete and the owning project](#delete-and-the-owning-project-nephi-2026-12-12). A table's configuration decides whether it is Company-only, single project, multi-project with one owner, or true multi-project (placeholder). Still open: which delete rule (permission only, owning project, or owner deletes and guest removes). |
| 4 | "System" has two meanings: shipped with the product (today) and Company-defined and locked on shows (this plan). | Call Company fields something different, or let Company admins lock a Company field by making it read-only in the project permissions. | **Open.** See [Gap 4 in detail](#gap-4-in-detail-locking-a-company-field). |
| 5 | A show that shops an asset gets the row only, not its tasks, versions, or notes. | Intended, and good in a film environment. The new film wants the metadata and adds its own versions and tasks. If it needs the latest version, that version is linked to the project too. Most sequels will create a new asset with the same name; projects get the choice. | **Answered.** See [Option C](#option-c-copy-to-project) for the "create new" path. |
| 6 | Bookings cannot be the link: a show must already see the camera to book it. | Equipment and rooms live at Company, and Company permissions give project people access. | **Answered 2026-12-12** by [Position 5](#position-5-two-spaces-two-permission-sets-nephi-2026-12-12). |
| 7 | Company-only table creation versus "every project is free to evolve". | One table at the Company level. Each project morphs it within what Company allows, and should *appear* to do its own thing. Most project admins are also Company admins; a studio that wants a Company admin as a check can have that. Company chooses anywhere from lock everything down to a complete free-for-all. | **Answered.** See [Option E](#option-e-project-admins-start-tables). |
| 8a | Template sample records land on Company rollups. | Filter them out in the page query. Expected and acceptable. | **Answered.** |
| 8b | A shopped record collides with a name that must be unique in the project. | Error message: one or the other has to be renamed. | **Answered.** |
| 8c | Grouping by project double-counts records linked to several projects. | Accepted. Admins meet this in every multi-link situation and know how to handle it. | **Answered.** |
| 8d | Project membership is the one link that must grant access, so it sits outside the link mechanism. | Not yet discussed. | **Open.** |
| 8e | A config-only clone: are the links to library records (a sequel's cast) config or records? | Not yet discussed. | **Open.** |

### Gap 2 in detail: who sees what on Company pages

**Nephi's proposed assumptions**

1. Nothing is hidden from Company admins. They could give themselves permission on any project anyway.
2. A completely confidential project spins up its own instance of the app.

**Claude's thinking**

Assumption 1 holds, and it removes half the problem. What it leaves is everyone at the Company level who is *not* an admin: an Executive, Accounting, a producer shopping the library.

A single rule would cover them and leave nothing ambiguous:

> Permissions are always the Permission role of the project you are standing in. On a Company page that is your Company Permission role, and nothing else.

- The second rule ("never see a row you could not see in its home project") stops being a platform rule. A studio that wants it writes it as a condition on the non-admin Company Permission roles, for example "read Assets when Projects includes one of my projects".
- A row linked to two shows is never ambiguous: on Lamplighter, Lamplighter's set applies; on Monsters, Monsters' set; on Company, the Company set.
- The consequence to accept: someone can see a field on a Company page that is hidden from them on a show, if their Company Permission role grants it. That grant was deliberate.

Assumption 2 is expensive as a general answer. People who work on both shows get two logins, two inboxes, and two timecards, and the two instances share no library and no cross-show planning. Service studios take confidential client work routinely, so "a new instance per confidential show" would be common, not rare. A cheaper split:

- **Ordinary confidential show:** a normal project. Non-members cannot see it; Company admins can. Membership and Company permission conditions do the work.
- **Separate instance:** only when a contract says even the studio's own admins may not see the data.

**Answered under [Position 5](#position-5-two-spaces-two-permission-sets-nephi-2026-12-12) (2026-12-12)**

1. The single rule holds: Company permissions alone decide in the Company space.
2. Anyone with Company read on a table sees its records there, including those linked to projects they are not on.
3. A producer shopping the library sees whatever their Company permissions allow. A studio that wants a curated shelf uses the Light version of [Option A](#option-a-publish-to-company).

### Gap 4 in detail: locking a Company field

**Question (Nephi):** would it be enough to say that Company admins can lock a Company field by making it read-only in the project permissions?

**Answer:** for values, yes. For the field's definition, no.

- **Values.** Read-only in the project's Permission roles stops anyone on the show changing what a record holds. This works only if a project admin cannot loosen that permission again. The existing rule that permissions can only restrict, never widen, what the layer above allows gives this, provided the lock is set from the Company side.
- **Definition.** Permissions on records do not cover relabeling the field, hiding it, or changing its list of values. That is configuration. A studio that locks Status needs "projects may not change this field's values"; a free-for-all studio needs the opposite. So each Company field needs a setting for what a project may change: label, visibility, values.

Naming proposal: keep **system** for what ships with the product. Call these **Company fields**, and call the restriction **locked**. No new field type is needed.

---

## Options to evaluate

Raised in the 2026-12-11 review. The letters are separate from shapes A to D at the top of this doc. Each section gives real-life use cases to judge it by. Show names are examples: Lamplighter, its sequel Lamplighter 2, and Monsters.

### Option A: Publish to Company

**What it is.** A record created on a show is not on the Company library shelf until someone publishes it. Two strengths:

- **Strict:** the record has no Company link until it is published. This reverses the line in the sand (show-born records are linked to Company in the background). Studio-wide rollups become multi-project pages.
- **Light:** the line in the sand stays. The table gets a Library checkbox. The library page is a page query (Library is checked), and non-admin Company Permission roles read the table only when Library is checked. This is the same pattern as filtering template sample records out in the page query.

| Real-life situation | Without publish | With publish |
| --- | --- | --- |
| Lamplighter builds 900 assets. Forty are hero characters and sets; the rest are one-off props like `crate_03_broken`. | The library lists all 900, plus Monsters' 1,100. Shopping means wading through props. | The asset supervisor publishes the forty when they are approved. The library is a curated shelf. |
| A sequel producer shops Hero while Lamplighter is still mid-rig. | A half-built asset can be linked, and the sequel starts from an unstable base. | Only published assets are on the shelf. |
| The studio takes an unannounced client job, Kestrel, with fifteen named staff. | A Monsters producer shopping the library sees Kestrel's character names. | Kestrel's assets stay on Kestrel until someone publishes them, which is probably never. |
| The head of production wants every asset on every show. | The Company page shows them all. | Strict: a multi-project page. Light: a Company admin page without the Library filter. |

**Cost.** One more step for whoever curates the library. Strict changes a decision already made. Light depends on the permission condition being set correctly in the template.

**Decision needed.** Strict, Light, or neither. Claude's lean: Light. It is built from tools we already have and keeps the line in the sand.

### Option B: Each project keeps its own value

**What it is.** For each field, Company decides whether it holds one value everywhere (shared) or each project keeps its own. The Company-level names Nephi described (`lamplighter_status`, `monsters_status`) already imply this: a field a project has morphed is that project's own column, so a record linked to two shows carries a value for each.

| Real-life situation | One shared value | Each project keeps its own |
| --- | --- | --- |
| Hero is Final on Lamplighter. Lamplighter 2 links Hero to re-rig the character. | Lamplighter 2 sets Status to Not started. The finished film's Hero now reads Not started and its % complete drops. | `lamplighter_status` is Final and `lamplighter2_status` is Not started. Both are true. |
| The feature uses seven Asset statuses and the commercials team uses three. A set is linked to both. | The feature's In Layout is not in the commercial's list, so the commercial shows a value it does not have. | Each show picks from its own list. |
| Monsters adds Fur complexity to Assets. Lamplighter has no fur. | Not applicable: the field exists on Monsters only. | Same. Company sees it as `monsters_fur_complexity`. |
| Someone fixes a typo in Hero's name. | Fixed once, everywhere. This is what a shared field is for. | Not wanted here: the name should stay shared. |
| A studio wants one Status language across every show. | Company keeps Status shared and locked. No per-project columns appear. | Not used. |

**Cost.** Company pages get wide (accepted). Each field needs the shared or per-project choice, with a sensible default. How the values are stored is an engineering choice that does not change the behavior above.

**A rule to consider.** A field is shared until a project morphs it; morphing gives that project its own column. Records on one project only, which is most Shots, never notice the difference.

**Decision needed.** Adopt the rule? If so, what is the default for a new Company field?

**Update 2026-12-12.** [Position 5](#position-5-two-spaces-two-permission-sets-nephi-2026-12-12) narrows this option. Status stays one field with one value per record, and each project picks its values from a company-wide list. Per-project columns remain for custom fields a project adds (`monsters_fur_complexity`).

### Option C: Copy to project

**What it is.** A second action beside Link. Copy creates a new record on the show, filled in from the original, with a "Copied from" link back to it. Nephi expects most sequels to create a new asset with the same name; this is that path without the retyping and with the lineage kept.

| Real-life situation | Link | Copy |
| --- | --- | --- |
| In the sequel Hero is ten years older: new model, new description, new type tags. | Editing Hero's metadata changes the first film's record. | Lamplighter 2 has its own Hero. The first film is untouched, and Copied from shows where it started. |
| Lamplighter is delivered and archived, so it is read-only. Lamplighter 2 wants Hero. | Either the archived record can still change, or the sequel cannot edit it. | The sequel edits its own record. |
| The promo team needs a low-resolution Hero for a thirty-second spot. | The shared metadata is wrong for the promo version. | Copy, then change freely. |
| The sequel keeps Hero exactly as is. | Right choice: one record, one truth. | A needless duplicate. |
| Alexa #3, the Dailies Theatre, the IT Group. | The only correct choice. | A copy would say a second camera exists. Copy should be off for tables like these. |

**Cost.** Copies drift apart. "Which shows use Hero" has to be read through Copied from. Pulling a later library fix into the copies would be a later feature.

**Decision needed.** Offer Copy beside Link? Can it be turned off per table?

### Option D: Parent projects

**What it is.** A project can sit under another project, not only under Company. Company is simply the top. A parent can hold a library and permissions for the projects under it.

| Real-life situation | Two levels (Company, project) | Parent projects |
| --- | --- | --- |
| Lamplighter, Lamplighter 2, and the shorts share a cast. The studio also makes Monsters. | The cast sits in the studio-wide library, and Monsters producers see it when they shop. | A Lamplighter franchise parent holds the cast. Only its shows shop there. |
| Features and Commercials are divisions with their own heads, templates, and admins. | Every division admin has to be a Company admin to manage templates and tables. | A division admin manages the division's shows, with Company above. |
| A service studio runs three shows for one client under one confidentiality agreement. | Membership is managed show by show, three times. | A client parent has one membership list for its three shows. |
| A series has seasons and episodes that share season assets. | Episodes are a table inside one project. This works today. | Seasons become child projects, useful when seasons have different crews and budgets. |

**Cost.** Rules for how permissions pass from parent to child, a deeper navigation, and more to teach. Folders already group projects in the navigation, but a folder holds no library and no permissions.

**Decision needed.** Not needed for launch. The only decision now is whether to store a parent on every project, with Company as the top, so that two levels are not hard-coded.

### Option E: Project admins start tables

**Nephi's position (2026-12-11).** There is one table at the Company level. Projects morph it within what Company allows and should appear to do their own thing. So the option as first raised (tables that belong to one project and are later promoted to Company) is set aside. What remains is who may start a Company table, and how the catalog stays tidy.

| Real-life situation | Lock-down studio | Open studio |
| --- | --- | --- |
| Monsters adds motion capture mid-production and needs a Mocap sessions table this week. | The project admin asks a Company admin, who creates it and enables it on Monsters. | Company has granted Create tables to project admins. The table is a Company table from birth, enabled only on Monsters. To Monsters it looks like their own. |
| Lamplighter tries a Color scripts table for two weeks and drops it. | Rare, because a Company admin had to agree first. | The catalog shows the table as enabled on no projects, and a Company admin retires it. |
| Monsters and Lamplighter both want Deliveries, one to a client and one to a finishing house, with different fields. | The second one gets the name-collision error and is renamed. | Same error, or both use one Deliveries table and each adds its own fields ([Option B](#option-b-each-project-keeps-its-own-value)). |
| Next year another show wants Mocap sessions. | It is already in the catalog. Enable it. | Same. No promotion step exists or is needed. |

**Cost.** The catalog grows in open studios, so it needs a way to retire a table and to show where each table is enabled.

**Decision needed.** Is Create tables a Company permission that can be granted to project admins? That would fit the range from lock-down to free-for-all. Do we need a retire-table action?

---

## Position 5: two spaces, two Permission roles (Nephi, 2026-12-12)

Superseded 2026-12-15 by [Position 7](#position-7-company-owns-the-database-projects-govern-their-records-nephi-2026-12-15). Builds on shape D. It has two parts: which permissions apply where, and one table everywhere.

### Part 1: the space decides the permissions

- The **Company space** is governed strictly by a person's Company permissions.
- A **project space** is governed strictly by that person's permissions on that project.
- Never both, and never a blend.

Shared things live at the Company level: Issues, Groups, Equipment, conference rooms, company cars. Company permissions are how the right project people get access to those records.

Anything put on a Company page is assumed to be intentional: done by Company admins, knowing that anyone with at least read access will see it, including records linked to projects the viewer is not on. Company is the one space where records from no project, several projects, or a secret project can be seen side by side. That gives shared resources the visibility they need across all projects.

**Examples (Nephi)**

- I have read-only access to conference rooms at Company. I can see that Conference Room 4 is booked by John from Lamplighter, although I have no permission in Lamplighter and cannot see it in the left navigation. If I click through to a record that lives inside Lamplighter, I am denied.
- Inside NephiFilm, where I am an admin, I see everything, including every conference room booking my project made, on our project's Meetings page.
- With read-only access to the CompanyCar table, I can see that the Mercedes is booked out, and to whom.

**What this settles**

| Earlier question | Under Position 5 |
| --- | --- |
| Gap 2: which rule decides what you see on a Company page | **Answered.** Company permissions alone. This is the single rule proposed in [Gap 2 in detail](#gap-2-in-detail-who-sees-what-on-company-pages). |
| A row linked to two shows with different permissions | The space you are in decides. Never ambiguous. |
| Gap 6: a show must see a camera before it can book it | Company permission is what makes the camera or room available to a project's people. The booking carries the project link and shows on the project's page. No separate availability link is needed. |
| Groups: project-based or Company-wide | Groups live at Company. Company read on Groups lets a person see and address them. Delivery is still limited to the members who can open the note. |
| The line in the sand (show-born records linked to Company in the background) | No longer needed as a mechanism. The Company space can show any record of a table; what a person sees there is the page's query plus their Company permissions. Records carry project links only. |
| [Option A](#option-a-publish-to-company) | Strict is out, because Company can see everything. Light (a Library checkbox, a page filter, and a permission condition) fits as is. |

**How "denied" works.** No special rule is needed. A link opens the record in the space you are in. In the Company space that takes Company read on the record's table; in a project space it takes membership and the record being linked to that project. With neither, you are denied.

#### The same rule through one person's eyes (Nephi, 2026-12-12)

- All pages and records at the Company level are governed by my Company permissions.
- All pages and records at a project level are governed by my project permissions.

Take a person with read-only Company permissions who is an admin on one project.

| Where I am | What I see | What I can do |
| --- | --- | --- |
| Company: All Shots | Every project's shots | Read only, even for shots of the project where I am an admin. |
| My project: Shots | Only my project's shots | Edit them, create custom fields, and the rest of what a project admin does. |
| Company: Issues | Every Issue, across all projects | Read only. |
| My project: Issues | Only my project's Issues | Update them. |

**The project link follows the space.**

- A record created inside a project gets that project's link automatically. Nobody can change it from inside the project, not even a project admin.
- Changing which projects a record is linked to is a Company action. A Company admin can create a Shot and link it to any project, or update the project links on an Issue.

**What follows from this (Claude)**

| Consequence | Detail |
| --- | --- |
| Most of gap 3 is answered | Linking and unlinking are edits to the project link field, made in the Company space with Company permission on that field. No separate link or unlink permission is needed. |
| Shopping still works | A producer shops on the Company Asset page, as described earlier. That takes Company edit on Asset's project link field. Permissions are per field, so a studio can grant producers that one field at Company and nothing else. |
| No "remove from this show" inside a project | A project cannot unlink a record. It asks someone with the Company permission, or deletes the record if its project permissions allow. |
| Delete inside a project | **Answered 2026-12-12**, see [Delete and the owning project](#delete-and-the-owning-project-nephi-2026-12-12). |
| A record with no project link | It is seen only in the Company space. A studio-wide Issue such as "the Wi-Fi is down" is an example. Under the proposal below, that Issue's `project` is Company. |
| Filing an Issue | Inside a project it takes project create on Issue, and the Issue gets that project's link. At Company it takes Company create on Issue. "Anyone can file" means both defaults allow create. |
| Already true in the prototype | The Project field cannot be edited in a cell today. |

#### Delete and the owning project (Nephi, 2026-12-12)

**Inside a project, the list is filtered.** A record shows when its project is this project. On a table that can link to several projects, a record also shows when this project is one of its linked projects. The filter is always on, and pages can filter further.

**Question 1: Delete of a record linked to several projects.** Anyone with delete permission on the table, in the space they are in, can delete. An admin deleting a record linked to several projects is expected to be careful. When the record is also linked to another project, the confirmation warns first. Proposed wording, corrected from a comma splice into two sentences: "This Issue is also linked to Project C. Are you sure you want to delete it?"

**Question 2: a way from a read-only Company page to the same record in the project.** Nothing special for now. The person opens the record in their project themselves.

**Question 3: how a record belongs to projects.**

Proposal, for debate: every record has `project`, one project, and the project named there is the record's **owning project**. A table whose records can belong to more than one project, such as Issue, also has `additional_projects`. Inside a project, a record shows when `project` is this project, or when `additional_projects` includes this project. A record created inside a project gets that project in `project`. The owning project is what decides who may delete. Nephi asks whether this is the better answer to Question 1.

**Decided 2026-12-12 (Nephi): the table's configuration decides.** `project` and `additional_projects` are not fields on every table. Whoever configures a table chooses how its records belong to projects:

| Kind | Fields | Meaning |
| --- | --- | --- |
| **Company only** | Neither | The records belong to no project. They are seen in the Company space. |
| **Single project** | `project` | Each record belongs to one project. |
| **Multi-project, one owner** | `project` and `additional_projects` | One project owns the record. The others in `additional_projects` also see it. |
| **True multi-project** | Placeholder | Nephi marked this scenario as a placeholder. What it stores, and whether any project owns the record, is still to be filled in. |

**The warning and projects the person cannot see (decided 2026-12-12).** The warning does not name a project the person deleting cannot see. It says "and 2 other projects" for those.

**How this fits what is already decided (Claude)**

| Point | Reading |
| --- | --- |
| Company-only tables | Groups, Equipment, and conference rooms fit here if they are configured as Company only. They stay in the Company space, and a booking or a note links to them. If a studio instead wants a room's bookings to show inside each project, that table is configured as multi-project. |
| A record created in the Company space, on a table that has `project` | It gets Company in `project`, so Company owns it. This fits Company being a project. |
| Changing links is a Company action | Adding or removing an additional project happens at Company, with Company permission on `additional_projects`. The owning project changes only by a Company action too. |
| Shopping for an Asset | Linking a library Asset to a show adds the show to `additional_projects`. The Asset stays owned by Company, or by the project that created it. |

**Who may delete: three rules to choose from**

| Rule | Who may delete | For | Against |
| --- | --- | --- | --- |
| **A. Permission only** (Question 1 as first answered) | Anyone with delete permission on the table, in a space where they can see the record. | One rule. Matches "anyone with permission can delete." | An admin on a guest project can delete a record that another project owns, and a library Asset owned by Company. |
| **B. The owning project** | Inside a project, delete works only when `project` is this project. At Company, Company delete permission decides. A guest project that wants the record gone asks the owner, or asks Company to remove it from `additional_projects`. | Clear ownership. A guest project cannot destroy another project's record or a Company library record. | A guest project cannot clean up a record it no longer wants. Someone must act for it. |
| **C. Owner deletes, guest removes** | Same as B, and a guest project with delete permission may remove its own project from `additional_projects`. The record stays for everyone else. | Each project can tidy its own lists. This is the "remove from this show" that a project cannot do today. | A new action inside a project that changes a link. It needs a name and a place in the Permission role. |

Claude's lean: B, with the warning from Question 1 kept for the owning project and for Company, because the owner also needs to know the record is shared. C is worth adding if guest projects turn out to need it. Under A, the warning does the most work.

On a Company-only table there is no owning project, so delete follows Company delete permission. On a single-project table, rule B and rule A give the same result inside the project, because every record the person sees belongs to that project. The choice between the rules matters on multi-project tables.

**Warning wording.** Name the other linked projects the person can see, and count the rest: "This Issue is also linked to Project C and 2 other projects. Are you sure you want to delete it?" When the person can see none of the others: "This Issue is also linked to 2 other projects. Are you sure you want to delete it?" Use "1 other project" when the count is one.

**Names.** `project` is the system field in the schema today, so it keeps that name unless Nephi decides otherwise. `additional_projects` follows the naming convention: snake_case, and no `Id` suffix on a link field. Because the table configuration adds these fields, they are part of how a table is set up, not fields every table carries.

**Issues today.** The Issue table in the prototype has one field, `projects`, which links to several projects and has no owning project. Configured as multi-project with one owner, it becomes `project` plus `additional_projects`.

#### The four kinds of table, weighed (Claude, 2026-12-12)

| For | Why |
| --- | --- |
| It matches "very few system things" | A table gets project fields because someone configured it that way, the way a studio would build it. |
| One table can serve different studios | One studio keeps Equipment Company-only. Another shares Assets with several shows and keeps one owner. The template decides. |
| The rules stay predictable | Each kind has one visibility rule inside a project, so an admin can tell from the table's configuration which records a project will see. |

| Against | Why | What would soften it |
| --- | --- | --- |
| Changing the kind later moves data | Turning a single-project table into multi-project with one owner adds a field. Turning it back has to put the additional projects somewhere. | Allow a change only when no record would lose a link, or ask where the links should go. |
| Company-only records inside a project | A Company-only table has no project field, so the project filter has nothing to match. | Company-only records show inside a project only through a link from a record that belongs to that project, such as a booking. |
| True multi-project has no owner | Rules B and C depend on an owner. Without one, delete falls back to rule A and the warning. | Fill in the placeholder before deciding the delete rule for that kind. |

**Open on the four kinds**

1. True multi-project: what does a record store, and does any project own it? Held as a placeholder.
2. Who may choose or change a table's kind: the person who can configure the table at Company?
3. Can the kind change after records exist?

### Part 2: one table everywhere

A table is the same table across all projects: one Shot table, one Asset table.

The tension: executives want a status report across all shots of all projects, and every project wants statuses and custom fields that differ from the others.

Custom fields that overlap between projects are accepted. We want projects to have that ability, and we rely on the judgement of admins to keep it under control.

#### How a branched Status works

**Question (Nephi):** do we keep all statuses across all projects and show each project only the ones it picked, so each project thinks it is using its own set?

**Answer: yes.** One Status field, one company-wide list of values, and each project sees its own picks in its own order.

```
Shot.status: one field on the one Shot table

Values (company-wide list)
  id   name        belongs to    counts as (Company status)
  s1   Final       Company       FINAL
  s2   Done        Project A     FINAL
  s3   Complete    Project B     FINAL
  s4   In Layout   Project A     IN PROGRESS

Project A shows, in order:  ... In Layout, Done
Project B shows, in order:  ... Complete

A shot record stores one value:  status = s2
```

- **A record stores the value's hidden id.** Renames are safe, as they are today.
- **Every value belongs to Company or to one project.** A project that adds Blocked creates a value of its own; editing or removing it never reaches another project. Two projects can each have a Done with different colors, because they are different values.
- **Lock-down to free-for-all is one setting on the field:** may projects add their own values, or only pick from Company's? This is the "what may a project change" setting from [Gap 4 in detail](#gap-4-in-detail-locking-a-company-field).
- **A record linked to two shows has one Status.** If Hero holds Project A's Done, Project B shows it as that value with its own look, and offers Project B's list when someone changes it. Per-show progress on a shared asset comes from that show's tasks, which belong to one show.
- **Existing design.** `architecture.md` section 4.5 first described this (status values as rows in a company-level table, with a valid-values list per layer). The prototype later moved to each project owning a copy of its statuses. The sketch keeps both properties: one list, and every value has an owner.

#### Company-wide status reports: three ways

| Way | How it works | For | Against |
| --- | --- | --- | --- |
| **1. Company formula** (Nephi's proposal) | A Company calculated field, `company_status`: if the project is A and status is Done, FINAL; if the project is B and status is Complete, FINAL; and so on. | Works with calculated fields we already have. Nothing new to build. | One clause per project per status. Someone at Company must edit it every time a project adds a status, and a missed status drops out of the report silently. |
| **2. "Counts as" on each value** | Each status value says which Company status it counts as. Whoever adds a status picks that at the same moment. Values with no pick show in an Unmapped group. | Maintained where the status is defined. Nothing drops out silently. | A new concept. The Company statuses must stay client-defined, to keep the decision that order is the only meaning the platform gives a status. |
| **3. One widget per project** (already accepted) | No unification. Each project reports its own % complete in its own terms. | Always true to each project. | No single studio number. |

Claude's lean: way 1 proves the idea with what exists; way 2 is the form to aim for; way 3 stays available regardless.

### Merits

| For | Why it matters |
| --- | --- |
| Water-tight and teachable | One sentence covers every case: the space you are in decides. No row is ever judged by two Permission roles. |
| Shared resources work | Double bookings and "who has the camera" can only be seen if one space sees across every project, secret ones included. |
| No new mechanisms | Confidentiality is: do not put it on a Company page, or do not grant Company read. Availability is a Company permission. |
| One table | One catalog, one API shape per table, and every record of a kind can be rolled up. |
| Full range of studio styles | Lock-down and free-for-all are settings on Company fields and Company permissions, not different products. |

| Against | Why it matters | What would soften it |
| --- | --- | --- |
| Company read on a table means every project's records | Company read on Shots shows a secret show's shots. The exposure is one checkbox away. | Production tables stay hidden in the default Company permission. The permission editor says plainly what Company read covers. Conditions such as "Projects includes one of my projects" remain available. |
| Events at Company show every project's activity | The Event table records old and new values for everything. Today's example Executive and Accounting permissions can read it. | Nephi: admins will likely deny access to Events to everyone but Admins. Templates should ship that way. |
| Names show through links | The viewer in the conference room example learns that Lamplighter exists and who is on it. A link to a secret shot shows the shot's name. | Accepted by this position. Studios use code names. The page author chooses which fields a Company page shows, and a Company permission can hide a link field. |
| The same record behaves differently in two spaces | A project admin can edit a shot on the project page but only read it on Company's All Shots page. | Intended: this is the rule itself. The blocked cell says why, as blocked cells do today. |
| Two Permission roles to maintain per person | Project people need Company permissions for Groups, Equipment, and rooms as well as their project permissions. Every artist needs Company read on Groups to address a note to one. | Put these in the default Company permission that templates ship. |
| The one table grows without limit | Twenty shows adding thirty fields each is six hundred fields on Shot at the Company level. | Accepted. Field lists at Company group by project, and an archived project's fields leave with it. |
| No company-wide order for Status | Order is per project, so sorting or a kanban by Status on a Company page has no natural order. | Sort and group by `company_status`, or by project and then status. |
| Names are ambiguous at Company | The API accepts a status by its name, and two projects can both have Done. | At the Company level the API takes the id, or the name with its project. |

### Mitigating factor: a construct admins understand (Nephi, 2026-12-12)

**Nephi's argument.** The risks above exist, but a simple construct that admins understand is itself a mitigating factor. An admin who understands the rule will set it up safely. For example, admins will likely deny access to Events to everyone but Admins.

**Claude's view: agreed, with one condition.**

- **Why it mitigates.** Permission leaks mostly come from rules that admins cannot predict. Here an admin can work out what any person sees from two questions: which space are they in, and what is their permission in that space? That makes a setup easy to check, and a mistake easy to find.
- **What it does not do.** It lowers the chance of a mistake. It does not shrink what one mistake exposes: Company read on Shots still shows every project's shots.
- **The condition: safe starting points.** The templates we ship should start closed at Company: Events readable by Admins only, and production tables hidden in the default Company permission. The permission editor should say plainly that Company read on a table covers every project's records.

### Open under Position 5

1. ~~A link to a record you cannot open: show its name (as in the conference room example) or a placeholder?~~ **Answered 2026-12-13:** the link stays visible as the non-hyperlinked text "restricted", with the tooltip "You do not have permission to this link. Contact your Admin for more information."
2. If you cannot read a record in the space you are in but can in another, does the link take you there, or deny you? **Answered 2026-12-12 for editing:** a project admin reading their own shot on All Shots gets nothing special. They open it in their project themselves. Still open: whether a link to a record you cannot read in this space takes you to a space where you can.
3. Company-wide status reports: way 1, way 2, or both?
4. May a project add its own Status values by default, or does a new Company field start locked?
5. Does Search follow the same rule: results in the Company space by Company permissions, in a project by project permissions?
6. ~~Inside a project, what does Delete do to a record that is also linked to another project?~~ **Answered in outline:** anyone with delete permission can delete, after a warning that names the other linked projects. **Still open:** whether delete inside a project is limited to records this project owns.
7. ~~The project link field name, and one project versus many.~~ **Answered:** the table's configuration decides. Company only (neither field), single project (`project`), multi-project with one owner (`project` and `additional_projects`), or true multi-project (placeholder).
8. ~~If the warning names other linked projects, does it name a project the person deleting cannot see?~~ **Answered:** no. It says "and 2 other projects" for those.
9. May a guest project remove itself from `additional_projects`?
10. True multi-project: what does a record store, and does any project own it?
11. Who may choose or change a table's project kind, and can it change after records exist?

---

## Position 6: the record's project decides (Nephi, 2026-12-13, for debate)

Superseded 2026-12-15 by [Position 7](#position-7-company-owns-the-database-projects-govern-their-records-nephi-2026-12-15). Position 7 keeps the record rule and puts schema ownership at Company.

### The rule

- A table either has a system `project` link field, or it does not.
- If the record has a `project`, that project's permissions apply. A person has one permission role per project, and one Company role.
- A person with edit permission on `project` may change it. Changing it so the record leaves this project shows a warning that the record will be filtered out of the project. Admins, likely the only people allowed to edit that field, are trusted to have a reason.
- This is the same whether the record is viewed in the Company section or in the Project section.
- Company permissions apply everywhere else: tables without the `project` field, and records whose `project` is empty.
- Every table is available at Company level, both tables that have the system `project` field and tables that do not.
- A record created inside a project gets that project's link automatically.
- A project space holds only project-based records: records whose `project` is this project. Every page query in a project implies, and shows, `Project is current_project`. Project records may link to non-project or Company tables. Records with no project, mixed projects, or only a Company life live in the Company space.
- When a page omits records the viewer cannot see, the page says so at the top, for example: "Shots — 131 shots, grouped by Sequence. Excludes 15 restricted Shots." That tells the viewer whether they have the complete set.

### Record-level and field-level

Position 6 is both. At the **record** level, `Record.project` chooses which Permission role applies: that project's role, or the person's one Company role when there is no project. At the **field** level, that role still sets Hidden, Read, Create, Edit, and Delete per field, including conditions such as read only when `Timecard.person` is `current_person`. A link to a restricted record stays visible as `restricted` and does not reveal its name.

### Examples (Nephi)

- Issues have `Issue.project`.
- If IT creates an Issue inside the Company section, it gets no `Issue.project`, and it is not seen inside any project.
- If an Issue is created inside the Lamplighter project, it is seen there and on the Company's Issues page.
- Equipment has no `Equipment.project`. EquipmentBookings has `EquipmentBookings.project`, and also `EquipmentBookings.equipment`.
- People has no project link. The Permission table has none either.
- Timecard has no project link. TimeCardEntry does, because a person may work across several projects.

### How this differs from Position 5

Position 5 lets the space decide. Company pages use Company permissions, even for a shot of a project where the viewer is an admin, and that admin edits the same shot only inside the project. Position 6 lets the record decide. The same project admin would use that project's permissions on the Company's All Shots page, and could edit there if the project role allows it.

A Company admin who has no role on a project would not gain read access to that project's records merely by opening a Company page. Company pages would mix Permission roles from row to row: each record with a project uses the viewer's role on that project, and each record without one uses Company permissions.

A record created in the Company section can stay without a project. It then uses Company permissions and does not appear inside any project. Position 5 treats Company as the place where shared records are meant to be seen by Company permission, including records linked to projects the viewer is not on.

A project page shows only records whose `project` is this project; that filter is implied and shown as `Project is current_project`. A Company page of a table that has `project` shows records with any project, and records with none, each under the permission that record calls for. Non-project and mixed-project records belong in the Company space.

### Answers (Nephi, 2026-12-14)

1. A table with no `project` field is governed by Company permissions, in the Company space and wherever those records appear. Project pages do not list those records as their primary rows (see the project-only-records rule above). Example: a Company page of Timecards for people on Lamplighter, queried through `Timecard.person`, is governed by Company permissions. An artist whose Company permission lets them see only their own timecards can open that page and sees only their own. The condition is read only when `Timecard.person` is `current_person`. A Lamplighter project page may still *link* to a Timecard from a project record; it does not become a Timecards page of company rows.
2. One `project` link is one project. Multi-project records can live in the Company space. An admin may add a custom multi-link field, `additional_projects`, if they want it. That is part of giving admins room to configure the studio, including choices that can go wrong.
3. If permissions allow editing `project`, the edit is allowed. A warning says the record will be filtered out of the project. Admins are trusted to have a good reason.
4. No project permission means the person cannot see that record. A Company page shows only the records the viewer is allowed to see. A record whose project the viewer has no role on is omitted. The page states how many restricted records it excluded.
5. Search and reports on a Company page follow the same per-record rule, so a result does not show a name the row itself would hide.
6. A person holds one Company role, and one Project role per project.

**Names.** A link field uses snake_case and has no `Id` suffix. A link to a person is named for what it means, as `assigned_to`, `created_by`, and `reported_by` already are. The person a timecard belongs to is `Timecard.person`, not `Timecard.link_person`. The token for the signed-in person is `current_person`.

### Scorecard (Claude, 2026-12-15)

Scale 1–10, 10 best. Positions 1–3 are early shapes; 4–7 are the fuller models. Scores weigh the debate as written, not a shipped product. Position 7 added 2026-12-15.

| Criterion | Pos 1 | Pos 2 | Pos 3 | Pos 4 | Pos 5 | Pos 6 | Pos 7 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **a. Ease to understand and implement** | 7 | 5 | 9 | 4 | 8 | 7 | 7 |
| **b. Technical feasibility** | 8 | 7 | 9 | 5 | 8 | 6 | 6 |
| **c. Ability to handle use cases** | 5 | 8 | 3 | 8 | 7 | 9 | 9 |
| **d. Security (no leaks; secrets possible)** | 7 | 6 | 8 | 5 | 5 | 9 | 9 |
| **e. Practicality (complexity vs coverage)** | 6 | 7 | 4 | 6 | 7 | 8 | 9 |
| **Mean** | **6.6** | **6.6** | **6.6** | **5.6** | **7.0** | **7.8** | **8.0** |

**Notes on the scores**

- **a.** Position 3 is the easiest story ("everything is a project"). Position 5 is almost as easy ("the space decides"). Position 6 stays teachable ("the record's project decides") but a Company page can mix Permission roles from row to row. Position 7 keeps that record rule and adds one ownership sentence: Company owns the schema, and the record's project governs that record. The extra sentence is teachable, and a Company page still mixes Permission roles, so Position 7 matches Position 6 here. Position 4's enablement and ownership story is the hardest to explain.
- **b.** Position 3 and 1 are straightforward to enforce. Position 6 needs per-row permission checks and an accurate "excludes N restricted" count on every page, search, and report, so it scores lower on feasibility than Position 5 even though both are buildable. Position 7 inherits those same checks. Locking schema changes to Company permission is a simple gate. Position 4's borrower/owner linking is the heaviest.
- **c.** Position 3 fails Issues-from-outside, Equipment across shows, and company Groups. Position 6 covers project records, company-only tables, empty-project Issues, Timecards at Company, and bookings that carry a project. Position 7 covers the same record cases. A show that wants a new query field still gets it, through a Company Admin. Position 5 covers shared Company tables but forces a project admin into read-only on their own shots on All Shots.
- **d.** Position 5's Company read can show every project's records to anyone with Company read, including links into projects they are not on. Position 6 omits what you cannot see, which is the stronger secret model. Position 7 keeps that omission, and a project admin cannot change the schema, which closes a configuration path that Position 6 left open. Position 3 is also strong, at the cost of use cases. Position 4's shopping and Company pages are leak-prone unless carefully filtered.
- **e.** Position 7 is the best balance so far. It keeps Position 6's record permissions, exclusion count, and project-only-records rule, and it puts field changes with a Company Admin who can judge the studio-wide effect. Position 6 remains a close second if that filter is set aside. Position 3 is too simple for the studio. Position 4 is powerful but unwieldy. Positions 1 and 2 sit in the middle: workable, but they leave the Company-page rule unsettled. Position 7 needs no enable step: a project can use any Company table, and people see records through configured views.

---

## Position 7: Company owns the database; projects govern their records (Nephi, 2026-12-15)

**Decided 2026-12-15.** Official merge of [Position 4](#position-4-company-is-a-project-shape-d-superseded) and [Position 6](#position-6-the-records-project-decides-nephi-2026-12-13-for-debate). Where they conflict, the rules below win.

### Basic assumptions

- **Company owns everything**, and Company is **not** a project. Company sits above projects.
- Company owns the database: every table, every field, and every record.
- All tables are Company-owned and governed by Company permissions for schema: create a table, create a custom field, change a field, add a query field, and every other field configuration.
- Only **records** of project-based tables — tables that have the system field `project` — are governed by that project's permissions. A record with `project` set uses the viewer's one role on that project.
- Tables with no `project` field, and records whose `project` is empty, stay under Company permissions.
- A project may decide **how its records are displayed**: folders and pages in the left nav, views, columns, grouping, sort, and the rest of page configuration.
- A project may decide **who has CRUD** on its records, including conditional permissions such as `current_person`.
- Project Admins do not change the schema. A project that wants a new query field, or any other field change, goes through a Company Admin, or through someone on the project who also holds Company admin permission. That is the filter against field creep: everything stays possible, and a Company Admin can judge the studio-wide effect before it lands.

### Carried from Position 6, where it does not conflict

- Permissions follow the record, not the space. The same project role applies whether the record is opened in the Company section or in the project.
- A person holds one Company role, and one Project role per project.
- Every table is available at Company. Tables with `project` and tables without it both appear there.
- A record created inside a project gets that project's link automatically.
- A project space holds only records whose `project` is this project. Every project page query implies, and shows, `Project is current_project`. Project records may link to tables that have no `project` field. Records with no project, or that belong at Company, live in the Company space.
- One `project` link is one project. Multi-project records live in the Company space. An admin may add a custom multi-link `additional_projects` if they want it.
- If permission allows editing `project`, the edit is allowed, with a warning that the record will be filtered out of the project.
- A Company page omits records the viewer cannot see, and says how many restricted records it excluded, for example "Shots — 131 shots, grouped by Sequence. Excludes 15 restricted Shots."
- Search and reports follow the same per-record rule.
- A link to a record the viewer cannot read stays visible as `restricted`.
- Position 6 is record-level and field-level: the record chooses the role, and that role still sets Hidden, Read, Create, Edit, and Delete per field, including conditions.
- A Company permission may grant read-only access to all new projects. Creating a project lists who will receive that automatic access. A Company Admin may remove that person from a project afterward.

### Not carried, because Position 7 replaces it

- Position 4's "Company is a Project." Company is above projects.
- Position 4's background link of a show-born record to Company **and** the project. A project record has one `project`.
- Position 4's rule that a project may add its own custom columns. Field configuration is a Company permission.
- Position 6 left project admins free to create custom fields inside the project. That is no longer so.
- Position 4's enable step. A project can already use any Company table. Configured views are what put the table and its records in front of people.

### Still from Position 4, and not in conflict

- Create a table is a Company permission. Templates remain projects under Company Admins. A new project can start from a template, from scratch, or from an existing project.
- A project may use a Company table without owning a second copy of it.

**Answered (Nephi, 2026-12-15): tables need no enable step.** Each project can already use any Company table. People in the project see a table, and its records, only after an admin has configured views for them. Most projects start from a template, so the views and configurations come with the template. At first those views are empty, with no records. As the project creates records, they populate the views. Project people see records when admins have configured views for them to see those records.

### Examples

- Issues have `Issue.project`. An Issue created in the Company section with no project stays under Company permissions and does not appear inside a project. An Issue created inside Lamplighter appears there and on the Company Issues page, under Lamplighter permissions in both places.
- Equipment has no `Equipment.project` and stays under Company permissions. EquipmentBookings has `project`.
- People, Permission, and Timecard have no project link. TimeCardEntry does.
- A Lamplighter admin can add a Shots page, choose its columns, and set who may edit Shot Status when Assigned to is `current_person`. Adding a new query field on Shots needs Company permission.
- Lamplighter can use the Shot table with no enable step. Until an admin configures a Shots view, people in Lamplighter do not see the table or its records. A project started from a template already has those views, empty until Lamplighter creates shots.

---

## Inventory: tables we have today

Scope from `packages/mock-data` schema. “Project link” = how the record attaches to Project(s).

### Company-scoped today

| Table | Project link today | Natural shape | Notes |
| --- | --- | --- | --- |
| **Project** | (is the project) | Company meta | Container, not production data. |
| **Person** | Membership elsewhere | Company | People are never “owned” by one project. |
| **Team** (Group) | `at_company` + multi `projects` | **B** (debated → **A**?) | Availability for pickers; members are People. |
| **Permission** | Applied per membership | Company meta | Not production rows. |
| **Template** | Links to template project | Company meta | |
| **Event** | Optional `project` | Company / platform | System table. System-written history. Strictly read-only to everyone, including admins. |
| **Table** | Level company/project | Company meta | Schema catalog. |
| **Issue** | Multi `projects` (label “Project”) | **B** | Anyone-files use case; see below. |

### Project-scoped today

| Table | Project link today | Natural shape | Notes |
| --- | --- | --- | --- |
| **Sequence** | Single `project` | **A** | |
| **Shot** | Single `project` | **A** | Canonical project-owned example. |
| **Asset** | Single `project` | **A** (debated → shared?) | Production assets; sometimes studios want a shared library — separate from Asset Library removal. |
| **Task** | Single `project` | **A** | |
| **Version** | Single `project` | **A** | |
| **Note** | Single `project` (also version link) | **A** with company inbox view | Home → Notes is a *page* over notes you are addressed on; rows can still be project-owned. |
| **Reel** | Single `project` | **A** | Example custom table. |

### Contemplated / not in schema yet (use-case drivers)

| Table | Likely debate | Why it matters |
| --- | --- | --- |
| **Equipment** | **B** vs **A** | Physical inventory; many projects book the same camera. |
| **MeetingRoom** | **B** vs **A** | Rooms are studio resources; bookings are time-boxed per project or none. |
| **Resource** | Ambiguous | People capacity? Gear? Generic “bookable thing”? Needs a definition before shape. |
| **Timecard** | Usually **A** or person-centric | Often project-coded lines; filing may be multi-project for one person. |
| **Delivery / Ticket** | Like Issue | Roadmap Phase items; similar “file from anywhere” pressure. |

---

## Use cases

### Issue

**Goal:** anyone can submit a bug / issue without permissions blocking the submit.

| # | Use case | Project-owned (**A**) | Company + multi-link (**B**, current lean) |
| --- | --- | --- | --- |
| I1 | Artist on Project X files “Flipbook crashes on export” tagged to X | Create Issue in X; need create-on-Issue in X | Create Issue at company; set `projects = [X]`; create allowed by company Issue permission (or “everyone can create”) |
| I2 | Person with **no** project membership files “Login broken” | Blocked unless we invent a Company Issues project and put everyone in it | Works: `projects` empty or optional; triage later assigns a project |
| I3 | Same bug affects two shows | Duplicate issues, or “related” links | One issue, `projects = [A, B]` |
| I4 | Producer page: “All open issues for my shows” | Multi-project **page** over project Issue tables | Company Issue table filtered by projects the viewer can see |
| I5 | Guest reporter should not see other issues | Project Issue create + read-own | Company Issue create + read-own / read-assigned; careful with list pages |

**Tension:** “Anyone can file” fights strict project membership. **B** (or a dedicated company inbox table) fits I2; **A** needs a loophole (global Issues project, or create-without-read).

**Open questions**

- Is `projects` on Issue required, optional, or many?
- Does linking an Issue to a project grant any project access to the reporter? (**Default proposal: no.**)
- Who can *read* an Issue with no project vs one project vs many?

---

### Group / Team

**Goal:** address notes to a named set of people (IT, Lighting, Producers) without picking each person.

| # | Use case | Strict project Groups (**A** / Position 3) | Company Groups with availability (**B**, current) |
| --- | --- | --- | --- |
| G1 | Note on a Shot: To = Lighting | Project has its own Lighting Group; members must be (or become) on the project to be useful | Company Lighting Group available on this project; expand members; **notify only those who can see the note** |
| G2 | Company-wide “IT” for “VPN is down” | Need an IT Group on a company/ops project, or duplicate IT everywhere | One IT Group, `at_company`; notes with no project or company context |
| G3 | Enable IT on Feature Film | Create/copy IT Group into that project; membership = project access story | Check Feature Film on IT’s `projects` (availability for picker only — **not** auto permission) |
| G4 | IT member has no Feature Film permission | In **A**, they wouldn’t be on the project Group (or would, and then need access) | Still on company IT; addressing expands; **they get no notification / can’t open** if they lack access |
| G5 | Admin wants “adding Group = adding everyone who can work this show” | Group membership ⊆ project membership by construction | Must enforce separately, or accept expand-then-filter |

**Nephi’s prompt:** *Do we just make Groups project-based? Enabling IT would mean its members get (or already have) permissions for that project.*

That collapses G4 by construction: if you’re on the project’s IT Group, you’re in the project’s permission world. Cleaner. Cost: no single studio IT list; company-wide incidents need another path (I2-style Issue, or a company Group exception).

**Open questions**

- Is Group membership allowed to include people **outside** the projects where the Group is available?
- Does “available on project” mean anything for permissions, or only picker visibility?
- Keep `at_company` + `projects`, or drop company Groups entirely?

---

### Asset

**Goal:** production assets (characters, props, sets) tracked with tasks/versions — usually per show.

| # | Use case | Project-owned (**A**, current) | Company / multi (**B**) |
| --- | --- | --- | --- |
| A1 | Character Hero lives on Feature Film with modeling tasks | Natural | Overkill; which project owns the tasks? |
| A2 | Same hero reused on Sequel with new tasks | New Asset on Sequel (or duplicate), or publish/consume pipeline | One Asset, multi-project — tasks/versions still need a home project |
| A3 | Studio wants a browsable “library” of finished assets | Project page + exports, or separate Library product concept | Company Asset catalog with “published to” projects |

**Tension:** Asset **work** (tasks, versions, notes) is project-shaped. A company Asset identity with per-project work records is a third shape (identity **B**, work **A**). Easy to over-design; default **A** unless Library is a real product pillar.

**Open questions**

- Is “Asset Library” a table shape, a publication workflow, or out of scope (plan already leans remove Storybook Asset Library)?
- Can an Asset’s `project` ever be empty?

---

### Resource

**Goal:** ambiguous — name needs a definition. Candidates:

1. **People capacity / workload** (Resource Planning views) — not a table of “Resource” records; derived from People + Tasks + Timecards.
2. **Bookable generic resource** — float room, render farm queue, vendor slot — then like Equipment/MeetingRoom.
3. **ShotGrid-style Resource** — sometimes means departments or buckets.

| # | Use case | If “capacity views” | If “bookable thing” |
| --- | --- | --- | --- |
| R1 | Producer sees Lena’s load across two shows | Multi-project **page**; no Resource table | — |
| R2 | Book “Render farm A” for Project X next week | — | Company Resource (**B**) + booking rows (project-owned or company) |
| R3 | Department “Animation” as a planning bucket | List field / Team / org data | Avoid a Resource table |

**Proposal for debate:** do not create a **Resource** table until we mean bookable inventory. Resource *Planning* stays a view family.

---

### Equipment

**Goal:** studio gear inventory; projects reserve or are allowed to use items.

| # | Use case | Project-owned Equipment (**A**) | Company Equipment + multi-link (**B**, Nephi’s contemplation) |
| --- | --- | --- | --- |
| E1 | Alexa #3 is a studio camera | Duplicate per project or park in Ops project | One record; `projects` = shows allowed to book it (or separate Booking table) |
| E2 | Feature Film needs Alexa #3 this week | Give project access / membership on that project’s copy | Link project on Equipment **or** create a Booking with `project = Feature Film` |
| E3 | Prevent double-booking across shows | Hard if each show has its own row | Natural if one inventory row + bookings |
| E4 | Project page “Equipment on this show” | Local table | Filter company Equipment where project in link **or** bookings for this project |
| E5 | Permissions: only grip dept edits inventory | Project permission per show | Company permission on Equipment; project people maybe read/book only |

**Nephi:** *You want Equipment available to a Project, you give that Project access to it* — still fits **B**: company table, multi-link (or booking) expresses availability; permissions decide who can edit inventory vs who can book.

**Open questions**

- Is “access” the multi-link on Equipment, a Booking child table, or project permission on a company table?
- Do we need check-out / check-in, or is a multi-link enough for v1?

---

### MeetingRoom

**Goal:** book studio rooms (Dailies 1, ADR) for reviews and meetings, often across shows.

| # | Use case | Project-owned rooms (**A**) | Company rooms (**B**) |
| --- | --- | --- | --- |
| M1 | Dailies Theatre is a physical room | Nonsense to clone per project | One MeetingRoom record |
| M2 | Feature Film books Dailies Theatre Tue 10:00 | Booking as project-owned row linking company room | Same |
| M3 | Company all-hands books the same room (no project) | Needs Ops project | Booking with empty project / company calendar |
| M4 | Conflict detection | Across projects only if bookings are global | Natural |

**Pattern emerging:** **company identity + project-scoped (or company) booking/usage rows** may be the general form for Equipment and MeetingRoom — not “Shot-like project ownership.”

---

## Comparison: Shot vs Equipment (the conceptual fork)

```
Shot (project-owned)
  └── project: Feature Film     ← ownership; required; singular

Equipment (company-owned, multi-available) — contemplated
  └── projects: [Feature Film, Commercial]   ← availability / allowance; optional; plural
  └── (optional) Bookings[] with project + time range
```

Both talk about “projects,” but the **cardinality and meaning** differ:

- Shot.`project` = **this record exists inside that project.**
- Equipment.`projects` = **these projects may use this record** (or simply a denormalized convenience vs bookings).

Calling both “the project field” in the UI without distinguishing ownership vs availability will confuse admins and permission authors.

**Candidate vocabulary for the product**

- **Owner project** — singular, required, for project-scoped tables.
- **Projects** (availability) — plural, for company tables that participate in shows.
- Or: never put multi `projects` on the inventory row; only on **Booking** / **Assignment** child tables.

---

## Permissions implications (why this debate exists)

| Rule idea | Helps | Hurts |
| --- | --- | --- |
| Create Issue requires project membership | Simple | Blocks “anyone can file” (I2) |
| Create Issue is company-wide; read is project-filtered | I2 works | Two layers on one table |
| Group on project ⇒ members ⊆ project people | G4 disappears | No studio-wide IT Group |
| Group is company; notify = expand ∩ can-see | Flexible addressing | Sender surprise (“why didn’t IT get it?”) — needs soft notice |
| Equipment multi-link grants project read of that row | Easy pickers | Easy to over-grant if link is treated as membership |
| Equipment multi-link is availability only; bookings need separate create | Clear | More tables / clicks |

**Draft principle (for argument, not decided):**  
*Links to projects never grant permissions. Permissions are only Permission Sets (company + project membership). Links decide ownership, availability, or context for filtering and pickers.*

If we keep that principle, then “enable IT on this project” means **availability in the picker**, not “give every IT member project access.” Enabling *access* is still an explicit membership / permission action.

---

## Straw-man matrix (edit as we decide)

Prefer reading the **[D straw-man](#straw-man-under-d)** if we adopt Company-as-Project. Legacy comparison:

| Table | If **B** (old) | If **D** (current lean) |
| --- | --- | --- |
| Every data table | Mix of company/project scope | **Owned by Company**; enabled onto shows/templates |
| Shot, Task, Note, … | Show-owned | Company-owned + enable; create-on-show auto-links Company + show |
| Asset / Issue / Group / Equipment | Special company cases | Same rules; shopping and/or create-on-show |
| Templates | Separate concept | **Projects** in Projects → Templates (Company Admins) |
| Person, Permission, Event | Meta / platform | Unchanged for now |
| Resource | Defer | Defer (views, not a table) |

---

## Decision checklist (when we close the debate)

1. ~~Adopt a position?~~ **Decided 2026-12-15:** [Position 7](#position-7-company-owns-the-database-projects-govern-their-records-nephi-2026-12-15). Company owns every table and record, and Company is not a project.
2. Under **D**: is enablement a table-level flag, a per-project placement, or both?
3. ~~Borrower row visibility~~ **Answered:** link required for show lists; shop and/or create-on-show.
4. ~~Permission context on borrower page~~ **Answered:** borrower wins; cannot override owner/system fields.
5. Issue: anyone-create via Default permission on **Company** — yes/no?
6. Group: notify = expand ∩ can-see — yes/no?
7. ~~Asset patterns~~ **Answered:** toolset + templates; not multiple Asset kinds.
8. Hard rule: **enablement and record links never grant permissions** — yes/no? (leaning yes)
9. ~~Templates~~ **Answered:** templates are projects under Projects → Templates (Company Admins); new project from template / scratch / existing project.
10. Vocabulary in UI for owner / enable / link / shop — final labels?
11. ~~Create on show~~ **Answered:** yes; bg-linked to Company + creating project; other shows need an extra link.
12. ~~Company page custom fields~~ **Answered:** one table at Company; the namespaced union (`lamplighter_status`, `monsters_status`) is expected, with one dashboard widget per project where workflows differ.
13. ~~Status lockdown vs per-project customization~~ **Answered: both.** Company may lock Status via permissions/owner fields; studios that want each project to customize Status get that too (feature animation). Company dashboards: canonical + Other and/or by-project facet when values diverge.
14. When permissions hide rows on Company pages: show accessible-only counts vs admin grand totals — confirm.
15. ~~Clone-from-existing-project~~ **Answered:** **config only** (enablement, pages, fields, permission starters, etc.). **No records.**
16. ~~Gap 2: who sees what on Company pages~~ **Answered under Position 5:** Company permissions alone decide in the Company space; project permissions alone in a project space.
17. ~~Gap 3: permissions for link and unlink~~ **Mostly answered under Position 5:** the project link is set automatically inside a project and cannot be changed there; linking and unlinking happen at Company with Company permission on that field. Delete: anyone with delete permission, after a warning. **Still open:** may a guest project delete a record another project owns?
18. **Open (gap 4):** name for Company fields, and a per-field setting for what a project may change (label, visibility, values).
19. ~~Gap 6: availability before bookings~~ **Answered under Position 5:** Company permission is the availability; the booking carries the project link.
20. **Open (gap 8d, 8e):** membership sits outside the link mechanism; are a cloned project's links to library records config or records?
21. **Evaluate:** [Option A](#option-a-publish-to-company) Strict, Light, or neither.
22. **Evaluate:** [Option B](#option-b-each-project-keeps-its-own-value) shared versus per-project values, and the default.
23. **Evaluate:** [Option C](#option-c-copy-to-project) Copy beside Link, and per-table on or off.
24. **Evaluate:** [Option D](#option-d-parent-projects) store a parent on every project now?
25. **Evaluate:** [Option E](#option-e-project-admins-start-tables) Create tables grantable to project admins; retire-table action.
26. ~~Shared edits on a multi-linked record~~ **Answered:** intended; per-field permissions lock what must not change.
27. ~~What a show gets when it shops a record~~ **Answered:** the record's metadata only; versions and tasks are linked deliberately if wanted.
28. ~~Template sample records, name collisions, double counts~~ **Answered:** page-query filter; error asking for a rename; accepted.
29. ~~One table, branched Status~~ **Position 5:** one Status field, one company-wide list of values, each value belonging to Company or one project; each project sees its own picks.
30. ~~A link to a record you cannot open shows its name or a placeholder?~~ **Answered 2026-12-13:** it stays visible as the non-hyperlinked text "restricted", with a tooltip that the viewer does not have permission to this link and should contact their Admin for more information.
31. **Open (Position 5):** when you can read a record in another space but not this one, does the link take you there? A project admin reading their own shot on All Shots gets no special way into their project (answered 2026-12-12).
32. **Open (Position 5):** Company-wide status reports by Company formula, by "counts as" on each value, or both?
33. **Open (Position 5):** may projects add their own Status values by default, or does a new Company field start locked?
34. **Open (Position 5):** does Search follow the same space rule? Events: Nephi expects admins to deny Events to everyone but Admins; confirm that templates ship that way.
35. ~~Project fields on every table?~~ **Answered:** the table's configuration decides: Company only, single project, multi-project with one owner, or true multi-project (placeholder).
36. **Open (Position 5):** inside a project, may someone delete a record whose owning project is another project, or Company?
37. ~~Delete warning and unseen projects~~ **Answered:** the warning says "and 2 other projects" for projects the person cannot see.
38. **Open (Position 5):** true multi-project, still a placeholder. Who chooses a table's project kind, and can it change after records exist?
39. ~~Position 7: must a project enable a table?~~ **Answered 2026-12-15:** no enable step. Each project can already use any Company table. People see a table and its records only after an admin has configured views. Templates usually bring those views, empty until the project creates records.

---

## Log

| Date | Note |
| --- | --- |
| 2026-12-10 | Doc opened. Starting lean: Nephi finds project-owned thinking easier; still contemplates company Equipment with multi-link to projects as distinct from Shot’s singular Project. Issue “anyone can file” and Group permission expand-vs-access called out as drivers. |
| 2026-12-10 | **Position 4 / shape D:** Company is a Project. All tables project-owned; tables can be enabled for use by other projects; borrower sees only explicitly linked records; owner sees all; permissions still honored on Company. Asset Library = Asset table owned by Company. Added as leading candidate. |
| 2026-12-11 | Nephi: Asset layout is admin/template choice (library, per-project, or mix via permissions) — platform flexibility, not one answer. Templates are always creator-built with the toolset. Q1 and Q3 rewritten with concrete scenarios; Q1 = which Permission role when standing on a borrower page; Q3 = what selects which owner records appear on a borrower. |
| 2026-12-11 | **Q1 + visibility resolved:** Enable = same table on show; owner/system fields locked; borrower may add custom columns. Records stay invisible until **linked**; shop on Company library with filter/query, link the ~12 needed. On the show, **Feature Film permissions win**, but cannot override system/owner fields. Status system-ness depends on Company setup (likely not system). Enablement via company admin or template. |
| 2026-12-11 | **Instinct upgrade:** *all* tables owned by Company; create-table = Company permission; templates = projects in Projects → Templates (Company Admins only); new project from template / scratch / existing. **Create on show = yes**; sand line: show-born records bg-linked to Company + that project; Company pages still permission-filtered. Added **Company pages** analysis: custom fields (lean shared + drill-in), divergent statuses (lean canonical + Other / by-project facet), permission-sparse summaries. |
| 2026-12-11 | Clone from existing project = **config only, no records.** |
| 2026-12-11 | Status (and similar lists): **all options** — Company can lock down via current permission/field framework; projects can also fully customize their own Status (common in feature animation). Platform must support both; templates choose posture. |
| 2026-12-11 | **Review of shape D.** Claude listed eight logic gaps and five options. Nephi answered gaps 1 (shared edits intended), 5 (shopping brings metadata only), 7 (one table at Company; projects morph within what Company allows; lock-down to free-for-all), and 8a to 8c. Gap 2 (Company-page visibility, confidentiality) flagged for more discussion. Gap 4 (naming and locking Company fields) open. Company-level rollup with project-named fields and per-project widgets confirmed. Sections added for Options A to E with use cases. |
| 2026-12-12 | **Position 5 (Nephi):** the Company space is governed strictly by Company permissions; project spaces strictly by project permissions. Shared things (Issues, Groups, Equipment, conference rooms) live at Company, and Company permissions give project people access. Anything on a Company page is intentional and visible to anyone with Company read, including links to projects they are not on; clicking into a record inside such a project is denied. A table is the same across all projects; projects branch Status and add custom fields, with overlap left to admins' judgement. Gaps 2 and 6 answered. Added how a branched Status works, three ways to report status company-wide, merits, and open questions. |
| 2026-12-12 | **Position 5, continued (Nephi):** a simple construct that admins understand is a mitigating factor for the risks; admins will likely deny Events to everyone but Admins. The rule through one person's eyes: Company pages by my Company permissions, project pages by my project permissions; All Shots at Company is read-only for me even for my own project's shots; inside my project I see only its records and can edit them. A record created in a project gets that project's link automatically and it cannot be changed there, even by a project admin; changing project links is a Company action. Gap 3 mostly answered. |
| 2026-12-12 | **Delete, and the owning project (Nephi):** inside a project, records show when their project is this project, or when this project is one of their linked projects. Anyone with delete permission can delete a record linked to several projects, after a warning. No special way from a read-only Company page to the record in its project. Proposal for debate: every record has `project`, its owning project, and tables such as Issue also have `additional_projects`; the owning project may be the better answer to who can delete. Added three delete rules, with a lean toward only the owning project deleting. |
| 2026-12-12 | **Table kinds (Nephi):** the delete warning says "and 2 other projects" for projects the person cannot see. `project` and `additional_projects` are not on every table. The table's configuration decides: Company only, single project, multi-project with one owner, or true multi-project (placeholder). Added how the kinds fit the model, merits, and open questions. |
| 2026-12-14 | **Position 6 answers (Nephi):** Company permissions govern a table with no `project` field, including a page of those records inside a project. One `project` link is one project; multi-project records can live at Company, and an admin may add `additional_projects`. Edit of `project` is allowed when permission allows, with a warning that the record will leave the project. A Company page omits records the viewer cannot see. Search and reports follow the same rule. One Company role, and one Project role per project. |
| 2026-12-15 | **Position 6 continued (Nephi):** a project holds only project-based records; every project page query implies `Project is current_project`. Pages that omit restricted records say so at the top ("Excludes 15 restricted Shots"). Company permission checkbox to grant read-only access to all new projects, removable later; creating a project shows who will get that automatic access. Scorecard added for Positions 1–6. |
| 2026-12-15 | **Position 7 (Nephi):** merge of Position 4 and Position 6. Company owns every table, field, and record, and is not a project. Schema and field configuration are Company permissions. Project permissions govern only records of tables that have `project`. Projects configure display and CRUD, including conditional permissions. Position 6 assumptions that do not conflict are carried forward. Scorecard updated with Position 7. |
| 2026-12-15 | **Position 7 tables (Nephi):** no enable step. Each project can already use any Company table. People see a table and its records only after an admin has configured views. Most projects start from a template, which brings those views, empty until the project creates records. |
| 2026-12-15 | **Decided (Nephi):** Position 7. The debate is closed. Company owns the database. Project permissions govern records of tables that have `project`. Schema and field configuration stay with Company. Projects configure display and CRUD on their records. |

---

## Next comments

Debate closed 2026-12-15. Position 7 is the decision. Later notes belong here only if they change that decision.
