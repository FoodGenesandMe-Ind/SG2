# SGPipeline business roadmap

**Company, money, GTM, hiring, and ops readiness**—ordered so Nephi stays on track beside the product. Software build order lives only in [Product_roadmap.md](Product_roadmap.md). Detail: [business_infra_plan.md](Documents/business_infra_plan.md), [Business_model.md](Documents/Business_model.md), [competition_research.md](Documents/competition_research.md).

Working product name: **SGPipeline** (renameable). The company eats its own dogfood: SGPipeline is the system we use to run the business ([business_infra_plan.md](Documents/business_infra_plan.md) §1).

**How to read this.** Phases can run **in parallel** with product work. Call out when a business decision **blocks** a product milestone (free-tier quotas, brand name for signup). Do not duplicate the software checklist here.

---

## Unresolved business questions (gate)

| # | Question | Owner | Lean / note |
| --- | --- | --- | --- |
| G1 | Legal entity path | [business_infra_plan.md](Documents/business_infra_plan.md) §5 | **Decided:** Schedule C + contractors through successful private beta → **Nevada C-Corp** + employees after that gate → **Delaware C-Corp only if** we take funding (goal: stay private; DE is a funding contingency, not the plan) |
| G2 | Brand / company legal name (SGPipeline vs something else) | business_infra + Business_model | Needed for contracts and trademark; **blocks** public signup copy |
| G3 | Co-founder(s) vs intentional solo through beta | business_infra §14 | Paper equity before private-beta success |
| G4 | Would we ever raise—and what “X” reopens that? | business_infra §8, §14 | **Lean decided:** stay private; no raise in the plan. Optional later: define the only X that would reopen it |
| G5 | Exact free-tier quotas (storage, bandwidth, agent) | [Business_model.md](Documents/Business_model.md), metering | Needed for signup UX; soft caps can ship first. **Blocks** Product §0.3 hard numbers |
| G6 | First strategic hire order: engineer then specialist, or reverse once dogfood starts? | business_infra §9 | Plan default: engineer → specialist |
| L5 | Progressive pay-ratio model (not literal 10% to reports) | business_infra §11.3 | Before hire offers |
| L6 | PBC / mission lock vs culture-doc only | business_infra §14 | Before raise / brand legal |
| L7 | Friend production: which show, friends, honorarium | business_infra Phase B | Before dogfood |
| L13 | Competition research follow-ups (Flow attach rate, Airtable post-close, etc.) | [competition_research.md](Documents/competition_research.md) | Ongoing |

---

## Document map (business)

1. [Business model — Business_model.md](Documents/Business_model.md)
2. [Business / company infra — business_infra_plan.md](Documents/business_infra_plan.md)
3. [Competition — competition_research.md](Documents/competition_research.md)
4. [Vision — product_master_plan.md](Documents/product_master_plan.md) (promise and audience)
5. **This file** — business ordered checklist
6. [Product_roadmap.md](Product_roadmap.md) — software build order

Index of both roadmaps: [roadmap.md](roadmap.md).

---

## Phase B0 — Company and go-to-market shell

Stand up the company around the product. Engineering cloud / CI / design library: [Product_roadmap.md](Product_roadmap.md) Phase 0.

### B0.1 Legal and corporate

- [ ] Company formation, bank, accounting basics
- [ ] Terms of service, privacy policy, DPA / subprocessors list
- [ ] Acceptable use and IP / media content policy (studios care about this)
- [ ] Standard customer agreement + paid support terms
- [ ] Enterprise path: custom SLA, negotiated legal agreement (per [Business_model](Documents/Business_model.md))
- [ ] Open-source license audit for every dependency we ship (AG Grid, MinIO/R2, Keycloak, etc.)—coordinate with engineering

### B0.2 Identity and go-to-market

- [ ] Product name, domain, brand basics (G2)
- [ ] Marketing site (separate from the app SPA) with clear free-to-start CTA
- [ ] Pricing page that matches [Business_model](Documents/Business_model.md): free users, usage (storage, bandwidth, agent use at cost + overhead + modest margin), paid support bands (0–25 / 26–100 / 101–500 / 500+ custom), single-tenant and local-install offerings
- [ ] Status page and incident communication channel (ops + trust)

### B0.3 Billing and commercial metering

Product emits usage events ([Product_roadmap](Product_roadmap.md) §0.3). This phase owns **money**.

- [ ] Stripe (or equivalent) for cards; invoices for studios
- [ ] Free-tier quota policy (G5) published and enforced
- [ ] Paid support subscription by user-band (not per-seat product licensing)
- [ ] Single-tenant and local-install quoting / fulfillment hooks
- [ ] Internal commercial view of tenants, usage, support tier (alongside product admin console)

### B0.4 Support and specialist services

- [ ] Support inbox / ticketing and knowledge base
- [ ] Paid support SLAs by band
- [ ] Enterprise: dedicated specialist (support + directed development for single-tenant / local only)
- [ ] Community forum (Flow-style “what’s new” / community) when ready

### B0.5 People and culture

- [ ] Co-founder / equity papering if applicable (G3)
- [ ] First hire plan (G6); progressive pay-ratio when offers start (L5)
- [ ] Mission / culture doc; PBC decision only if needed (L6)
- [ ] Friend-production dogfood plan (L7)

---

## Phase B1 — Private beta and dogfood

Runs alongside Product Phase 1–2 milestones.

- [ ] Dogfood: run the company on SGPipeline as soon as Phase 1 can hold real tables
- [ ] Private beta invite list; success criteria for “leave Schedule C / form Nevada C-Corp” (G1)
- [ ] Support playbook for beta studios (specialist tone vs Autodesk AI-gated support)
- [ ] Capture switching anxiety notes → feed Migration Assistant requirements ([Product_roadmap](Product_roadmap.md) §7.5)

---

## Phase B2 — Public launch readiness

- [ ] Public signup enabled when Product multi-tenant path is safe ([Product_roadmap](Product_roadmap.md) §9.1)
- [ ] Pricing and quota UX reviewed against real usage
- [ ] Docs and marketing match shipped product (not the vision doc alone)
- [ ] Incident / status process rehearsed

---

## Phase B3 — Enterprise and deployment offers

Software packaging: [Product_roadmap.md](Product_roadmap.md) Phase 9. This phase owns **commercial offers**.

### B3.1 Single-tenant hosted

- [ ] Custom SLA + legal
- [ ] Directed development entitlement (single-tenant / local only)
- [ ] Quoting and onboarding checklist

### B3.2 Local / air-gapped

- [ ] License terms and update-channel commercial policy
- [ ] Air-gapped AI / “no data leaves the building” sales story aligned with product switches

### B3.3 Work-for-hire payouts

- [ ] Stripe Connect (or equivalent) payouts to freelancers
- [ ] Tiny processing fee; clear tax / 1099 hooks as required by jurisdiction

---

## Phase B4 — Ongoing business health

- [ ] Refresh competition research on a six-month cadence (L13; [competition_research.md](Documents/competition_research.md))
- [ ] Revisit free-tier and support-band pricing against COGS (especially agents)
- [ ] Hire specialists as paid support revenue justifies
- [ ] Keep raise closed unless defined “X” hits (G4)

---

## Suggested near-term sequence (business)

1. **Now (parallel with Product Phase 0–1):** B0.1 legal path in motion, G2 brand shortlist, G5 soft quota draft, B0.2 marketing skeleton, B0.4 support inbox ready for dogfood.
2. **With first production milestone:** dogfood on the product; private beta criteria written.
3. **Before public signup:** G5 hard numbers, pricing page live, ToS/privacy/DPA signed off.
4. **When Product Phase 9 ships modes:** B3 commercial offers for single-tenant / local / payouts.

---

## Related docs

Product build order: [Product_roadmap.md](Product_roadmap.md). Index: [roadmap.md](roadmap.md). Infra narrative: [business_infra_plan.md](Documents/business_infra_plan.md). Pricing: [Business_model.md](Documents/Business_model.md).
