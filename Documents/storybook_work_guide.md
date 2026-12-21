# Storybook work guide

How to spend the design / Storybook weeks so the work **carries into the real app**, and when to start that app. Companions: [architecture.md](architecture.md) §11, [design/registry.md](../design/registry.md), [Product_roadmap.md](../Product_roadmap.md), Cursor rule `ui-design-library`.

---

## Short answers

| Question | Answer |
| --- | --- |
| Is Storybook always part of the stack? | **Yes.** It is the lasting **approved component library** (`packages/ui`), not a throwaway mood board. |
| Does this work carry through? | **Yes for UI.** Tokens, components, patterns, interactions, tooltips, and i18n plumbing become the real frontend. Mock data and “pitch” page wiring do not ship as-is. |
| New UI/UX element? | **Always start in Storybook / prototype** → Proposed in the registry → you Approve → then the real app (or prototype screen) may use it. Never invent chrome only inside the real app. |
| Does internationalization start here? | **Plumbing yes, translations no.** String catalog + no glued sentences + UTF-8 in `packages/ui` **now**. Japanese/etc. UI packs wait (Product L16). |
| When start “the real app”? | When **platform-core screens** are Approved enough to wire to a real API—and you are ready for Phase 0 engineering (CI, Postgres, API). You can overlap: Storybook continues forever for new UI. |

Architecture’s line: *The prototype and component library become the real frontend later. The design phase is not throwaway work.*

---

## What matters (do this)

1. **Tokens** — color, type, spacing, density, motion. Every screen inherits them.
2. **Reusable components and patterns** — buttons, dialogs, cells, nav, view switcher, empty states, flashes, tooltips. Mark **Proposed → Approved** in [design/registry.md](../design/registry.md).
3. **Platform screens** that every pipeline uses — table / card / thumbnail / kanban / gantt / dashboard, detail pages, Configure, Permissions, left nav, Notes/Inbox shapes. These are Phase 1 of the product.
4. **Real interactions** — click, edit, green flash on keep, disabled tooltips that say why, keyboard where it matters. Static pictures do not count.
5. **Realistic mock data** via `@sgp/mock-data` and `resolveTableConfig` / `buildNavTree`—so per-project config is exercised.
6. **i18n plumbing** — chrome strings through a catalog; no `"Deleted " + n + " shots"`. English only in stories for now ([Product_roadmap](../Product_roadmap.md) §0.4.1).
7. **Copy grammar** — correct UI English as you touch it.
8. **One way to do each thing** — reuse; do not invent a second flash, dialog, or rename pattern.
9. **Input validation** — every input the prototype accepts is checked before it is kept, and the reason stays visible until the value is valid. The real app repeats the same check on the server. See the cross-cutting checklist in [Product_roadmap.md](../Product_roadmap.md).

## What does not matter (skip or defer)

| Skip / defer in Storybook weeks | Why |
| --- | --- |
| Perfect backend, auth, Stripe, webhooks | Real app / Business roadmap |
| Footage Charts, Finance module, Template Builder agent UI | Later product phases; foundations first |
| Full Japanese UI translation | After L16 demand |
| Pixel-polishing every Proposed forever | Approve the spine; polish when a screen is in the critical path |
| One-off “demo only” widgets that are not registry patterns | Won’t carry; wastes weeks |
| Rebuilding the same pattern three ways | Pick one; deprecate the rest |
| Mobile app UI | After mobile checklist; web library first |
| Marketing site | Business roadmap |

---

## What carries vs what gets replaced

```text
CARRIES (packages/ui + tokens + registry)
  components, patterns, tokens, tooltips, i18n catalog shape,
  Approved interactions (rename, flash, view switcher, …)

STAYS AS THE LIBRARY FOREVER
  Storybook + design/registry.md — every future UI starts here

REPLACED OR THINS OUT
  @sgp/mock-data  →  real API / Postgres
  apps/prototype shell wiring  →  real app routes + auth + permissions from server
  local-only state hacks  →  Events / query engine

DOES NOT CARRY AS PRODUCT
  Exploration dead-ends you never Approved
```

The **real app** imports `@sgp/ui` (Approved exports). It does not fork a second button.

---

## The loop (every new UI)

1. You sketch, reference, or describe.
2. Agent builds 1–3 coded variations in **prototype** and/or **Storybook** with mock data.
3. You review in the browser; mark up; refine.
4. You **Approve** → story tagged `approved`, row in registry dated, exported from `packages/ui`.
5. Only then: use it on more screens or in the real app.

Missing something mid-screen? **Stop.** Propose in Storybook; do not improvise a snowflake in the page.

---

## Suggested order while in Storybook (many weeks)

Work **depth-first on the platform spine**, not breadth-first across every Phase 10 idea. Aligns with architecture §11.3 and Product Phase 1.

### Week-band A — Foundations (do not skip)

- [ ] Tokens stable (including dark-first artist chrome; data colors for status/lists)
- [ ] Density; basic typography; focus / keyboard habits for tables
- [ ] Tooltip rule on every icon; disabled states explain why
- [ ] String catalog hooked for new chrome (i18n plumbing)
- [ ] Green flash / Keep-rename / dialog patterns locked as Approved

### Week-band B — Navigation + shell

- [ ] Left nav tree, folders, page placement rules
- [ ] Project vs Company context; user menu shell (theme toggle ok; Finance toggle later)
- [ ] Page header: search, view switcher, Page menu

### Week-band C — Table page (heart of the product)

- [ ] Table view: columns, sort, group, summaries, selection, copy/paste/export/delete
- [ ] Card / Thumbnail / Kanban flips on the same query
- [ ] Conditional formatting; linked / query fields display
- [ ] Configure (Data + Display) good enough that you trust it
- [ ] Data grid spike noted (AG Grid vs TanStack) toward Product P1

### Week-band D — Record surfaces

- [ ] Standard detail page (tabs, header show/hide)
- [ ] Threaded detail (Notes / Issues)
- [ ] Has-tasks detail + Gantt tab
- [ ] Follow pattern if in scope

### Week-band E — People, permissions, create flows

- [ ] Permissions page (your current fine-tune)
- [ ] Create project / add people flows
- [ ] Inbox / Notes / notifications shapes (can be thinner than full Gmail parity)

### Week-band F — Tasks and scheduling (core, not Footage Charts)

- [ ] Tasks page, sub-tasks, to-dos, dependencies as already Proposed
- [ ] My Tasks
- [ ] Stop before Footage Charts / Finance / review player unless you specifically need them next

### Then — only when B–E feel Approved enough

- Dashboard widgets (charts themed from tokens)
- Wiki (your refine item)
- Review player Frame.io-ish bar (Product Phase 3)—can overlap real-app start
- Anything in your Prototype to-do list that is still open

**Rule of thumb:** if a screen is not needed to demo “Company → Project → Shots table → detail → permission,” it can wait.

---

## When to start “the real app”

Start the real stack (**API + Postgres + app that imports `@sgp/ui`**) when most of these are true:

1. Foundations + table page + nav + permissions are **Approved** (or clearly on their last refine).
2. You are ready to spend cycles on Product Phase 0.1–0.2 (CI, tenancy, auth)—not only more pixels.
3. Mock data is teaching you nothing new about the **interaction**; you need real persistence, Events, and API shape.

You do **not** wait until Storybook covers Phases 5–10. Storybook **never ends**: every later feature (review player, Footage Charts, Finance nav) still enters as Proposed → Approved here first.

**Healthy overlap**

| Track | Focus |
| --- | --- |
| You + agents in Storybook / prototype | Remaining platform UI; new patterns |
| You + agents on real app | Core API, schema engine, auth, wire Approved screens to API |
| Business roadmap | Quotas, legal name—does not block Storybook |

---

## Your current Prototype to-do (priority hint)

From [Product_roadmap.md](../Product_roadmap.md)—suggested order against the bands above:

1. Left-nav management + template-project articulation (B / config truth)
2. Permissions page fine-tune (E)
3. Add-new-project workflow (E)
4. Notes, follow, notifications (D / E)
5. How to-dos work (F)
6. Wiki refine (after shell + table are solid)
7. Inventory of plans not built yet (planning pass, not a screen)

---

## Related

- [Product_roadmap.md](../Product_roadmap.md) — build order; §0.4 / §0.4.1
- [architecture.md](architecture.md) §11 — code-first + Storybook decided
- [design/registry.md](../design/registry.md) — Approved / Proposed source of truth
- [Business_roadmap.md](../Business_roadmap.md) — does not drive Storybook order
