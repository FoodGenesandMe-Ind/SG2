---
name: Companion mobile plan
overview: "Companion phone app for Notes and replies, portable media viewing with markups, and Timecards; designed for eventual near-parity with the web app. Expo is the primary recommendation and Flutter the secondary, both pending a spike. On-prem is nice to have and must not weaken the cloud experience."
todos:
  - id: fixture-spike
    content: Run Expo vs Flutter fixture spike (local clip + sample markup; frame-accurate playback and overlay alignment)
    status: pending
  - id: note-media-markup
    content: Spec device-neutral Note-to-media markup format with web Phase 3 review player
    status: pending
  - id: timecard-line
    content: Spike Timecard and TimecardLine system tables (singular codes) and server-computed day/week totals
    status: pending
  - id: before-mobile-checklist
    content: Clear the before-any-mobile-app checklist (API, Notes, Timecard/TimecardLine, markup format, spike result, outbox, Finance firewall, push actions, mobile-web fallback)
    status: pending
isProject: false
---

# Companion mobile plan

Living document under Documents. Companions: [Expectations_Fundamentals.md](Expectations_Fundamentals.md) (Notes / Inbox / Timecards / media playback), [architecture.md](architecture.md) (clients + one API, web review player), [api_plan.md](api_plan.md), [all_app_actions.md](all_app_actions.md), [product_master_plan.md](product_master_plan.md), [Product_roadmap.md](../Product_roadmap.md), [design/registry.md](../design/registry.md).

Working product name: **SGPipeline**.

**Thesis.** The phone is a companion for work away from a desk: see Notes and reply, watch media with markups, and complete Timecards. It uses the same public API and permissions as every other client. Stable system tables (`Note`, `Task`, `Timecard`, `TimecardLine`) may get tailored screens. Everything else is schema-driven. The media player is not owned by one table; markups it creates are Notes and Replies. The long-term ceiling is near-parity with the web app, reached by growing those shared screens, not by rewriting the app.

The product so far is Storybook. The stack in [architecture.md](architecture.md), including the React web app, is still subject to change. This plan records recommendations. It does not lock a toolkit.

---

## 1. Companion jobs

**Companion first.** Phone-first jobs artists actually do away from a desk: see Notes and reply, watch media with markups, complete Timecards—plus auth, push notifications, and a Home-shaped shell that matches the web Home tabs where it makes sense.

**Portable viewing / markup device.** A notification that new feedback arrived opens the note. From that note the phone shows stills with the markups already drawn, and it plays the media with those markup notes turned on or off while the picture runs. The player does not belong to one table. The media may live on a Version, a Shot, a MarketingSpot, or any other record that stores media. Markups and notes made in the player are Notes and Replies, so the player is tied to Notes even though the picture can come from anywhere. Markup geometry, frame numbers, and media are the same records the web review player uses (one markup format). The full desktop review suite (version compare, playlists, RV / high-end playback) stays on web and desktop.

**Strategic ceiling.** Same public API and permissions as the web app ([architecture.md](architecture.md) “One API for everyone”; [api_plan.md](api_plan.md)). Mobile is another client, not a private API.

**Not day-one.** Dense Configure / Studio admin and the DCC bridge stay web- and desktop-led. Mobile gains those only when the mobile UX for that job is designed. Approving timecards or versions stays on the web in the first release.

---

## 2. System tables vs schema-driven screens

**System tables may be tailored. Everything else is schema-driven.** The first mobile builds aim at four system tables, named by their singular table names like every other table: `Note`, `Task`, `Timecard`, and `TimecardLine` (shown in the UI as Notes, Tasks, Timecards, and Timecard lines). `TimecardLine` is presumed (the line rows a timecard needs) and has not been spiked yet; this plan names it without designing it. Those system tables and their system fields can be treated as stable, so their phone screens may be special-cased. A Notes thread, a Task list, and a Timecard with its lines can be crafted for those known shapes.

Tables and fields a studio creates, and any feature that is not one of those system tables, stay schema-driven: shared list, conversation, form, and record screens that read tables, fields, status names, colors, and permissions from the API. The media player is one of those shared pieces. It is not a Shot screen or a Version screen.

**Timecards: the phone captures hours, the server does the math.** Union rules and special calculations do not change the basics: hours worked on a task, which is what the phone captures. What rules change is when overtime starts, what counts as 2× overtime, and how and how much paid time off accrues. The phone does not implement any of that. Calculations run on the server and come back to the mobile UI, for example total regular hours, total OT hours, and total PTO hours for the day and for the week. `Timecard` and `TimecardLine` are system tables with system fields, built (with their API) before any mobile app.

---

## 3. Primary jobs

- Notes list, thread, and reply.
- From a note: annotated stills and playback (media on a Version, Shot, MarketingSpot, or other record) with markup notes toggled on or off, plus adding a markup that becomes a Note or Reply.
- Tasks on the system `Task` table.
- Timecards and Timecard lines (view / edit / submit), with server-computed day and week totals.
- Push for addressed notes, feedback that includes media, and timecard reminders.

These are the first uses of the tailored system screens and the shared player, not separate apps.

---

## 4. Growth map

| Stage | What lands on the phone |
| --- | --- |
| Home | Notes, Tasks, Timecards, Activity (aligned with web Home tabs where it makes sense) |
| Next | Browse records and pages; people and projects |
| Later | Lighter admin surfaces when a mobile UX exists |

**Web-only for now:** Configure, Studio admin, DCC bridge, version compare, playlists, RV / high-end playback, timecard and version approvals.

---

## 5. Platform choice (pending a spike)

| Approach | Pros | Cons |
| --- | --- | --- |
| **Expo / React Native (primary recommendation)** | Same language as the current web work; prototypes can be reviewed in a browser, which matches the code-first design workflow; one frontend hiring profile; strong push and media tooling | UI is not the DOM Storybook; video plus a markup drawing layer has to prove itself in a spike |
| **Flutter (secondary recommendation)** | Strong iOS/Android polish; one UI toolkit; strong custom drawing, which suits markup over video | A Dart app beside the TypeScript web work; a second language for agents and hires; a separate design-library tool |
| **PWA / Capacitor on the SPA** | Fastest something-on-a-phone | Weak fit for a premium notes, playback, and timecard app |
| **Native Swift + Kotlin** | Best platform APIs | Two apps; too costly while the company is small |

**Primary: Expo (React Native) + TypeScript.** Web screens will not drop onto a phone, so neither toolkit gives a shared UI with the React Storybook. A client generated from the OpenAPI spec works in any language, so sharing the TypeScript client is a small point. The real reasons to lean Expo are the code-first design workflow (an Expo app can also render in a browser for Nephi's review) and the team's and agents' fluency in TypeScript.

**Secondary: Flutter.** Use it if the spike shows Expo cannot deliver the portable viewer (a still with markup strokes, media playback, markup notes toggled during playback), or if the people building the phone app are stronger in Dart than in TypeScript. Flutter's likely edge is custom drawing and overlays on video, which is the risky slice.

**Spike.** The real risks are frame-accurate playback, adaptive streaming on cellular, and drawing aligned to video. None of those need the real API, so the spike can run early against a local clip and sample markup data (fixtures) in both toolkits, rather than waiting for sign-in and Notes. The web plan's WebCodecs and frame-indexed proxies do not run in React Native or Flutter, so the phone player is its own work. The result is written down like other architecture notes, and either recommendation can lose.

This plan does **not** record Expo or Flutter as an architecture decision. [architecture.md](architecture.md) points here until the spike is logged.

---

## 6. Architecture fit

- Mobile is a first-class client of the Core API (OIDC auth, generated client, realtime / push). There are no private endpoints for the phone.
- On-prem (custom studio address, that install's login and storage, push optional) is a later nice-to-have and must not shape the cloud UX. See §9.
- Timecard totals (regular, OT, PTO by day and week) are computed server-side for every client, including mobile. See [api_plan.md](api_plan.md).

---

## 7. Design

Propose mobile patterns in Storybook / [design/registry.md](../design/registry.md) with status **Proposed** before building. Share design tokens where possible. Nephi approves; agents never mark anything Approved.

Reuse Card view settings (`cardSettings` title and expanded fields) as the phone list layout instead of inventing new metadata (see §10).

---

## 8. Phased delivery

1. **Prerequisites.** The public API is built first. `Timecard` and `TimecardLine` (system tables, system fields) are built before any mobile app. Clear the checklist in §11.
2. **Notes MVP.** Companion Notes including annotated stills.
3. **Playback with markup.** When review proxies and markup data exist (roadmap Phase 3): required on mobile; player is table-agnostic; markup writes are Notes / Replies.
4. **Tasks.** System `Task` table on the phone.
5. **Timecards.** Timecards and Timecard lines with server-computed totals (with roadmap Phase 6).
6. **Schema-driven screens.** Non-system tables on the shared list / conversation / form / record screens.
7. **Phase-two security.** Options that pass the experience test (§9).
8. **Near-parity and distribution.** Expand toward web feature set; store listing / enterprise MDM later.

Approvals are web-only in the first release.

---

## 9. Security and privacy

**Trusted users first.** The baseline assumes mobile users are trusted. The priority is the user experience and an indie-first product. Big studios that want more security get it to a degree, but never at the expense of the experience.

Security features are a **phase-two** item and arrive only if they are reasonable and do not take away from the experience. Candidates, each considered one at a time and kept out if it makes the app worse to use:

- Stream-only playback by default
- Studio-controlled watermarking and download rules
- Biometric lock
- Short-lived sessions
- Remote sign-out
- Push messages that carry no note text or thumbnails (fetch after unlock)

**On-prem is nice to have.** People on a local install usually work at a desktop in the building. When they leave, they typically have no access, or they connect by VPN from another workstation. The premium phone experience (notification, note, stills, playback, reply, timecards) is for cloud studios. Document how a later build could point at a studio's own address, their login, and their storage, and how push may be unavailable there. Do not let that path add steps, worse video, or a clunkier sign-in for cloud users. If an on-prem requirement would cheapen the cloud app, skip it.

Finance-only fields (pay rates and similar) are never sent to or cached on the phone. The first release is Production only.

---

## 10. Placeholders (built when the time is right)

Each is named here and not designed now.

### Custom fields on system tables

Studios add fields to system tables (for example Stage on Tasks). Tailored screens use a fixed layout for the system fields and still render added fields from the schema.

### Note-to-media markup format

Today `Note` links only to `Version` and has a `frame` number. A device-neutral format is needed: normalized coordinates, a frame or time range, the media field and its revision, and the owning Note or Reply. It is designed with the web review player so mobile is not boxed out.

### Early spike with fixtures

The Expo-versus-Flutter test runs on a local clip and sample markup data, ahead of the API.

### Phone layout hints

Reuse the Card view settings (`cardSettings` title and expanded fields) as the phone list layout instead of inventing new metadata.

---

## 11. Before any mobile app is built (checklist)

These items are resolved first:

- [ ] The public API exists, with sign-in and Notes.
- [ ] `Timecard` and `TimecardLine` exist with their API, and the server computes daily and weekly totals for regular, OT, and PTO hours.
- [ ] The Note-to-media markup format is settled with web Phase 3.
- [ ] The Expo-versus-Flutter spike has run and its result is logged.
- [ ] The Expo argument is stated correctly (workflow and fluency, not a shared client).
- [ ] Offline replies and timecards use an outbox, with a rule for conflicts against approval locks.
- [ ] Finance-only fields (pay rates) are never sent to or cached on the phone, and the first release is Production only.
- [ ] Push actions (register device, notification preferences) are added to [all_app_actions.md](all_app_actions.md), as [AGENTS.md](../AGENTS.md) requires for new actions.
- [ ] Naming follows the conventions (decided by Nephi): table names stay singular (`Note`, `Task`, `Timecard`, `TimecardLine`), and the plural appears only as the UI label.
- [ ] A mobile-web review page is decided as the fallback for people who open a share link, and as the on-prem path over VPN.

---

## 12. Open

- Spike result (Expo or Flutter).
- Shape of `TimecardLine` (presumed, not yet spiked).
- Push provider.
- Offline depth.
- Tablet layouts.
- On-prem mobile is explicitly deferred behind the cloud experience.
