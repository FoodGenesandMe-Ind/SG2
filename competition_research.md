# Competition research

**Date:** 26 November 2026  
**Product context:** SGPipeline — customizable production-tracking platform (Company → Projects → entities/pages/permissions/events), free-to-start, unlimited users, usage-based metering (storage / bandwidth / agents), paid support bands, single-tenant and local install. See [Business_model.md](Business_model.md), [Expectations_Fundamentals.md](Expectations_Fundamentals.md), [roadmap.md](roadmap.md).

**Method:** Public pricing pages, vendor IR / Sacra estimates, Autodesk Q3 FY26 results, industry write-ups, community threads. Figures marked _estimate_ are third-party (mostly Sacra) unless from a company’s own filing. Markets move; refresh before fundraising or pricing launches.

---

## Executive takeaways

1. **Direct M&E competition is real but soft in growth.** Autodesk’s whole Media & Entertainment family did only **~4% YoY** revenue growth in Q3 FY26 ($86M that quarter) while Autodesk overall grew ~18%. Flow is entrenched at big studios, slow-growing, and still sells **named seats** (~$390/user/year). Support quality is a recurring studio complaint—exactly the opening Nephi’s network already feels.

2. **ftrack / Kitsu / NIM win on price and focus, not on “platform + AI + finance.”** They undercut Flow on seats ($25–€30/user/mo class) and self-host options. None of them meaningfully match Generative Scheduling + Template Builder + Migration Assistant + Finance firewall + Footage Charts. ftrack’s automation is Actions/webhooks (studio-written), not agentic AI.

3. **Customizable databases (Airtable, Notion, monday, Quickbase, Baserow, NocoDB) are the other competitive wall.** Studios already abuse Airtable/Notion for “production tracking lite.” Those products are **growing**, **racing on AI**, and **still charging seats**—often _raising_ effective price while bolting on credit meters for agents. They will not ship Shot/Version/RV/Toolkit depth, but they set buyer expectations for “I can make my own tables and pages for free / cheap.”

4. **Prices are not reflecting cheaper software ops.** Classic SaaS COGS fell for years (cloud, open source, fewer ops people). Vendors did **not** pass that through as permanent price cuts. In 2025–26 the story flipped: **AI raised COGS**, so the industry response is seat + **credits**, tier fences, and selective list-price increases—not “software got cheaper, so seats got cheaper.” SGPipeline’s usage-based / unlimited-users pitch is therefore **against the market grain**, which is both the opportunity and the margin risk (especially on agents).

5. **Valuations compressed; businesses did not die.** Airtable went from ~$11.7B (2021) to a Bending Spoons deal around **~$1.3B equity / ~$2.25B EV** on ~$480M ARR (~2.7× ARR). monday.com is a ~$1.2B+ revenue public company still growing high teens–20s%. The lesson: category leaders can be healthy _and_ overvalued; our window is product + pricing + support, not “SaaS is over.”

6. **SGPipeline’s wedge, ranked:** (a) kill seat tax for light/read-only users; (b) Flow-class schema/pages/events/API with indie-friendly onboarding; (c) specialized support; (d) AI that builds templates and migrates, not just chat; (e) Footage Charts + Finance as production-management depth Airtable cannot fake and Flow under-serves.

---

## Competitive map

```text
                    Production depth (shots, versions, DCC, review)
                         ▲
                         │
         Flow/ShotGrid ● │ ● ftrack
                         │ ● Kitsu / NIM
                         │
         Frame.io ●      │      ● SyncSketch     (review-only)
                         │
    ─────────────────────┼──────────────────────────► Schema flexibility
                         │                            (custom tables/pages)
         Smartsheet ●    │
         Quickbase ●     │ ● Airtable
         monday ●        │ ● Notion / Coda
                         │ ● Baserow / NocoDB
                         │
                         │ ● Retool (internal tools)
                         ▼
                    Low production-specificity
```

| Tier                             | Who                                                         | Relationship to us                                                    |
| -------------------------------- | ----------------------------------------------------------- | --------------------------------------------------------------------- |
| **Primary**                      | Autodesk Flow Production Tracking (ShotGrid)                | Head-to-head replacement target                                       |
| **Primary-adjacent**             | ftrack Studio, Kitsu (CGWire), NIM                          | Same buyer, often “Flow but cheaper / open / on-prem”                 |
| **Review specialists**           | Frame.io (Adobe), SyncSketch (Unity), Flow Capture (Moxion) | Overlap on review; not full trackers—partners or feature benchmarks   |
| **Flexible databases / work OS** | Airtable, Notion, monday.com, Coda, Smartsheet, Quickbase   | Steal indie & early studio budget; set UX/AI expectations             |
| **Open / self-host DBs**         | Baserow, NocoDB                                             | Pricing/philosophy cousins (ownership, cheaper seats, AI assistants)  |
| **Internal-tools builders**      | Retool                                                      | Different buyer (ops apps); relevant for “BYO UI on our API” thinking |

---

## Tier A — Production tracking (direct)

### A1. Autodesk Flow Production Tracking (formerly ShotGrid)

| Dimension          | Snapshot (late 2026)                                                                                                                                                                                                                                                                  |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **What they sell** | Cloud production management: entities, pages, permissions, scheduling, resource planning, RV review, Toolkit/DCC integrations, Generative Scheduling (Autodesk AI), Autodesk Assistant                                                                                                |
| **Pricing**        | Named user. ~**$50/user/mo** monthly, **~$390/user/year** annual, ~$1,170/3 years (US list via third-party mirrors of Autodesk’s page, Nov 2026). No free plan; 30-day trial. Every signer needs a seat—including light/read-only                                                     |
| **Growth**         | Autodesk **M&E product family** Q3 FY26: **$86M revenue, +4% YoY** (constant currency), vs company +18%. Flow is not broken out alone; M&E is the slowest major Autodesk family                                                                                                       |
| **AI**             | Generative Scheduling + in-product Assistant. Real, marketed, but still bolted onto a classic tracker—not “AI builds your whole studio template”                                                                                                                                      |
| **Support**        | Community reports (2026) of AI-gated human support (“ask the Assistant to create a case”). Matches the master-plan thesis that Autodesk hollowed out specialized Shotgun-era service                                                                                                  |
| **Strengths**      | Schema depth, Toolkit ecosystem, RV, enterprise security (SSO, 2FA, IP allowlist, project isolation), brand lock-in at Disney-class studios                                                                                                                                           |
| **Weaknesses**     | Seat tax; cloud-first / on-prem retreat; support friction; slow M&E growth; customization cost of ownership; no Footage Charts–class inventory planning; Finance not a firewalled module. Query fields cannot be sorted, and pipeline-step columns are hard-coded rather than a query |

**Implication:** Compete on **price architecture + support + migration + indie onboarding**, not by cloning Autodesk’s UI. Match the entity/page/event/API spine; win on unlimited users and specialist care.

### A2. ftrack (Backlight)

| Dimension      | Snapshot                                                                                                                                                                   |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **What**       | End-to-end tracking + browser review + scheduling/Gantt + API + DCC integrations                                                                                           |
| **Pricing**    | Review-only ~$10–15/user/mo; **Studio ~$25/user/mo annual** ($30 monthly); Enterprise contact; storage add-ons; Review Pro workspace add-on. External reviewers often free |
| **AI**         | Rule automation (Actions, webhooks)—**not** generative AI scheduling as of mid/late 2026 write-ups                                                                         |
| **Strengths**  | Closer price for mid studios; solid review; self-host option on Enterprise; less “Autodesk tax”                                                                            |
| **Weaknesses** | Smaller ecosystem than Flow; less customizable schema culture than ShotGrid-class platforms; AI lag                                                                        |

**Implication:** Price floor for “serious tracker seats.” Our unlimited-user model must still look cheaper than ftrack when a studio has many producers, clients, and executives who barely click.

### A3. Kitsu (CGWire)

| Dimension      | Snapshot                                                                                                                       |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| **What**       | Open-source production tracker (shots, assets, breakdowns, playlists, notes); Blender-friendly; cloud Agency or self-host free |
| **Pricing**    | Self-host free; hosted often cited ~**€20–€30/user/mo** depending on plan/support packaging                                    |
| **AI**         | Not a primary differentiator; pipeline glue often via Prism and OSS tools                                                      |
| **Strengths**  | Cost, openness, Blender studios, multi-studio collab                                                                           |
| **Weaknesses** | Less Toolkit depth than Flow; less “build any workflow” platform story; enterprise packaging thinner                           |

**Implication:** Open-source gravity for indies. Our Template Builder + free multi-tenant start must feel _easier_ than standing up Kitsu, while local install remains available for air-gapped shops.

### A4. NIM (NIM Labs)

| Dimension      | Snapshot                                                                                                                 |
| -------------- | ------------------------------------------------------------------------------------------------------------------------ |
| **What**       | On-prem / VM production management with **bid vs actual** financial intelligence; shot tracking; visual scheduling (7.0) |
| **Pricing**    | ~**$30/user/mo annual**, ~$40 monthly; volume for 50+                                                                    |
| **Strengths**  | Finance-aware tracking; data stays on studio iron—validates our local-install path                                       |
| **Weaknesses** | Smaller community; IT burden; stronger in commercial VFX/post than animation/games breadth                               |

**Implication:** Proof that **on-prem + money** still sells. Our Finance module should learn from NIM’s bid/actual clarity without abandoning cloud-first indies.

---

## Tier B — Review / media (overlap, not full substitutes)

| Product          | Owner                | Pricing (indicative)                            | Notes                                                                  |
| ---------------- | -------------------- | ----------------------------------------------- | ---------------------------------------------------------------------- |
| **Frame.io**     | Adobe                | Free (2 members); Pro ~$15/member/mo; Team ~$25 | Industry review benchmark; Camera to Cloud; not a shot/task DB         |
| **SyncSketch**   | Unity                | Free Light; Indie ~$9–12/user/mo; Team ~$19–25  | Best-in-class frame drawovers for animation; per-seat scales painfully |
| **Flow Capture** | Autodesk (ex-Moxion) | Bundle / Autodesk sales                         | On-set / dailies; complementary to Flow PT, not a tracker              |

**Implication:** Do not try to out-Frame.io Frame.io on day one. Ship “good enough” browser review + Open RV path (roadmap Phase 3); treat Frame/SyncSketch as integration or “bring your review” options later. Per-seat review tools reinforce our thesis that **headcount billing punishes collaboration**.

---

## Tier C — Customizable databases & work platforms (Airtable and peers)

These are not ShotGrid clones. They **are** how many small studios and design teams start—and they own the narrative for “custom tables, views, automations, AI that builds apps.”

### C1. Airtable

| Dimension            | Snapshot (2025–2026)                                                                                                                                                                                                                                                                                                                                                            |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **ARR**              | _Est._ ~**$480M** (mid-2026), ~**+16% YoY** from ~$440M EOY 2025 (Sacra)                                                                                                                                                                                                                                                                                                        |
| **Valuation / exit** | Peak ~$11.7B (2021) → secondary ~$4B (early 2026) → **Bending Spoons acquisition** ~$1.285B equity / ~$2.25B EV (~**2.7× ARR**)                                                                                                                                                                                                                                                 |
| **Customers**        | Claims **500k+ orgs**, high Fortune 100 penetration                                                                                                                                                                                                                                                                                                                             |
| **Pricing**          | Still **per seat**. Public pages/reporting: Free; Team ~**$20**/user/mo annual; Business ~**$45**/user/mo annual; Enterprise custom. (Older Plus/Pro labels still appear in some write-ups—verify at close.)                                                                                                                                                                    |
| **AI**               | Aggressive “refounding” as AI-native: **Omni** (NL → apps), Field Agents, Assistant, doc analysis, web enrichment; **Superagent** stand-alone multi-agent product (pricing explored ~$20–$200/user/mo class with credits). AI bundled into plans with **credit packs**; CEO explicitly willing to **sacrifice gross margin** for AI growth. Gross margins previously cited ~90% |
| **Market**           | G2 no-code Leader (high satisfaction). Growth tilted to **enterprise** (reported very high NDR in largest segment)                                                                                                                                                                                                                                                              |

**Are they growing?** Yes, mid-teens ARR—mature, not exploding.  
**Keeping up with AI?** Yes—among the most aggressive in the flexible-DB set.  
**Passing through lower software costs?** **No.** Seats stayed; AI credits added; valuation reset was multiple compression, not a consumer price cut.

**Threat to us:** Indies prototype pipelines in Airtable. **Opportunity:** Airtable cannot be a serious Version/publish/DCC/Event/Footage Chart system; migration story (“graduate from Airtable when the show gets real”) is credible if onboarding is gentle.

### C2. Notion

| Dimension   | Snapshot                                                                                                                                                     |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **ARR**     | _Est._ ~**$865M** (Jul 2026), ~**+82% YoY**—fastest major workspace player                                                                                   |
| **Pricing** | Free / Plus ~$10 / **Business ~$20** seat with Agent gated; Enterprise custom; **credits** for heavier agent use                                             |
| **AI**      | Core to growth (>half ARR from AI-enabled customers _est._). Margins _est._ **~90% → ~80%** as AI COGS hit. Pricing journey: add-on → bundle/raise → credits |
| **Fit**     | Docs + light DBs. Studios use it for bibles, notes, soft tracking—not pipeline truth                                                                         |

**Takeaway:** Notion proves **AI-led growth works** and that **bundling AI into seats raises ARPU** even when unit costs rise. Our “BYO agent + metered in-app agents” must be clearer and fairer than Notion’s opaque allowances.

### C3. monday.com (public)

| Dimension          | Snapshot                                                                                         |
| ------------------ | ------------------------------------------------------------------------------------------------ |
| **FY2025 revenue** | **$1.232B**, **+27% YoY**; FY2026 guide ~$1.45–1.46B (~**+18–19%**)                              |
| **Margins**        | Non-GAAP op. margin ~**14%** (2025); guiding slightly lower as AI scales                         |
| **AI**             | Unified AI platform (sidekick, vibe, agents, workflows); vibe hit ~$1M ARR quickly after pricing |
| **Pricing**        | Seat-based work OS + AI credit consumption emerging                                              |

**Takeaway:** Work OS category still grows at scale. monday is a **budget competitor** for producers who think “project management,” not “production tracking.” Win by speaking pipeline language Airtable/monday fumble.

### C4. Smartsheet

- Enterprise work management; spent 2025–26 repairing core + **repricing**: complaints about paying full seats for rare users → **base fee + credits** for AI/automations/API.
- Futurum (2026): buyers rank **consumption** above per-seat for _core_ software; still want predictable AI line items.
- AI feature race: behind monday/Asana; betting on governance and scale.

**Takeaway:** Even incumbents admit **seat tax for light users is broken**—validates Business_model. Their fix is credits _plus_ seats, not unlimited users.

### C5. Quickbase, Coda, Baserow, NocoDB, Retool

| Product       | Position                     | Pricing signal                                                                   | AI                                                   |
| ------------- | ---------------------------- | -------------------------------------------------------------------------------- | ---------------------------------------------------- |
| **Quickbase** | Enterprise operational apps  | ~$35–55/user/mo annual + platform minimum; no free                               | Governance-heavy; slower “fun” AI narrative          |
| **Coda**      | Docs-as-apps                 | Maker-based (~$12–36/doc maker)                                                  | Packs + AI inside docs                               |
| **Baserow**   | OSS Airtable-like; self-host | Free self-host; cloud ~$12–22/user                                               | **Kuma** assistant builds DBs/automations (2025 2.0) |
| **NocoDB**    | Spreadsheet UI on SQL        | Free tier; Plus ~$12; interesting **pay ~9 seats → unlimited users** cloud packs | Automations + AI field direction                     |
| **Retool**    | Internal tools               | Builder vs end-user split; AI credit pools; air-gap Enterprise                   | AI Actions with BYO key on higher tiers              |

**Takeaway:** Open-source and “unlimited after N seats” experiments (NocoDB) show the market **already probing** post-seat economics. Baserow’s Kuma is a crude cousin of our Template Builder—prove we go further (dummy data, promote to Templates, production entities, migration).

---

## Pricing & cost structure: are vendors passing savings through?

### What actually got cheaper (2015–2023)

- Commodity cloud compute/storage, Postgres, containers, open-source UI stacks.
- Fewer humans needed for basic multi-tenant hosting.
- → Gross margins for pure SaaS often **75–90%**.

### What vendors did with that surplus

- Mostly **kept or raised seat prices**, funded S&M, and expanded feature surface.
- Free tiers existed as acquisition funnels, not as “software should be near-free.”
- Autodesk Flow still ~**$390/seat/year** with no free plan.

### What happened in 2024–2026 (AI)

| Pressure                                                                          | Industry response                                                                                                            |
| --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Inference COGS (assistants cheap; **agents expensive**)                           | Seat + **credit packs**; tier fences (Notion Business); separate agent SKUs (Airtable Superagent)                            |
| Gross margin compression (Notion ~90→80%; AI-native products often cited ~45–60%) | Protect margin via meters; some CEOs _choose_ lower margin for growth (Airtable)                                             |
| Buyer revolt on seats for light users                                             | Smartsheet base+credits; NocoDB unlimited-after-N; **almost nobody** ships true unlimited users + pure usage for the core DB |
| Valuation multiples                                                               | Collapsed (Airtable ~24× → ~3× ARR class); **list prices did not collapse with them**                                        |

**Direct answer:** **No—list prices do not reflect the decreased cost of running a traditional software company.** The surplus was captured by vendors/investors. Now AI is **increasing** variable cost, so pricing is getting _more_ complex and often _more_ expensive for heavy users, while light users still overpay under seat models.

**SGPipeline alignment:**

| Our model                                                             | Market fit                                                            |
| --------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Free to start, unlimited users                                        | Rare; high adoption potential; must meter storage/bandwidth hard      |
| Usage (storage, bandwidth, agents) at cost + overhead + modest margin | Matches how AI _must_ be billed; extends honesty to the whole product |
| Paid support bands (not product seats)                                | Attacks Autodesk/Flow pain; monetizes the thing studios say they miss |
| Single-tenant / local at cost + markup                                | Matches NIM / ftrack Enterprise / Retool air-gap buyers               |

**Risk:** If agent usage is generous and under-priced, we recreate Airtable’s margin choice without their ARR. Meter agents from day one (architecture already says so).

---

## AI race scorecard (qualitative)

| Player                | AI posture                                                | Pace                                  |
| --------------------- | --------------------------------------------------------- | ------------------------------------- |
| Notion                | Agents + search + meeting notes; growth engine            | **Leading** (workspace)               |
| Airtable              | Omni, Field Agents, Superagent; AI-native refound         | **Leading** (flexible DB)             |
| monday.com            | Platform AI + priced vibe/agents                          | **Fast**                              |
| Smartsheet            | Catch-up + governance                                     | **Behind** feature; fixing packaging  |
| Baserow               | Kuma assistant                                            | **Emerging** (OSS)                    |
| Flow / Autodesk       | Generative Scheduling + Assistant                         | **Present** but not category-defining |
| ftrack / Kitsu / NIM  | Automation ≠ LLM agents                                   | **Lagging**                           |
| Frame.io / SyncSketch | Some transcription / assist features; not agent platforms | **Narrow**                            |

**Implication:** In flexible DB land, AI is table stakes. In production tracking, AI is still a **white space** beyond scheduling assistants. Our Template Builder, Migration Assistant, wiki-aware help, and Footage Chart scenarios can leapfrog _tracker_ competitors without needing to out-Omni Airtable on day one—but the **in-app agent** must feel modern or indies will keep a Notion tab open forever.

---

## Who we lose to, by customer segment

| Segment                                   | Likely status quo                    | Why they leave / stay                                                      |
| ----------------------------------------- | ------------------------------------ | -------------------------------------------------------------------------- |
| **Solo / tiny indie**                     | Notion, Airtable, sheets, free Kitsu | Need zero friction + free start; Flow is absurd on seats                   |
| **Small Blender studio**                  | Kitsu, ftrack, Airtable              | Price + Blender path; we win with templates + review + unlimited producers |
| **Mid VFX / animation**                   | Flow or ftrack                       | Switching cost; Migration Assistant is mandatory                           |
| **Large / feature animation**             | Flow (+ custom pipeline)             | Support + Footage Charts + Finance + on-prem/single-tenant                 |
| **Design / automotive / “Flow-adjacent”** | Airtable, monday, Flow               | Custom tables story; don’t require full film schema day one                |
| **Commercial post**                       | NIM, Flow, Frame.io                  | Bid/actual + review; Finance module relevance                              |

---

## Strategic takeaways for SGPipeline

1. **Primary enemy is Flow’s commercial model and support decay**, not Flow’s entity model. Match the spine; invert the bill.

2. **Secondary enemy is Airtable/Notion gravity.** Ship Template Builder + dummy data so “customizable database” buyers land in a _production_ template, not an empty base.

3. **Do not under-invest in AI packaging.** Market leaders meter agents. Our Business_model already wants usage pricing—implement credits/meters early; offer BYO keys for air-gap and cost control.

4. **Seat compression is a buyer wish; almost nobody grants it fully.** Unlimited users is a sharp wedge—pair it with visible usage dashboards so finance teams aren’t scared.

5. **M&E tracker AI is weak.** Footage Charts + generative scenarios on inventory/staffing is differentiated vs Flow’s Generative Scheduling and vs ftrack’s manual Gantt.

6. **On-prem is not dead** (NIM, ftrack Enterprise, Retool air-gap, Baserow self-host). Keep one codebase for cloud and local.

7. **Valuation resets ≠ demand destruction.** Healthy ARR businesses sold at low multiples. Build a real business; don’t wait for “SaaS winter” narratives.

8. **Refresh cadence:** Re-check Autodesk M&E growth, Flow list price, Airtable post-acquisition product direction (Bending Spoons historically cuts cost hard), and Notion/monday AI credit politics every 6 months.

---

## Source index (non-exhaustive)

- Autodesk Q3 FY26 results (M&E $86M, +4% YoY) — investors.autodesk.com, 25 Nov 2025
- Autodesk Flow product/AI claims — autodesk.com/products/flow-production-tracking
- Flow / ftrack / Kitsu price comparisons — oio.app guides (Nov 2026); ftrack.com/pricing; cg-wire.com
- NIM pricing — nim-labs.com/pricing
- Frame.io / SyncSketch pricing — vendor pages; 2026 comparison roundups
- Airtable ARR/valuation/AI — Sacra; TechCrunch (Superagent, Jan 2026); Benzinga/Forge on Bending Spoons deal (Aug 2026 reporting)
- Notion ARR/AI pricing — Sacra; pricinginnovation.substack.com; notion.com/pricing
- monday.com FY2025 — ir.monday.com (9 Feb 2026)
- Smartsheet packaging — Futurum ENGAGE analysis (2026)
- SaaS AI pricing trends — Growth Unhinged 2025 pricing index; BCG agentic pricing (2026); Subscription Playbook AI COGS notes
- Baserow 2.0 / Kuma — baserow.io (Nov 2025)
- NocoDB / Retool pricing — vendor pricing pages
- ShotGrid community support friction — community.shotgridsoftware.com threads (2026)

---

## Open questions to research next

- [ ] Exact Flow attach rate vs Maya/M&E Collection (how often is Flow “free enough” inside bundles?)
- [ ] Bending Spoons’ post-close plan for Airtable pricing and AI spend
- [ ] Studio survey: % of mid shops running Airtable _and_ Flow in parallel
- [ ] True TCO of Kitsu self-host (people cost) vs our hosted free tier
- [ ] Whether any M&E vendor experiments with unlimited-viewer seats in 2027
