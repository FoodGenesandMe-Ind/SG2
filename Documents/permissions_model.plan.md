---
name: Permissions model design (done)
status: done
overview: "Position 7 permissions: Company owns every table, field, and record. A person holds one Company role and one project role per project. A project record uses that project's role, including on a Company page. A record with no project uses the Company role. Schema and field configuration are Company permissions. Projects configure display and CRUD on their records. Creating a project lists who will have access, including automatic read-only grants."
todos:
  - id: role-editor-prototype
    content: "Prototype the role editor as a Proposed story: a role as readable lines (Read only or Edit, table or field, which records with tokens) plus its plain-language summary, so Nephi can react to it"
    status: completed
  - id: role-schema
    content: "Replace the five-boolean PermissionSet with a scoped role (company or project) made of lines: Read only or Edit (stored as see/create/edit/delete), table or field, which-records filter with tokens; plus actions and the permission to configure. Drop the OR combiner and the readOnly flag."
    status: completed
  - id: membership-roles
    content: "Person gets one companyRoleId; memberships of {personId, projectId, roleId} replace Project.memberIds and show as Projects on the user and Members on the project; permissionsFor(personId, projectId?) returns the one role in force; buildNavTree hides projects where the viewer has no role"
    status: completed
  - id: configure-permission
    content: "Gate the Configure modal and saving over a page on the permission to configure; everyone keeps sort, group, search, filter, and saving a copy into My Pages or the project's Shared pages"
    status: completed
  - id: project-creation-people
    content: "People and roles step in project creation: copy roles (and optionally people) from the template or a previous project, show everyone who will have access, edit before continuing"
    status: completed
  - id: roles-admin-ui
    content: "Company > Permissions and Project > Roles and members screens; company admin can give themselves a project role from the Projects table"
    status: completed
  - id: shared-pages
    content: "Share a page with individuals (My Pages > Shared with Me, removable by the recipient) or save it into Project > Shared pages (owner and roles with Manage shared pages can edit or delete); rename the Personal folder to My Pages"
    status: completed
  - id: link-sharing
    content: "View-only links, by permission: Data only as of a date (snapshot) or Dynamic page (live); list and revoke links"
    status: completed
isProject: false
---

# Permissions: understandable first

**Status: done (January 2, 2027).** P0, P1, and P2 are built in the prototype and can be tried in Storybook. The prototype has no server, so nothing here is enforced outside the browser yet; the server has to apply the same rules.

**Left out on purpose:**

- **Approve** and **Wiki pages** are greyed out in the grid, with the reason. There is no approve action yet, and wiki pages can only be read.
- **View-only links** show what a visitor would see, but the address opens nothing until there is a server. A link shows the page's rows and columns as a plain table, without pictures.
- **Sharing** starts from the Page menu, so it covers table pages. Dashboards and wiki pages have no Page menu yet.
- **P3, later**, stays later: status transition limits, API-key permissions, and OpenFGA.
- **Editing project permissions in Admin > People** waits for a decision on how memberships are stored. Until then they are edited in People and permissions on the project, or in Admin > Permissions.

## Decided since this plan was written (January 1, 2027)

Where the plan below says something else, these win. Rules in force are in [architecture.md](architecture.md) section 9 and [rules_and_conventions.md](rules_and_conventions.md).

- **The project link decides.** A record with a project link follows that project's permission, wherever it is opened. Every other record follows the Company permission. This holds for Company admins too.
- **Access is set per field in a grid:** Hidden, Read, Create, Edit, Delete, each with an optional condition. This replaces the "Read only / Edit" lines under "How a role is written".
- **They are called permissions in the app,** not roles: project permissions and Company permissions.
- **A hidden field reads "restricted".** Where it is hidden on every record of a page, it is left out.
- **A field a permission does not list is hidden.** A custom field's permissions are part of its configuration, in the third pane of Configure > Database.
- **Creating and deleting follow permissions.** Locking and unlocking is a switch of its own on the project permission.
- **Whoever can configure shared pages may also ask for an index.**
- **Conditions test a field by its API name** (January 2), never its label, so renaming a field changes nothing. If the field is deleted, the condition is never met and access stays closed.
- **Company permissions have switches of their own** (January 2): Configure Company pages, Manage shared pages, Manage permissions, Manage fields and settings, Lock and unlock records, and Share by link. "Manage fields" is not a project switch, because fields belong to the company.
- **Somebody can always manage permissions** (January 2). A change that would leave nobody able to is refused.
- **Shared pages have no folder of their own** (January 2). A page saved into a project goes in any of its folders. Anyone on the project can save one; its owner, or someone with Manage shared pages, can move or delete it.
- **A link from a Company page follows each project** (January 2). It leaves out records from projects where its creator may not share by link.

## The whole model

1. Every person has **one Company role**. It covers schema, field configuration, and records with no project.
2. Every person has **at most one role per project**. That role governs records whose `project` is this project, whether the person opens them in the project or on a Company page.
3. **No role on a project means no access to that project's records.** A Company role does not replace the project role on a project record. A Company Admin who needs to open a project gives themselves a project role.
4. **Project roles in the prototype are the studio starter set.** Copying roles per project is still open. Creating a project lists who will have access.
5. **A permission is one grid and a few switches**, with conditions written with tokens such as `current_person`.
6. **Permission to configure** is one yes-or-no switch on a role.
7. **Sharing a page inside the app never changes what data someone can see.** A view-only link is the one deliberate way to show data to people without access.

Lesson from peers: Flow puts one role on a person site-wide and hides its conditional rules behind Support; Salesforce and the ERPs stack profiles, permission sets and sharing rules until nobody can say why someone sees a record. We keep one role per place and say plainly what each role does.

## How a permission is written

A permission is one record (`RoleDraft` in [packages/ui/src/pitch/roles.ts](../packages/ui/src/pitch/roles.ts)) with a scope, company or project, a grid, and switches. For every field of every table the grid says Hidden, Read, Create, Edit, or Delete, each with an optional condition.

A condition is a filter on one field of the record, by API name: the field is this person (`current_person`), or a checkbox is on or off.

Examples:

- Artist: Read on every table. Edit on Status of Tasks, where `assigned_to` is `current_person`.
- Guest: Read only, Shots, where `guest` is `current_person`.
- Studio executive: Read only, Shots, where `hide_from_execs` is false.
- Subcontractor: Read only, Jobs, where `subcontractor` is `current_person` and `awarded` is true.

A role also carries:

- **Switches:** configure pages, manage shared pages, manage permissions and members, manage status fields, lock and unlock records, share by link. Company permissions have their own set.

Because conditions use tokens rather than named people or projects, a role copied into a new project works unchanged.

## Company roles and project roles

**Company roles** (Company > Permissions) cover schema and field configuration, tables with no `project` field, records whose `project` is empty, modules such as Finance, and actions such as creating projects. A Company permission may grant read-only access to all new projects.

**Project roles** (Project > Roles) cover CRUD on that project's records, including conditions such as `current_person`, and display: pages and views. Field configuration stays a Company permission.

**Membership** is one record: person, project, role. It shows on the user as a Projects field (each project with the user's role) and on the project as Members.

## Project creation: people and roles

Creation gets a **People and roles** step.

- From a template or from scratch: the creator is listed with the Admin role.
- From a previous project: "Keep the same people" copies every person and their role from that project.
- People whose Company permission grants read-only access to new projects are listed with the Read only project permission, unless they are already on the list.
- The list shows **everyone who will have access** and their role. The creator can change a role, remove a person, or add one before continuing.
- If the creator has no role in the list, the step warns: "You have no role on this project. After you create it, you will not be able to open it."

## Company admins

- A Company admin can create projects and sees the Projects table when their Company permission allows it.
- Without a project role, the project's folder is hidden from their left navigation and they cannot see or edit that project's records.
- The one thing they can do is **give themselves a role** on a project, from the Projects table. This is written to Events and shows in the project's member list like any other member.

A Company page follows the record: each project record uses the viewer's role on that record's project. Records the viewer cannot see are omitted, and the page says how many restricted records it excluded.

## Permission to configure

- **With it:** open the Configure modal, make changes and save them to the page.
- **Without it:** still sort, group, search and filter. The page shows that the view has unsaved changes, but saving over it is unavailable. The person can save their altered copy into **My Pages** or into the project's **Shared pages**.
- The disabled Configure button explains itself: "You don't have permission to configure this page. You can still sort, group and filter, and save your own copy."

This replaces `createsSharedPages` in the mock and extends the existing gating in [packages/ui/src/pitch/PageMenu.tsx](../packages/ui/src/pitch/PageMenu.tsx) and [packages/ui/src/pitch/Specimen.tsx](../packages/ui/src/pitch/Specimen.tsx). Managing fields stays a separate action.

## Sharing pages

Inside the app, no special permission is needed, and sharing never widens access:

- **My Pages:** a person's own pages. The navigation folder is called Personal today; rename it to match.
- **Project > Shared pages:** anyone on the project can save a page here. Its owner can update or delete it; others save their own copy.
- **Managing Shared pages:** roles with the "Manage shared pages" action (Admin by default) can edit or delete any page in the project's Shared pages. This covers people who have left and pages that are redundant or misleading.
- **Share with individuals:** the page appears in each recipient's **My Pages > Shared with Me**. A recipient can remove it from their own list at any time; this does not delete the page or affect other recipients.
- Viewers see only the data their own role allows. If a recipient has no role on the project, the sharer is told: "Maya has no role on this project and will not see its records."

Outside the app, **share by link** needs the "Share by link" action (Admin roles by default). It is view-only for anyone with the link, with no sign-in. Two kinds:

- **Data only, as of [date]:** a snapshot taken when the link is created. It never updates, and the page shows its date.
- **Dynamic page:** live data.

A link shows exactly what the page shows, as its creator sees it. It does not open detail pages or linked records. Creating one shows a warning that anyone with the link can view the page. Each project (and the company level) lists its active links, who created them, and a Revoke action. Creating and revoking links is written to Events.

## How access is decided

```mermaid
flowchart TD
  request[Request] --> record{Record has a project}
  record -->|no| companyRole[Company role]
  record -->|yes| hasRole{Has a role on that project}
  hasRole -->|no| deny[No access]
  hasRole -->|yes| projectRole[Project role]
  companyRole --> lines[Role lines: Hidden, Read, Create, Edit, Delete, which records]
  projectRole --> lines
  lines --> platformRules[Platform rules]
  platformRules --> result[Access]
```

Platform rules cannot be switched off: no self-approval, system locks, human-only actions for AI. The same path serves the UI, API, export, Events and AI. Every greyed control names the role or line that blocks it.

## Where it is built

- Permissions, their starters, and conditions: `packages/ui/src/pitch/roles.ts`. Who holds them: `roleStore.ts`. Who may do what: `editRules.ts`.
- People on a project, sharing with people, and view-only links: `sharing.tsx`. Links: `linkStore.ts`. Who a page is shared with: `navStore.ts`.
- Changes to who holds a permission, and links created and revoked, are written to Events: `eventStore.ts`.
- The old flags on the Permission table (can approve, sees financials, manages schema, creates shared pages, read only) are gone. The grid and switches replaced them.

## Phased delivery

- **P0 (done), something to react to:** role editor prototype (Proposed story) with the Artist, Guest, Studio executive and Subcontractor examples; scoped role schema; membership carries the role; navigation hides projects without a role; permission to configure.
- **P1 (done), transparency:** People and roles step in project creation; Project > Roles and members; Company > Permissions; company admin gives themselves a role; Shared pages and sharing with individuals; field see / edit in Manage fields (replacing Coming soon).
- **P2 (done), publishing:** share by link (snapshot and dynamic), link list and Revoke.
- **P3, later:** status transition limits, API-key roles; OpenFGA only if rules outgrow the in-app engine ([architecture.md](architecture.md) section 9).

## Removed from earlier drafts

- All-projects access on company roles, and any other crossover between company and project roles.
- Company pages as a role-based data grant, and the Confidential project switch (every project is now closed to people without a role on it).
- Live inheritance of roles from the template.
- Row rules as a separate advanced feature: "which records" is now part of every role line.
- Combining roles, deny rules, and Support-only hidden rules.
