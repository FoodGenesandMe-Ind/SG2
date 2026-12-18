---
name: Business and infrastructure plan
overview: "High-level journey from product build-out through friend productions, private beta, company formation, remote hiring, culture, progressive compensation, and (if/when) investment—with red flags and alternatives called out explicitly."
todos:
  - id: counsel-pass
    content: Have employment + corporate counsel review entity, comp ratios, profit-sharing, manager-first escalation, and HR direct-report exception before publishing externally
    status: pending
  - id: phase-gates
    content: Turn each journey phase into exit criteria Nephi can check off
    status: pending
  - id: hire-scorecards
    content: Write scorecards for the first three strategic hires
    status: pending
isProject: false
---

# Business and infrastructure plan

Living document. Companions: [Business_model.md](Business_model.md) (pricing), [product_master_plan.md](product_master_plan.md) (vision), [Product_roadmap.md](../Product_roadmap.md) (software build), [Business_roadmap.md](../Business_roadmap.md) (company checklist), [architecture.md](architecture.md) (tech), [api_plan.md](api_plan.md), [all_app_actions.md](all_app_actions.md).

Working product name: **SGPipeline**. Company legal name TBD.

**Disclaimer (read first).** Everything below is **directional**. Details need ironing out with counsel, accountants, and the people who join. Ideas that look progressive on paper can fail in hiring markets, tax law, or culture. This doc **raises red flags** and **offers alternatives** where a proposal is flawed or fragile. Nothing here is a promise to employees, candidates, or investors until it is written into offer letters, plan documents, and board-approved policy.

---

## 1. North star (business)

Build the production-tracking platform independents and studios wish Shotgun still were: excellent product, **excellent service**, fair pricing ([Business_model.md](Business_model.md)), and a company people are proud to work for—**fully remote**, no office theater.

Adoption first. Thin margins on usage. Real money on support bands, single-tenant / local installs, and enterprise SLAs. Culture of **excellence, civility, and service** to clients *and* to each other.

**Eat our own dogfood.** We will use this application to run our business. That was one of the keys to Shotgun's success: the people building it lived in the same product their clients used, so gaps showed up in daily work instead of only in support tickets. Company work that the product can hold—projects, tasks, notes, people, permissions, and later finance—runs in SGPipeline itself. Friend productions and private beta are part of that practice, and so is the company's own operation.

---

## 2. Journey map (high level)

```mermaid
flowchart LR
  A[Phase A\nBuild-out] --> B[Phase B\nFriend production]
  B --> C[Phase C\nInfra hardening]
  C --> D[Phase D\nPrivate beta]
  D --> E[Phase E\nPublic / scale]
  E --> F[Phase F\nSteady state]
```

Gates are **outcome-based**, not calendar-based. Dates below are order-of-magnitude guesses only.

| Phase | What it is | Rough when | Exit criteria (examples) |
| --- | --- | --- | --- |
| **A — Build-out** | Platform + first templates; Nephi (+ tiny circle) builds | Now → until dogfoodable | Company/project hierarchy, pages, permissions, events, core entities, Python API stub; one pipeline template with dummy data; docs skeleton |
| **B — Friend production** | Real show with trusted industry friends | After A is painful-but-usable | One short production tracked end-to-end; weekly retro notes; severity-ranked bug/gap list; friends would use it again |
| **C — Infra hardening** | Turn prototype hosting into real multi-tenant + ops | Overlaps late B | Backup/restore drills, observability, auth/SSO path, metering hooks, status page, support inbox, security baseline from roadmap §0 |
| **D — Private beta** | Invited clients on **live** productions | After C risk is acceptable | N paying-or-committed studios; SLA draft; incident process rehearsed; churn/feedback loop weekly |
| **E — Broader availability** | Free-to-start public cloud + support tiers | After D proves service load | Pricing live; docs; hire plan funded; legal terms public |
| **F — Steady state** | Iterate product + culture; optional raise or stay independent | Ongoing | See §8 Investment |

Product detail stays in [Product_roadmap.md](../Product_roadmap.md). Ordered business checklist: [Business_roadmap.md](../Business_roadmap.md). This file owns **company, people, money, culture, and ops readiness** narrative around that product.

---

## 3. Phase A — Build-out (product + thin company shell)

### 3.1 Product (pointer)

Follow [Product_roadmap.md](../Product_roadmap.md) Phase 0–1 and the Permissions / Configure work already in Storybook. Business parallel work: [Business_roadmap.md](../Business_roadmap.md). Do not invent a third roadmap here.

### 3.2 Company shell (even before “real” customers)

| Item | Why early | Notes |
| --- | --- | --- |
| Working bank account + bookkeeping | Separate personal and product spend | Can start as sole prop / personal LLC; migrate into the chosen entity (§5) |
| Domain, brand basics, private repo hygiene | Continuity | |
| Informal advisor / friend NDAs | Friend production will share show data | Use short mutual NDAs; don’t over-lawyer friends |
| Decision log | So later hires know *why* | Start in this repo or Notion; promote important ones to architecture / business docs |
| Personal runway plan | Founder sustainability | Red flag if runway is unspoken—burnout kills culture before policy does |

### 3.3 What *not* to overbuild in Phase A

- Full HRIS, multi-state payroll, board deck theater.
- Public marketing site polish before dogfood.
- “Culture binder” longer than the team can live.

---

## 4. Phase B — Friend production (industry dogfood)

**Goal:** Use SGPipeline on a **real** production with people Nephi trusts—friends who will be blunt, not polite.

### 4.1 Checklist

- [ ] Pick show scope that fits current product (e.g. short, indie, commercial, game vertical slice)—not a 1500-shot feature on day one.
- [ ] Written success criteria: “We can track tasks, notes, versions, and status without a shadow spreadsheet.”
- [ ] Roles: who is producer, artist, reviewer; who has Admin.
- [ ] Data rules: what’s confidential; retention after the show; export at end.
- [ ] Cadence: weekly 30-min retro; single backlog for product gaps.
- [ ] Support model for friends: Nephi (or first hire) is on a known channel (Slack/Discord)—practice the service muscle Autodesk hollowed out.
- [ ] Exit interview with each friend: keep / kill / wish.

### 4.2 Red flags

| Risk | Why it hurts | Alternative |
| --- | --- | --- |
| Friends work for free indefinitely | Guilt + biased feedback (“I don’t want to complain”) | Pay a small honorarium, credit, or equity-like thank-you; time-box the trial |
| Show depends on missing features | Dogfood becomes vaporware theater | Cut show scope to platform strengths; spreadsheet the rest *on purpose* and label it |
| Only Nephi does support | Unscalable heroics | Document every support touch as if writing the future playbook |

---

## 5. Legal entity — type, where, and whether to incorporate

**Decided path (Nephi, roadmap gate G1):** stay private by default. Entity steps follow product gates, not a fundraising calendar.

| Stage | Entity | People |
| --- | --- | --- |
| Through **successful private beta** | **Schedule C** sole proprietorship (simple books) | **Contractors** only (retainers, proper agreements—§9.3) |
| **After** that gate | **Nevada C-Corporation** | **Employees** (W-2 / multi-state payroll as needed) |
| **Only if** we take outside funding | Counsel redomiciles / converts to **Delaware C-Corp** | Same team; financing hygiene |

Funding is **not** in the plan today. Goal: **stay private forever**. Delaware is a contingency when (if ever) investor paperwork demands it—not the default end state.

### 5.1 Why this sequence

| Choice | Rationale | Watch-outs |
| --- | --- | --- |
| Schedule C + contractors through beta | Lowest overhead while product and SLA load are still proving out; matches contractor-backed support (§9.3) | **Personal liability** until C-Corp; keep contractor agreements, NDAs, and IP assignment tight; don’t misclassify people who should be employees |
| Nevada C-Corp after beta | Real company shield before W-2 hires; NV is a deliberate home for a **stay-private** corp (not “DE because startups do”) | Qualify as foreign corp where employees live; **employment law follows the worker**, not the charter state; get a CPA + employment counsel at conversion |
| Delaware only if funded | Standard ask from most US funds / option-plan tooling | Conversion cost; only pay it when money is actually on the table |

### 5.2 Options (still useful if the path changes)

| Form | Fits when | Pros | Cons / red flags |
| --- | --- | --- | --- |
| **Schedule C / sole prop** | Through private beta (our plan) | Cheap, simple | Personal liability; awkward for equity grants |
| **LLC (multi-member)** | Bootstrap, few owners, profit distributions | Flexible economics; pass-through tax | VC funds often refuse LLCs; converting later has cost |
| **Nevada C-Corp** | Post-beta hires; stay-private default (our plan) | Liability shield; corp hygiene without DE theater | Less “default startup” tooling than DE; still need foreign qualification where people work |
| **Delaware C-Corp** | Taking institutional funding / heavy option plans | Investor and option-plan standard | Double tax on dividends; formal governance; **only if we raise** |
| **Public Benefit Corp (PBC) / B Corp** | Mission lock as bylaws, not marketing | Signals values | Overhead; some investors shy away |

### 5.3 Sequence (locked)

1. **Now → successful private beta:** Schedule C; contractors with written IP/confidentiality/security terms; separate books from personal spending.
2. **After private beta succeeds:** form **Nevada C-Corp**; move into employee hiring (see §9); insurance (GL, cyber, workers’ comp) as counsel advises.
3. **If and only if** we accept outside funding: hire a firm to move to **Delaware C-Corp** and clean cap table / option plan.
4. PBC / mission lock: revisit only if we want it in bylaws—not as branding.

**CPA + employment counsel at the Nevada step; corporate counsel again only if funding is real.** Template websites are not a substitute when W-2s or equity enter the chat.

---

## 6. Phase C — Tech stack infrastructure (ops, not just features)

Product architecture lives in [architecture.md](architecture.md). Business readiness means the **company can run the service**.

### 6.1 Infrastructure checklist (company view)

| Area | Must have before private beta | Nice soon after |
| --- | --- | --- |
| Hosting | Multi-tenant cloud; staging + prod | Regional options; single-tenant SKUs |
| On-prem path | Documented install story (even if manual) | Helm/Compose polish |
| Identity | Sign-in, sessions, 2FA path | SSO (OIDC/SAML) for studios |
| Data | Backups, PITR, restore drill **done** | Customer-initiated export |
| Observability | Logs, errors, uptime | Per-tenant cost dashboards |
| Security | Encryption, secrets, dependency scanning | Pen test before big enterprise |
| Status & incidents | Public status page + internal runbooks | Customer comms templates |
| Support | Inbox, severity definitions, hours; **contractor bench OK early** if retainers + backup cover SLAs (§9.3) | Paid-tier SLAs matching Business_model; convert top specialists to employees |
| Metering | Usage events for storage / AI | Stripe invoices; support-band billing |
| Legal site | ToS, Privacy, DPA draft | Enterprise MSA / DPA negotiated |
| Compliance narrative | Honest “what we do / don’t claim” | SOC2 journey when enterprise demands it |

### 6.2 Red flag

Shipping private beta **without** a restore drill and a named human for Sev-1 is how you recreate the “Autodesk support void” you are trying to escape—except with your name on it.

---

## 7. Phase D — Private beta (invited live productions)

### 7.1 Who gets invited

- Studios / leads Nephi already knows (trust + bluntness).
- Mix of sizes: one indie, one mid vendor, one “almost Flow” team if possible.
- Written invitation: scope, data ownership, no publicity without approval, feedback duties, price (free, discounted, or support-band pilot).

### 7.2 Operating rhythm

| Ritual | Cadence | Owner |
| --- | --- | --- |
| Sev triage | Daily while beta is hot | Support lead / Nephi |
| Beta office hours | Weekly | Product |
| Written feedback digest | Weekly → company channel | Product |
| Security / access review | Biweekly | whoever owns infra |
| Go / no-go for next invitee | Per studio | Nephi |

### 7.3 Success / fail signals

**Success:** live show stays on SGPipeline; support load is stressful but documented; renewals or paid support interest.

**Fail / pause:** data loss, multi-day outages, or “we kept a parallel ShotGrid because we don’t trust you yet” without a dual-run plan—fix product and ops before adding logos.

---

## 8. Investment — when / if

### 8.1 Default posture

**Default: stay private.** No raise is in the plan. Build on revenue and thin-margin adoption ([Business_model.md](Business_model.md)). Revisit funding only if Nephi later sets an explicit “X” (hiring velocity, infra cost, or category window)—not because fundraising is the plot of the movie. Investors who need classic SaaS seat-expansion narratives will fight the pricing thesis; that is another reason to prefer independence.

If a raise ever happens, expect counsel to move the company to **Delaware C-Corp** (§5); until then **Nevada C-Corp** (post-beta) is enough.

### 8.2 Scenarios

| Path | When it fits | What you give up |
| --- | --- | --- |
| **Bootstrap / revenue-funded** | Support + usage cover hires; growth is intentional | Slower headcount; personal concentration risk |
| **Angels / small round** | Need 2–4 senior hires + infra before revenue catches up | Dilution; board/observer dynamics |
| **Seed+ VC** | Clear wedge, private beta proof, ambition to own the category | Pressure on growth, margins, maybe pricing; culture under scrutiny |
| **Strategic (studio / tool vendor)** | Distribution or legitimacy | Independence risk; product roadmaps can get captured |
| **Never raise** | Lifestyle + service business at modest scale | Possibly outspent on marketing and integrations |

### 8.3 Red flags

| Idea | Problem | Alternative |
| --- | --- | --- |
| Raise to “feel real” | Dilution without leverage | Ship Phase B–D first; raise against metrics |
| Take money that hates free-to-start | Culture and pricing war | Investor memo that locks pricing principles; or don’t take that money |
| Promise profit-sharing *and* VC-style option liquidity without modeling | Conflicting claims on the same dollar | Pick primary wealth path (cash profit share vs equity upside) and make the other secondary—see §11 |

### 8.4 If you raise: prep list

- Clean cap table; Delaware C-Corp; option pool plan.
- Metrics: usage, support load, net retention signal, infra COGS.
- Written culture / compensation principles so term sheets don’t silently kill them.
- Decide board composition early (even one independent who cares about service culture).

---

## 9. People — remote-only, first strategic hires

**Rule: no office.** Hire for timezone overlap with customers and each other (propose a **core collaboration window**, e.g. 4 hours overlap), not for HQ city.

### 9.1 Employment mechanics (do before hire #1)

- [ ] US multi-state payroll + workers’ comp path (Gusto/Rippling/etc. or similar).
- [ ] Contractor vs employee test (don’t misclassify TDs “for flexibility”).
- [ ] International: EOR (e.g. Deel/Remote) until you have in-country entities.
- [ ] Equipment stipend; security baseline for laptops; MFA everywhere.
- [ ] Offer letter templates: cash, benefits, equity/profit-share clarity, at-will (US), IP/assignment, confidentiality.

### 9.2 First strategic hires (suggested order)

Order assumes Nephi stays product/CEO-shaped through private beta. Adjust if a co-founder appears.

| # | Role | Why this early | Profile hints |
| --- | --- | --- | --- |
| **1** | **Founding engineer (platform / full-stack)** | Multiply build-out; own API, schema, reliability | Ships; cares about craft; OK remote async; empathy for TDs |
| **2** | **Customer-facing pipeline / solutions person** (“specialist” DNA from old Shotgun)** | Service differentiator; runs friend production + beta support | Ex-TD or ex-Shotgun specialist; calm under producer fire; writes things down |
| **3** | **Product designer (systems UI)** | Permissions/Configure quality is the product | Strong information design; not only marketing polish |
| **4** | **Infra / SRE-leaning engineer** | Private beta uptime and tenancy | Boring reliability > hype |
| **5** | **Operations / “Head of Company Ops” (part-time → full)** | Payroll, vendors, docs, recruiting ops | Keeps founders from drowning in paperwork |

**Later (post-beta traction):** support band expansion, second specialist, marketer who understands studios (not generic SaaS growth hacker), finance/fractional CFO when money complexity exceeds CPA-on-retainer.

### 9.3 Early support via contractors (before committing to employees)

**Short answer: yes, early on—you can staff SLA support with contractors**, and many specialist-led products should. Your differentiator is Shotgun-era service quality, not “we already have a 20-person support org.” What you **cannot** do is sell a hard SLA and hope a loose freelance network wakes up for Sev-1.

#### When it is a good fit

| Situation | Why contractors work |
| --- | --- |
| Friend production + private beta | Load is spiky; you are still learning ticket patterns |
| Paid support bands with **narrow, honest** SLAs | e.g. business-hours response, named severity definitions—not “24/7 follow-the-sun” yet |
| Bench of trusted ex-specialists / TDs | Deep pipeline empathy; culture fit; possible future hires |
| Company still validating pricing and volume | Avoid premature W-2 fixed cost |

#### Non-negotiable guardrails

1. **The company owns the SLA, not the contractor.** If the contractor is sick or quits, you still owe the client—Nephi or a backup is on the escalation path.
2. **Retainer + coverage schedule, not pure ticket-bounty.** Pay for availability (on-call window, response commitment), not only hours worked after the fact—or nobody guards the pager.
3. **Written contractor agreements:** IP assignment, confidentiality, show-data handling, security (MFA, laptop baseline), no subcontracting the SLA without approval.
4. **Misclassification hygiene:** true contractors control methods/hours within the retainer, invoice, may have other clients. If you set their schedule like an employee and forbid other work, talk to counsel—or hire them.
5. **Product access is earned:** same support philosophy, runbooks, and severity definitions as employees; shadow Nephi on early tickets; no “drive-by” contractors who don’t know Permissions/Events.
6. **Client messaging is honest:** “specialist network on retainer” is fine; pretending you have a full-time support department is not.
7. **Convert the best.** When a contractor is on the critical path every week, that is your signal for hire #2 (specialist)—don’t run a forever-contractor support brand if service is the wedge.

#### SLA design while contractor-backed (directional)

| Do | Don’t |
| --- | --- |
| Business-hours or defined on-call windows | Unfunded 24/7/365 |
| Response-time targets (ack) before resolution-time heroics | Promise fix times you can’t control on a young product |
| Severity ladder with “Nephi/backup page for Sev-1” | Single contractor as only Sev-1 human |
| Caps on concurrent paid-support logos until bench depth proven | Sell support bands faster than coverage |
| Credits/remedies you can afford | Enterprise MSA terms copied from Autodesk |

#### Red flags

| Risk | Why it hurts | Mitigation |
| --- | --- | --- |
| SLA sold, bench thin | One vacation = breach + brand damage | Two-person coverage minimum for any paid SLA; pause new support sales when coverage &lt; 2 |
| Cheapest generalist freelancers | Recreates Autodesk “tier 1 script” support | Only pipeline-literate specialists; pay well |
| Contractors with prod admin everywhere | Data/security blast radius | Least privilege; time-boxed access; audit log |
| “Contractor forever” to avoid benefits | Culture hypocrisy vs progressive employment story | Time-box the model (e.g. through Phase D); hire when revenue supports it |
| Clients demand named W-2 support | Fair for large deals | Make employee specialist a condition of higher support tiers / enterprise |

**Verdict:** Use a **small, well-paid specialist contractor bench on retainers** to satisfy early SLAs through friend production and private beta. Treat it as a **bridge to the first specialist employee**, not a permanent substitute for the service company you’re building.

### 9.4 Red flags on hiring

| Idea | Problem | Alternative |
| --- | --- | --- |
| Hire managers before ICs | Management without a team | Hire doers; “manager” title only when span requires it |
| Hire a VP Sales pre-product | Enterprise motion too early | Specialist-led expansion; sales hire when repeatable motion exists |
| Only hire people who “feel Shotgun nostalgia” | Clone the past, miss indie/future | Mix nostalgia veterans with someone who never used Shotgun |
| Unlimited unpaid “advisors” | Noise + implied promises | Paid advisors with written scope |

### 9.5 Co-founders

If someone is truly a co-founder (equity, risk, veto-shaped voice), paper it **before** private beta success makes conversations greedy. Vesting, roles, and decision rights in writing.

---

## 10. Culture — excellence, civility, service

Culture is what you **reward and correct**, not what you laminate.

### 10.1 Cultural pillars (draft)

1. **Service** — Clients and teammates get the old Shotgun specialist energy: skilled, responsive, honest about limits.
2. **Civility** — Disagreement is welcome; contempt is not. No genius exemption for cruelty.
3. **Excellence** — Prefer correct and clear over clever and fragile. Own mistakes fast.
4. **Stewardship** — Remote freedom assumes adult ownership of time, security, and communication.
5. **No caste** — Titles describe responsibility, not human worth. (Comp policy must not silently recreate caste—see §11 red flags.)
6. **No silent scoreboards** — Anyone with direct reports runs a **weekly documented 1:1** with a lightning 360 both ways and an explicit “where you stand” (§10.5). Surprises at review time are a process failure.

### 10.2 Key company documents (create as you grow)

| Document | Phase needed | Purpose |
| --- | --- | --- |
| **Mission & pillars** (1–2 pages) | A–B | Shared language |
| **Code of conduct / civility policy** | Before hire #1 | Harassment, discrimination, escalation paths |
| **Employee handbook** (living) | Hire #1 | Time off, expenses, security, equipment, communication norms |
| **How we work remote** | Hire #1 | Core hours, Slack/email norms, meeting hygiene, documentation default |
| **Support philosophy** | B | Severity, response targets, “we don’t disappear” |
| **Security & data handling** | B | Client show data is sacred |
| **Decision rights (RACI-lite)** | Hire #2–3 | Who decides product / pricing / incidents |
| **Compensation & leveling philosophy** | Before hire #1 offers | Transparency about bands, profit share, equity |
| **Performance & feedback guide** | Hire #1 (with first report) | Weekly 1:1 + lightning 360 (§10.5); how growth works without stack-rank cruelty |
| **Manager expectations** | First manager | Service to reports, not status; **weekly documented 1:1s are non-negotiable** (§10.5) |
| **1:1 notes template** | First manager | Standing lightning-360 questions + “where you stand” / stats share |
| **Incident & outage comms templates** | C | Trust under stress |
| **Onboarding checklist** | Hire #1 | See §10.4 |
| **Offboarding checklist** | Hire #1 | Access, dignity, knowledge transfer |
| **People concern / HR escalation policy** | Hire #1 | Manager-first feedback; direct-to-HR only for misconduct by that manager (§11.4) |

### 10.3 Training (lightweight, real)

| Training | Who | Cadence |
| --- | --- | --- |
| Product + Permissions / mental model | Everyone | Week 1 + when major surfaces ship |
| Support shadowing | Specialists + engineers on rotation | Ongoing in beta |
| Security / phishing / laptop hygiene | Everyone | On hire + annual |
| Civility & incident response (people) | Everyone | On hire |
| Manager training | Anyone with reports | Before they manage—includes running a lightning 360 and “where you stand” (§10.5) |
| On-call / incident | Eng + support | Before private beta |

Avoid theater training. Prefer apprenticeship: sit in real support threads.

### 10.4 Onboarding process (draft)

**Before day 1:** laptop stipend or company machine, accounts, buddy assigned, handbook + pillars sent, first-week calendar.

**Week 1:** ship a tiny internal improvement or fix a real beta ticket; meet Nephi; read support philosophy; complete security checklist; **first documented 1:1** with manager (or Nephi) including lightning 360 (§10.5).

**Day 30:** written feedback both ways; adjust role clarity; confirm the weekly 1:1 habit is real (notes exist).

**Day 90:** keep / adjust / exit with honesty (especially early hires)—no surprises if weekly “where you stand” was done in good faith.

Buddy system matters more than a video LMS.

### 10.5 Weekly 1:1s and lightning 360 (required)

**Rule:** Anyone with **direct reports** holds a **1:1 every week** with each report. The meeting is **documented** (short written notes both can see). Skipping is a manager failure, not a badge of “we’re too busy shipping.”

This is the primary named feedback path. Ideas and concerns normally climb the **manager chain**; C-suite reads a **weekly summary** of bubbled feedback (§11.4). That does not replace the 1:1.

#### Agenda shape

1. **Normal business** — priorities, blockers, decisions, client/support load, career logistics as needed.
2. **Lightning 360 (both directions, every week)** — a small, standing mutual check-in. Not a performance trial; a habit of truth-telling.
3. **Where you stand** — the manager’s obligation to keep the report current on how things are going (see below). The report may mirror that honesty upward.

#### Standing lightning-360 questions (ask each other every week)

| Asked of the other person | Intent |
| --- | --- |
| **“What do you think could be better?”** | Open the aperture: team, process, product, client service, collaboration—not only the individual. |
| **“What can I do better?”** | Personal accountability both ways: manager asks the report; report asks the manager. |

Optional follow-ups when useful (not mandatory every week): “What should I keep doing?” / “Is there anything you’re worried we’re not saying?”

Answers go in the **shared 1:1 notes**. Vague praise without a “could be better” is incomplete; cruelty without civility violates the code of conduct.

#### “Where you stand” — sports-team honesty

If we were a sports team, the coach and the player would both know the stats—and would be allowed to say them out loud.

**Manager → report (required every week, in substance if not a spreadsheet):**

- Share a clear read on how the person is doing relative to expectations—wins *and* gaps. Examples of the tone we want: “Your batting average is the highest on this stretch—here’s what I’m seeing.” / “Your batting average is the lowest right now—here’s the pattern and what ‘good’ looks like next week.”
- No silent scoreboards. A report should never first learn they are failing at a quarterly review or an exit conversation.
- When there isn’t a numeric metric, use concrete observables (tickets closed quality, support tone, design review outcomes, reliability of estimates, client trust). Inventing fake KPIs to sound “sports” is worse than plain language.

**Report → manager (encouraged every week; protected when honest):**

- Same spirit upward: “Coach, your win–loss with this beta client is the worst in the league—what’s going on?” / “Coach, morale is really low right now.” / “We’re winning on product and losing on response time.”
- Managers thank candor in the notes; retaliation for good-faith upward stats is a conduct violation.

#### Documentation minimum

| Field | Notes |
| --- | --- |
| Date + pair | Who met |
| Business bullets | Few lines |
| Lightning 360 | Both answers to both standing questions (can be one sentence each) |
| Where you stand | Manager’s explicit read; report’s upward read if given |
| Commitments | Who owes what by when |

Store where both can access (HRIS 1:1 tool, shared doc, or agreed system). Ops may audit **that 1:1s happened**, not to grade the poetry of the notes.

#### Red flags & alternatives

| Risk | Why | Mitigation |
| --- | --- | --- |
| Theater notes (“all good / n/a”) | Habit dies; surprises return | Manager training; skip-level asks “when did you last hear where you stand?” |
| Weaponized weekly critique | Civility collapse | Questions are about improvement; Code of Conduct still applies; escalate abuse |
| Time zones / PTO | Blind adherence | Same week async written lightning 360 + stand-read if live meeting slips; not a free pass to ghost |
| Too many reports | Calendar math | Cap span so weekly 1:1s are possible; hiring more managers beats fake 1:1s |
| Metrics theater | Vanity dashboards | Prefer a few real signals; narrative beats junk stats |

---

## 11. Progressive compensation and benefits

**Intent:** be **generous and progressive** relative to industry norms—without creating policies that are illegal, unhireable, or quietly unfair.

### 11.1 Benefits (directional target)

Aim for “best place pipeline people have worked,” remote-native:

| Area | Directional offer | Notes |
| --- | --- | --- |
| Health | High-quality medical/dental/vision; employer-rich contribution | Country-specific packages via EOR |
| Mental health | Stipend or covered app + normalized time off | |
| Time off | Generous PTO or salaried trust-based leave + documented minimums | Trust-based needs **manager norms** or people burn out silently |
| Parental | Paid parental leave above local minimum | |
| Learning | Annual budget for courses/conferences | |
| Gear | Home office + computer stipend/refresh cycle | |
| Retirement | 401(k) match (US) or local equivalent when feasible | Phase with headcount |
| Wellness / remote | Coworking stipend optional (still no company office) | |
| Sabbatical | After N years | Later-stage |

**Red flag:** promising “unlimited PTO” with no minimum and a hero culture → people take *less* leave. Alternative: unlimited with a **required minimum** and leadership modeling time off.

### 11.2 Profit-sharing distribution plan (directional)

**Idea:** a meaningful share of profits goes to employees on a transparent formula—not only executives.

**Sketch (needs CPA + counsel):**

1. Define **Profit** carefully (e.g. operating profit after reserves for tax, runway, and infra)—not “whatever’s in the bank.”
2. Board/founders set an annual **pool %** of eligible profit (e.g. 10–25%—number TBD).
3. Allocate pool by a published formula: e.g. weighted by FTE months + maybe a smaller tenure factor; **avoid pure executive discretion**.
4. Pay in cash after audit/close; communicate the formula every year.

**Red flags & alternatives**

| Issue | Why | Alternative |
| --- | --- | --- |
| Profit share **and** heavy VC equity story | Same dollar can’t fully satisfy both narratives | Early: cash profit share. If you raise: options/RSUs primary upside; profit share becomes smaller “dividend-like” bonus on actual profits |
| Pool defined on vague “profit” | Distrust | Written plan; employee-readable example with fake numbers |
| Only tenure-weighted | Punishes growth hires | Cap tenure weight; emphasize contribution months |
| Promised during unprofitable years | Cynicism | Publish: “No pool unless X reserve and Y profit threshold met” |

### 11.3 Pay compression rule — “managers ≤ ~10% above direct reports”

**Stated idea:** any manager’s salary cannot be more than **~10% higher** than their direct reports’, all the way to the C-suite.

#### Red flags (serious)

1. **Market collision.** Senior eng / specialist market rates often exceed “manager +10% above a junior report.” You will either (a) underpay managers and fail to hire, (b) inflate all report salaries to lift the manager, or (c) quietly break the rule.
2. **Promotion traps.** Promoting a top IC to manager can **cut** their pay if the team is junior—or force a team-wide raise you can’t afford.
3. **Span games.** People invent fake reports or flat structures to justify pay.
4. **C-suite absurdity.** A CEO capped at +10% above their reports may earn less than a staff engineer in a hot market—or force the entire company onto an uncompetitive cash floor.
5. **Equity blindness.** Cash-only caps ignore that execs often take equity risk; a pure salary cap without total-comp design misreads the problem you’re solving (status caste), not the tool (10%).
6. **Legal/admin.** Rigid formulas can interact badly with local pay-equity laws and with documented bona fide role differences—counsel must review any published ratio rule.

#### Alternatives (recommended direction)

Pick a principle that survives contact with talent markets:

| Alternative | Mechanism | Pros | Cons |
| --- | --- | --- | --- |
| **A. Ratio bands by level, not 10% to direct reports** | e.g. no employee cash comp above **3×** (or 5×) company **median**; publish yearly | Progressive; CEO-to-worker transparency; hireable | Less “manager humility” symbolism |
| **B. Manager cash premium cap vs team median** | Manager base ≤ team median + **25–40%** (tune to market) | Keeps spirit; allows skilled leads | Still needs exceptions |
| **C. Total compensation philosophy** | Cash closer across levels; **upside** via profit share / equity that scales with responsibility and tenure | Aligns with generosity + progressive optics | Needs clear equity education |
| **D. IC dual ladder** | Staff/Principal ICs can out-earn managers | Prevents “manage to get paid” | Must be real, not poster |
| **E. Exception board** | Written exceptions for scarce skills (security, specialist) with expiry | Honesty | Can become loophole farm—require public internal log |

**Directional recommendation:** keep the **spirit** (reject executive caste; managers are servants of the work), replace hard **10% vs each direct report** with:

- dual career ladder (IC ≈ manager pay at equal level),
- a **company-wide cash ratio** (e.g. highest cash : median cash),
- transparent bands,
- profit-sharing that is not title-gated,
- and a **manager premium guideline** vs team median in a hireable range (research at offer time; don’t tattoo 10% into the brand until modeled).

If you still want a memorable rule for culture decks, prefer: **“No manager is paid for status—only for scope—and ICs can out-earn managers.”** That’s enforceable in leveling without breaking recruiting.

### 11.4 Feedback escalation and weekly C-suite review (no anonymous C-suite channel)

**Decision (directional):** We do **not** run an anonymous at-will C-suite feedback hotline. Feedback uses the normal people path, with a hard exception for misconduct by one’s manager. C-suite still stays accountable by **reading a weekly summary** of what managers escalate—so good ideas and useful critique are worth saying out loud in 1:1s, because they can get adopted at the top.

#### Path (widely known)

1. **Default:** Employee brings ideas, concerns, and “could be better” items to their **direct manager**—usually in the weekly 1:1 / lightning 360 (§10.5).
2. **Manager duty:** Capture what matters in 1:1 notes; act locally when they can; **escalate** themes, proposals, and unresolved issues upward so they can appear in the weekly C-suite feedback summary.
3. **Exception — go straight to HR:** If the complaint is an **HR / Code of Conduct violation involving the direct manager** (harassment, discrimination, retaliation, ethics, safety, etc.), the employee may report **directly to HR** (or the designated people trustee before a formal HR hire). They are not required to confront or route through that manager.
4. **Weekly C-suite summary review:** Every week, C-suite reviews a short digest of escalated feedback and notable lightning-360 themes (product ideas, morale signals, process breaks, client-service patterns). Adopt, defer, or decline—with enough visibility back down the chain that people see the loop close when something lands.

This is meant to mitigate the usual anonymous-channel problems (weaponization, fake anonymity at small N, bypassing managers) while still making upward feedback **rational**: speaking up can change company direction, not just vent into a void.

#### What managers escalate into the weekly digest (examples)

- Recurring “what could be better?” themes across 1:1s  
- Concrete proposals (tooling, process, benefits, product)  
- Morale / load / civility signals that need executive attention  
- Client-service patterns that need a company stance  
- Blockers the manager cannot clear alone  

Not every 1:1 line item goes to C-suite—managers exercise judgment; burying systemic issues is a manager failure.

#### Red flags (still real) & mitigations

| Risk | Why | Mitigation |
| --- | --- | --- |
| Managers filter out criticism of themselves | Digest becomes flattery | Lightning 360 is documented; skip-levels and HR can sample; retaliation for good-faith upward feedback is a conduct violation |
| “I told my manager” and nothing happens | Cynicism | Managers owe a follow-up in a later 1:1 (“escalated / fixed locally / won’t do and why”); C-suite digest has owners |
| People save everything for HR | Skips fixing work issues | Clear handbook: work/process/ideas → manager; **misconduct by manager** → HR |
| Weekly digest becomes theater | Status meeting without decisions | Digest ends with adopt / defer / decline; a few outcomes published internally each month |
| Tiny company = HR is the founder | Conflict when complaint is about founder | External counsel or advisor as intake for founder-related complaints until independent HR exists |

#### Design stack (replaces anonymous C-suite channel)

1. **Weekly documented 1:1 + lightning 360** (§10.5)—backbone.  
2. **Manager-first escalation** for ideas and workplace feedback.  
3. **Direct-to-HR** only for HR violations involving that manager (and equivalent protected paths required by law).  
4. **Weekly C-suite feedback summary review**—known company ritual; encourages useful input because adoption is possible.  
5. Optional later: quarterly engagement pulse and deeper annual reviews—still not an anonymous C-suite hotline.

---

## 12. Governance as you grow

| Stage | Governance |
| --- | --- |
| Solo / pre-hire | Nephi decides; write decisions down |
| 2–8 people | Weekly company meeting; public backlog; no fake hierarchy |
| Private beta | On-call rotation; written incident commander role |
| With investors / board | Board packet includes **support quality** and **culture pulse**, not only ARR |
| With profit share | Annual plan communication; employee Q&A |

---

## 13. Comprehensive to-do list (company track)

Use as a living checklist alongside product roadmap.

### Formation & legal

- [ ] Choose entity path (§5) with lawyer + CPA  
- [ ] EIN, bank, accounting system  
- [ ] IP assignment from founder(s) to company  
- [ ] ToS, Privacy, DPA drafts  
- [ ] Customer MSA / support terms for beta  
- [ ] Insurance: general liability, cyber, workers’ comp, D&O when board/investors  

### Finance

- [ ] Runway model (personal + company)  
- [ ] Usage COGS model tied to Business_model  
- [ ] Support-band pricing calculator  
- [ ] Profit-sharing plan draft + tax treatment  
- [ ] Equity plan draft (if/when C-Corp)  
- [ ] “Raise or not” decision criteria written  

### People & culture

- [ ] Pillars + code of conduct  
- [ ] Handbook v0  
- [ ] Remote how-we-work  
- [ ] Comp philosophy (bands, ratio alternative to raw 10%, profit share)  
- [ ] Benefits broker / EOR setup  
- [ ] Onboarding / offboarding checklists  
- [ ] Weekly 1:1 + lightning 360 policy in handbook; notes template live (§10.5)  
- [ ] Manager-first escalation + direct-to-HR exception + weekly C-suite feedback digest ritual (§11.4)  
- [ ] Scorecards for hires #1–3  
- [ ] Recruiter or async hiring pipeline when ready  

### Ops & infra (company)

- [ ] Status page  
- [ ] Support inbox + severity definitions  
- [ ] Incident runbooks + restore drill  
- [ ] Security baseline  
- [ ] Metering + billing path  
- [ ] Beta invite / NDA / data-handling pack  

### Go-to-market (light until D)

- [ ] One-page narrative (Shotgun-quality service, fair pricing, indie→studio)  
- [ ] Docs skeleton (admin / artist / producer / TD)  
- [ ] Reference friend-production story (with permission)  

---

## 14. Open questions (need Nephi decisions)

1. ~~Legal home / entity path?~~ **Decided (G1):** Schedule C + contractors through successful private beta → Nevada C-Corp + employees → Delaware C-Corp only if funded; goal stay private (§5).  
2. Co-founder(s) in mind, or intentional solo founder through beta?  
3. ~~Bootstrap vs raise?~~ **Decided lean:** stay private / revenue-funded; no raise in the plan; Delaware path only if that changes. Remaining: what concrete “X” would ever reopen a raise discussion?  
 
4. Which progressive pay alternative (§11.3) should we model first with real salary numbers?  
5. PBC / mission lock: meaningful, or culture-doc only?  
6. First hire: engineer or specialist? (This plan suggests engineer then specialist; service brand might argue the reverse once dogfood starts.)  
7. Friend production: which show, which friends, what honorarium?  
8. Brand / company name for contracts (SGPipeline vs something else)?  

---

## 15. Summary recommendation (directional)

| Topic | Recommendation |
| --- | --- |
| Journey | A build → B friend show → C harden infra → D private beta → E public; don’t skip restore drills or support design |
| Entity | **Schedule C + contractors through private beta → Nevada C-Corp + employees → DE only if funded**; stay private by default (§5) |
| Office | None; remote-first with core overlap hours |
| First hires | Platform engineer → specialist/service → systems designer → infra → ops (W-2 after Nevada C-Corp) |
| Early SLA support | **Yes via specialist contractors on retainer** through beta (§9.3)—company still owns the SLA; convert when load is steady |
| Investment | **Not in the plan**; stay private; raise only if a later Nephi decision reopens it |
| Culture | Short pillars + real support apprenticeship + docs that match behavior; **weekly documented 1:1s with lightning 360 and “where you stand”** (§10.5) |
| Benefits | Generous, country-real, minimums on “unlimited” leave |
| Profit share | Yes, as a **written cash plan** on defined profit; reconcile carefully with any equity story |
| 10% manager rule | **Spirit yes; literal 10%-to-reports no**—use dual ladder + company ratio + hireable manager premium |
| C-suite feedback | No anonymous hotline: manager-first path, HR direct only for manager misconduct, **weekly C-suite summary review** of escalated feedback so good ideas can get adopted (§11.4) |

---

## Misc

This document does not create employment rights. It is a planning artifact. When a rule matters, promote it into handbook, plan documents, and offer letters—and have counsel review anything about pay ratios, anonymity, profit sharing, and equity.
