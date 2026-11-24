# Telesphoros in Metis's design

What the production web app would look like if it took its design from [Metis](https://github.com/honoratkablansi/metis), the local-first task manager built in Rust and GPUI, instead of from Token Terminal ([PREPROD_WEB_APP_DESIGN.md](../PREPROD_WEB_APP_DESIGN.md#the-design-system)). It started as a design study; it was then built on the `metis-design` branch (milestone "Metis design", #63–#70). [What was built](#what-was-built) says how the result differs from the study.

**What the page does stays the same,** as in the current redesign: building, proving and paying, the vaults, role access, HRDF's service. Only the look and the layout change. **All data stays synthetic.**

## Table of contents

- [Short answer](#short-answer)
- [The mockups](#the-mockups)
- [What Metis looks like](#what-metis-looks-like)
- [How it compares with the current design](#how-it-compares-with-the-current-design)
- [The shell](#the-shell)
- [The core pattern: a list, then a detail panel](#the-core-pattern-a-list-then-a-detail-panel)
- [The design system](#the-design-system)
- [Page by page](#page-by-page)
- [On a phone](#on-a-phone)
- [What doesn't carry over](#what-doesnt-carry-over)
- [What must stay](#what-must-stay)
- [The components](#the-components)
- [Steps](#steps)
- [Recommendation](#recommendation)
- [What was built](#what-was-built)

## Short answer

Telesphoros would stop looking like a **dashboard** and start looking like a **calm desktop app**: a sidebar of the role's views with counts, a centred list of visits, requests or answers, a panel that slides in from the right with one item's details, and a thin status bar at the bottom with the network, the wallet and the vault.

The current design is built around **one action at a time** (compose on the left, what happened on the right). Metis is built around **many items over time** (a list, and the details of the one you pick). That suits the administrator, the clinic and the researcher, who pile up records. It suits the patient less, who mostly does one thing at a time on a phone.

![The clinic's visits in Metis's design: sidebar, list, detail panel and status bar](../images/metis-design/clinic-visits.png)

## The mockups

The pictures on this page are static mockups, not the app: plain HTML with synthetic data, in Metis's own palettes, IBM Plex Sans and Mono, and Metis's isometric icons. The source is [`doc/mockups/metis/mockups.html`](../mockups/metis/mockups.html); `node doc/mockups/metis/render.mjs` (inside `nix-shell`, from the repository's root) renders them to `doc/images/metis-design/`.

| Picture | Role | Set | Shows |
| --- | --- | --- | --- |
| [Anatomy](#anatomy-of-a-screen) | Clinic | Mono, light | Every part of the shell, numbered |
| [Visits](#the-core-pattern-a-list-then-a-detail-panel) | Clinic | Mono, light | The list with each state, one visit open |
| [New visit](#clinic-writing-a-visit) | Clinic | Mono, light | The sectioned form and the live review |
| [Answers](#researcher-reading-answers) | Researcher | Mono, night | Answers by study, a request's code |
| [Register](#administrator-an-action-running) | Administrator | Electric, night, on Preprod | A clinic being registered, the proof running |
| [Connect](#the-connect-screen) | None | Mono, light | Choosing a role and unlocking its vault |
| [Consents, Answering](#on-a-phone) | Patient | Mono, light, on a phone | The consent grid, the bottom bar, the proving sheet |

### Anatomy of a screen

![The clinic's visits with numbered callouts](../images/metis-design/clinic-anatomy.png)

| # | Part | What it does | Today's equivalent |
| --- | --- | --- | --- |
| 1 | **Title bar** | The mark, then **Telesphoros / role · site / view**: where you are and as whom | The logo and subtitle in the header |
| 2 | **Quick Find** (`Ctrl K`) | Search the vault's own entries: visits, studies, codes | None |
| 3 | **Filter cards** | The role's views, each with its isometric icon and a count; the selected one is outlined | None: one page per role |
| 4 | **In This Browser** | The studies, each with a count, like Metis's projects. Says plainly where the data lives | None |
| 5 | **A row** | State ring, the item, then grey chips: time, study. The selected row is tinted | A row of "Recent activity" |
| 6 | **On the ledger** | The only chip in the accent colour: it marks what is public, like Metis's Notarized chip | The green "on the ledger" pill |
| 7 | **States by shape** | ✕ ring for failed (with Retry), a spinning ring with the elapsed time for proving, an empty ring for waiting | Red, blue and grey pills |
| 8 | **Detail panel: properties** | Tiles: Status, Study, Proved by, Paid by, with how long each took | The stepper's captions |
| 9 | **Timeline** | Each stage with who did it, how long, and the clock time | The horizontal stepper |
| 10 | **What went public / What stayed here** | The values on the ledger, with copy; the private ones marked "never sent" | The inspector's Public and Private tabs |
| 11 | **Status bar** | Network, wallet, vault (Lock, Back up), failures; on the right the synthetic-data notice, language, theme | The header's pills, the vault banner and the footer |

### Before and after

The researcher's page today, and in Metis's design (night):

| Today | In Metis's design |
| --- | --- |
| ![The researcher's page today](../screenshots/17-researcher-answers.png) | ![The researcher's answers in Metis's design](../images/metis-design/researcher-answers.png) |

Today everything is on one long page: standing, the new-request form, the proof-file drop zone, both steppers, the inspector, the answers and the history. In Metis's design each of those is a view in the sidebar or a section of the detail panel, and the page fits one screen.

## What Metis looks like

From its screenshots (`metis/docs/screenshots/`) and its theme (`metis/src/theme.rs`):

| Part | In Metis |
| --- | --- |
| Title bar | The mark, **Metis / the current view** as a breadcrumb, Quick Find (`Ctrl+K`) on the right |
| Sidebar | The views as **filter cards** in a two-column grid (Inbox, Today, Scheduled, Labels, Habits), each with an isometric icon and a count in its corner. Below, a list headed **On This Computer**: the projects, each with a dot and a count. It can hide (`panel-left` button) |
| Main pane | A centred column, about 770 px wide: the view's icon and title, a one-line description, then rows grouped in collapsible sections with their counts. Each row: a round checkbox, the title, then small grey chips (date, labels, subtasks, "Max · In progress") |
| Detail panel | Slides in from the right over the list (about 360 px). The title in a field, then **Properties** as a grid of tiles (icon, label, value: Status, Section, Date, Priority, …), then Description, Sub-tasks, and for team projects a **thread** with a comment box |
| Activity | A feed: an icon per kind of event, "Who did what on “which task”", a quoted line, and a grey "Team · date" line. Filter pills on top (All teams, one per team) |
| Habits | A week as a grid: one row per habit, a filled black circle per ticked day, then "2/3" and a flame with the streak. A **Sealed · 21 Nov 2026 14:09** chip above it |
| Status bar | 22 px, small grey text and icons: "5 today · 1 overdue" on the left, "0/5 done · Local · metis.db · System · F1" on the right |
| Floating button | One round black **+** at the bottom right (Midnight blue in the Electric set) |
| Dialogs | Centred cards with rounded corners, a back arrow and a close cross, grouped rows with radios and switches (Preferences → Appearance) |

Its tone: **greyscale, quiet, generous white space**, light by default. Colour is so rare that the one thing with its own colour, the violet **Notarized** chip, stands out at once.

## How it compares with the current design

| | Current (Token Terminal) | In Metis's design |
| --- | --- | --- |
| Feel | A data product: dense, night by default, figures in monospace | A desktop tool: airy, light by default, sans-serif throughout |
| Layout | Two columns, compose 1.6 : result 1 | Sidebar · list · detail panel |
| Navigation | One page per role, no menu | A sidebar of the role's own views |
| Status of the network, wallet, vault | Pills in the header, a banner under it | The status bar |
| An action's stages | A horizontal stepper, always in view | A timeline in the detail panel, like Metis's team thread |
| Public / private | Inspector tabs | Two sections of the detail panel |
| History | "Recent activity" under the result | The list itself, plus an Activity view |
| Primary action | One black button per form, `Ctrl↵` | The floating **+**, then the form's own button, `Ctrl↵` kept |
| Status colours | Green, red, blue | Shape first (empty, spinning, ticked, crossed rings), in greys; one accent for "on the ledger" |
| Type | Geist Sans and Geist Mono | IBM Plex Sans, plus IBM Plex Mono for data |
| Corners | 4 / 6 / 8 / 12 px | 6 px for controls, about 10 px for tiles and cards, 8 px for chips |

## The shell

Numbered in the [anatomy picture](#anatomy-of-a-screen).

- **Title bar:** the mark, **Telesphoros / the role / the view** ("Telesphoros / Clinic · Satellite clinic 2 / Visits"), and Quick Find. No pills.
- **Sidebar:** only the connected role's views ([Role access](../PREPROD_WEB_APP_DESIGN.md#role-access) already allows nothing else). The filter cards hold the views that change often; the list under them holds the studies, each with its count, like Metis's projects. Its header reads **In This Browser**, which says plainly where the data is.
- **Status bar** replaces the header's pills and the vault banner: the network with its "synthetic data only" tooltip, the wallet's short address, the vault ("Clinic vault unlocked · Lock · Back up"), the count of failed actions, the synthetic-data notice, FR/EN and the theme. Clicking an item opens what it names.
- **The connect screen** stays a page of its own: no sidebar until a role is connected. It looks like Metis's Preferences dialog: a centred card, one row per role with its icon, "Connect as …", and the passphrase in the same card.

## The core pattern: a list, then a detail panel

**The list** shows the role's items, grouped by day or by study. Each row's ring says its state without colour:

| Ring | Means |
| --- | --- |
| ○ empty | Waiting: not sent, or a proof file waiting for the researcher |
| ◌ spinning | Building, proving or paying, with the elapsed time in a chip |
| ◉ filled, with a tick | On the ledger |
| ⊗ crossed | Refused or failed, with **Retry** in the row's menu |

The chips after the title carry the data, in monospace where they are data: the study, the time, the duration, the transaction's first bytes. The one coloured chip is **On the ledger**, in the accent, like Metis's **Notarized**: it marks what is public.

**The detail panel** opens when a row is picked, and holds what the current right column holds:

1. **The title,** such as "Visit AQ-0412" or "Request · Diabetes 2026".
2. **Properties as tiles:** Status, Study, Proved by ("this device · 146 s"), Paid by ("HRDF · 23 s"), Block, Size. Each tile is an icon, a label and a value, like Metis's Status / Section / Date tiles.
3. **Timeline:** the stages as entries, like the team thread: "Built · in this page · 0.9 s", "Proved · on this device · 146 s", "Paid · HRDF · 23 s", "On the ledger · block 20298". A running step spins and counts; a failed step says why in plain words, with **Retry**.
4. **What went public:** the values this action put on the ledger, each with a copy button.
5. **What stayed here:** the record, the salt, the secret, marked "never sent".
6. **Transaction:** its ID and a copy of the raw bytes, folded by default.

### Clinic: writing a visit

![The clinic's new-visit form with the review in the detail panel](../images/metis-design/clinic-new-visit.png)

The form takes the main pane; its sections fold, and each says "Done · 7 values" or "1 to check". The detail panel is the review, updated as the nurse types: what will become public, what will stay, who proves. The button stays greyed, with the reason under it, until the glucose value is fixed.

**A new action** starts from the floating **+** or the "New …" card. Its form opens in the main pane, where the list was; the detail panel shows the review and then the timeline as the action runs. The form keeps one button and `Ctrl↵`.

## The design system

In a stylesheet of its own, replacing `ui/src/prod/theme.css`, so the demo is still untouched.

**Two sets,** after Metis's Midnight sets (its colours come from the [Midnight brand](https://midnight.network/brand-hub): Black `#0A0A0A`, White `#FFFFFF`, Blue `#0000FE`):

| Token | Mono, light (default) | Mono, night | Electric, night |
| --- | --- | --- | --- |
| Background | `#ffffff` | `#0a0a0a` | `#0a0a0a` |
| Panel (sidebar, status bar) | `#f4f4f4` | `#111111` | `#111111` |
| Raised (tiles, cards, dialogs) | `#ffffff` | `#1c1c1c` | `#1c1c1c` |
| Border | `#dcdcdc` | `#2e2e2e` | `#2e2e2e` |
| Text, muted, placeholder | `#0a0a0a`, `#5e5e5e`, `#9e9e9e` | `#f2f2f2`, `#a3a3a3`, `#636363` | the same |
| Accent (+, selected, On the ledger) | `#0a0a0a` | `#f2f2f2` | `#5252ff` (Midnight blue lifted for contrast on black) |
| Failure | the strongest grey on a tinted background | the same | `#ff6b6b` |

The values are Metis's own `MONO_LIGHT`, `MONO_DARK` and `ELECTRIC_DARK` palettes. Metis's Classic set (Zed palettes, accent picker) and its Dusk set aren't needed.

- **Type:** IBM Plex Sans, as Metis bundles it (OFL), at 14 px; **IBM Plex Mono** for IDs, codes, times and values, so "data looks like data" holds. Both bundled in `ui/src/prod/fonts`, never loaded from another site. Figures in equal widths (`tnum`).
- **Icons:** isometric icons in the style of the Metis mark, solid in Mono and line in Electric, for the views (visits, consents, requests, answers, clinics, studies). Metis draws its own with `tools/iso_icons.py`; Telesphoros would draw its own the same way. Small icons in rows and the status bar stay Lucide (ISC), as in Metis.
- **Shape:** 6 px for buttons and inputs (gpui-component's radius in Metis), about 10 px for tiles, cards and dialogs, 8 px for chips; 1 px borders; tiles raised by their background, not by shadows.
- **QR codes stay black on white** in a white tile in night mode.
- **WCAG AA** in every set, checked by `theme.test.ts`. Mono's shape-first states also mean colour is never the only signal.

## Page by page

| Page | Sidebar | Main pane | Detail panel |
| --- | --- | --- | --- |
| **Connect** | None | A centred card: one row per role, the passphrase, then the wallet | None |
| **Administrator** | Cards: Clinics, Researchers, Studies, Activity. List: the studies | The register: clinics and researchers as rows (ID in mono, ✓ registered or ○ waiting). **+** registers a clinic, approves a researcher or opens a study | The timeline and what went public; for a study, its rule |
| **Clinic** | Cards: New visit, Today, To give (copies not given yet), All. List: the studies | The visits by day. **New visit** opens the form in four collapsible sections (Patient, Triage, Labs, Doctor), each with a count and a ✓ or "2 to check", like Metis's sections | While writing: the review (values, warnings, what becomes public). After: the timeline, then the patient's copy as a QR tile |
| **Patient** | Cards: My card, Visits, Consents, Requests. List: the studies they take part in | **Consents** as a grid like Habits: one row per study, a ring to give or withdraw consent, and the answers given. **Visits** and **Requests** as lists | The timeline; "What the researcher learns: yes or no"; who proves and pays with their privacy hint |
| **Researcher** | Cards: New request, Answers, Waiting, Proof files. List: their studies | **Answers** grouped by study, each row "yes", "no" or "waiting", with the totals in the section header ("2 yes · 2 no · 1 waiting"). A proof file can be dropped anywhere on the window, like an invite in Metis | The request's code as a QR tile, or the proof file's check ("✓ One answer · this contract · 5 KB") then its timeline |

### Researcher: reading answers

![The researcher's answers, grouped by study, in Mono night](../images/metis-design/researcher-answers.png)

Yes is a filled ring, no a crossed one, waiting an empty one: readable in greyscale and by people who don't see colour. The totals sit in the study's header. The open request shows its code as a QR code, still black on white in night mode.

### Administrator: an action running

![The administrator registering a clinic, in Electric night on Preprod](../images/metis-design/admin-register.png)

In the Electric set, Midnight blue is the accent: the selected card, the rings, "On the ledger" and the running proof. The row being registered shows the elapsed time; the timeline says what's normal ("usually 1–3 min"), and the status bar counts "1 running". This is also where #39's time limit would show: past a limit, the step would say so and offer to cancel.

### The connect screen

![Choosing a role and unlocking its vault](../images/metis-design/connect.png)

One card, as in Metis's Preferences: the four roles with their icons and what each does, the chosen role's passphrase, then **Unlock** or **Restore a backup**. No sidebar until a role is connected.

Every role also gets an **Activity** view in Metis's form: "Satellite clinic 2 recorded a visit", "A patient answered a request for Diabetes 2026: yes", with a grey "Study · 21 Nov 15:38" line. It reads from the vault's history (`<party>/history`), which exists since #34; nothing new is stored.

## On a phone

After Metis's Android plan (`metis/docs/ANDROID.md`):

| The patient's consents | Answering: the proving sheet |
| --- | --- |
| ![The patient's consents on a phone](../images/metis-design/patient-consents.png) | ![The proving sheet on a phone](../images/metis-design/patient-proving.png) |

- **A bottom bar** with four tabs replaces the sidebar. For the patient: **Card · Visits · Consents · Activity**. For the others, their four cards.
- The detail panel becomes a **full screen** with a back arrow.
- **Proving keeps the bottom sheet:** the timeline stays in view during a proof that takes minutes. Metis's plan uses a foreground notification for the same reason; a web page has the sheet.
- The **+** sits above the bottom bar. Targets stay at least 44 px.
- The status bar folds into one line: network, vault, and "Synthetic data only".

## What doesn't carry over

- **Quick Add in natural language** (`Pay rent friday 9am p2`) is not for clinical values: a parse error would put a wrong value in a visit. The clinic keeps its form. Quick Find stays useful, over the vault's own entries.
- **Teams, notarizing, habits and stakes** are Metis features, not design. Only their look is taken (the thread, the Notarized chip, the week grid).
- **Drag and drop, boards and priorities** have nothing to sort here.
- **Custom accent colours and the Classic set** add choices the page doesn't need.

## What must stay

The rules in [PREPROD_WEB_APP_DESIGN.md](../PREPROD_WEB_APP_DESIGN.md#what-the-page-must-keep) don't change: no code or font from another site, none of the demo in the production bundle, English and French, night and light, the synthetic-data notice on every page and the warnings before paying with one's own wallet or proving with HRDF's service, WCAG AA, visible focus, real tabs, the progress announced (`role="status"`), and no animation under reduced motion (the detail panel then appears without sliding).

Moving the synthetic-data notice into the status bar makes it smaller. It should also stay as a notice above every form that writes to the ledger, as it does today.

## The components

Most of today's components (`ui/src/prod/components/`) keep their job and change their look. New ones:

| Component | For | Replaces or reuses |
| --- | --- | --- |
| `Sidebar`, `FilterCard`, `SidebarList` | The role's views and studies, with counts | Replaces the header's role chip |
| `TitleBar` | Mark, breadcrumb, Quick Find | Replaces `AppShell`'s header |
| `StatusBar` | Network, wallet, vault, failures, notice, language, theme | Reuses `NetworkPill`, `WalletChip` |
| `ItemList`, `ItemRow`, `StateRing` | The list and its rings | Reuses `StatusPill`'s states |
| `DetailPanel`, `PropertyTile` | One item's details | Hosts `Stepper` (as a timeline), `Inspector` (as sections), `QrTile`, `CodeView` |
| `ActivityFeed` | The Activity view | Reuses `ActivityList`'s data |
| `WeekGrid`-like `ConsentGrid` | The patient's consents | Replaces the consent cards |
| `Fab` | The floating **+** | Opens the same forms |
| `QuickFind` | `Ctrl+K` over the vault's entries | New |

## Steps

1. **Tokens, fonts and the two sets** (Mono light and night, Electric night), with contrast tests.
2. **The shell:** title bar, sidebar, status bar, and the connect card.
3. **List and detail panel:** `ItemRow`, `StateRing`, `DetailPanel`, `PropertyTile`; the stepper and inspector moved inside.
4. **The researcher's page first,** as a trial: it has the most list-like data.
5. **The administrator's and the clinic's pages.**
6. **The patient's page,** phone first: bottom bar, consent grid, the sheet kept.
7. **Activity and Quick Find.**
8. **Browser tests, screenshots and the user journey again.** The structure changes a lot, so most of the 31 browser tests change with it: they find elements by label and test ID, which helps, but the pages' order of steps changes (pick a view, then an item).

## Recommendation

**A hybrid, tried on one page first.** Take Metis's shell (sidebar of the role's views, status bar, detail panel, Activity) for the administrator, the clinic and the researcher on a computer, where records pile up. Keep the current compose-and-see-what-happened pattern **inside** the detail panel, since showing each stage and what goes public is the point of the project. Keep the patient's page close to today's, adding only the bottom bar and the consent grid.

Do the researcher's page first, behind a setting, and compare it with today's on the same devnet run before changing the others.

## What was built

The whole design was built, not the hybrid recommended above: the branch is itself the trial, and `prepod-ui-web-app` keeps the Token Terminal look to compare with. Each step has its issue, with what was done, how it was tested and the problems met.

| Step | Issue | Where |
| --- | --- | --- |
| Tokens, fonts and the two sets | #63 | `ui/src/prod/theme.css`, `themeSet.ts`, `fonts/`, `ui/StateRing.tsx` |
| The shell | #64 | `ui/src/prod/shell/` (title bar, sidebar, status bar), `views.ts`, `router.ts`, `pages/HomePage.tsx` |
| List rows and the detail panel | #65 | `ui/src/prod/ui/ItemList.tsx`, `DetailPanel.tsx`, `Timeline.tsx`, `Disclosure.tsx`, `Chip.tsx`, `list.css` |
| The researcher's page | #66 | `pages/ResearcherPage.tsx` |
| The administrator's and the clinic's pages | #67 | `pages/AdminPage.tsx`, `pages/ClinicPage.tsx` |
| The patient's page | #68 | `pages/PatientPage.tsx`, `shell/BottomBar.tsx` |
| Activity and Quick Find | #69 | `ui/ActivityList.tsx`, `shell/QuickFind.tsx` |
| Accessibility, phones, tests and docs | #70 | `e2e/`, this page, [SCREENSHOTS.md](../SCREENSHOTS.md) |

Where it differs from the study:

- **Four themes, not three.** Electric has a light version too (Metis's `ELECTRIC_LIGHT`), so the set and light / night are two independent switches in the status bar.
- **Light is the default only when the system states no preference.** The page still follows the system's light or night first, as before.
- **Field edges are darker than Metis's borders** (`#8c8c8c` on white): Metis's `#dcdcdc` is 1.3:1, below the 3:1 WCAG asks of form fields. Electric's light red is darker too (`#c4281c`), and Electric's blue text at night is `#8a8aff`, since `#5252ff` is only 3.7:1 on black.
- **Each administrator's task is a view.** The study had a **+** that chooses between registering a clinic, approving a researcher and opening a study; each view now holds its own form above its list, which needs no chooser. There is no floating **+**: the form is in view.
- **"To give" needed a new vault entry.** Nothing recorded whether a patient had their copy, so a visit's panel has a box to tick, kept as `clinic/given`.
- **The clinic's review opens when the visit is checked,** not live as it is typed: checking catches the mistakes first, as before.
- **The administrator's register shows the ID as public and the name as kept here** in a clinic's or researcher's panel, the same Disclosure sections an action shows.
- **On a phone, every role but the patient keeps the sidebar, as a drawer;** the patient gets the bottom bar. The status bar is one line that scrolls sideways, and ends the page under the patient's tabs.
- **Quick Find opens a view, not the row itself.** Selecting the row as well is left for later.

## Limits of this page

- Metis was read at commit `212b071` (its README, `src/theme.rs`, `src/sidebar.rs`, `src/status_bar.rs`, its screenshots and `docs/ANDROID.md`). Sizes such as the panel's width and the tile corners are read from the screenshots, not from the code.
- The mockups are static HTML drawn by hand from the screenshots: spacing and sizes are close to Metis's, not measured from it.
- Nothing here was shown to users. Whether clinic staff find a sidebar easier than one page isn't known.
- IBM Plex Mono isn't in Metis; it would be a new font file, under the same OFL licence as Plex Sans.
