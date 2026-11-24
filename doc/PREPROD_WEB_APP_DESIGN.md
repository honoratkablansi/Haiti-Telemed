# The production web app's new design

A redesign of the production page ([PREPROD_UI.md](PREPROD_UI.md)) as a web app, built on the `prepod-ui-web-app` branch. It changes how the page looks and how its screens are laid out. **What the page does stays the same:** building, proving and paying (`ui/src/prod/action.ts`, `ui/src/prod/chain/`), the browser vault, the wallet connection and HRDF's service. The demo keeps its own look.

**All data stays synthetic** until FIU's ethics approval and a data-protection review.

> **On the `metis-design` branch** this design is replaced by Metis's: a sidebar of the role's views, a list and a detail panel, a status bar. See [comparisons/METIS_DESIGN.md](comparisons/METIS_DESIGN.md#what-was-built). The logic described below is the same on both.

## Table of contents

- [The inspiration](#the-inspiration)
- [Principles](#principles)
- [The design system](#the-design-system)
- [The shell](#the-shell)
- [Role access](#role-access)
- [The core pattern: compose, then see what happened](#the-core-pattern-compose-then-see-what-happened)
- [The components](#the-components)
- [Page by page](#page-by-page)
- [On a phone](#on-a-phone)
- [What the page must keep](#what-the-page-must-keep)
- [What the logic needs to report](#what-the-logic-needs-to-report)
- [Testing](#testing)
- [Steps](#steps)
- [Progress](#progress)

## The inspiration

A webhook tester by Elia ([@eliakuratli on X](https://x.com/eliakuratli/status/2116488582638776729), 31 October 2026): a dark, two-column panel. On the left, what you send: a card of label/value rows (endpoint, event, masked secret), a code editor with live validation ("✓ Valid JSON · 327 bytes") and one bright "Send test event" button with a keyboard shortcut. On the right, what happened: a three-step progress line (Signed → Sent → 200 OK, each with its detail and time), an inspector with tabs (Body, Headers, Request), and a list of recent deliveries with status pills and an inline "Retry".

It fits Telesphoros closely: every action on the production page is already a pipeline with stages and timings (build, prove, pay, on the ledger), and the project's whole point is showing **what goes public and what stays private**, which an inspector can show exactly.

An alternative, taking the design from Metis's sidebar, list and detail panel instead, is studied in [comparisons/METIS_DESIGN.md](comparisons/METIS_DESIGN.md).

## Principles

1. **One screen per party, two columns:** what the person does on the left, what happened on the right. Wherever there are two columns, the left one is 60% wider than the right (1.6 : 1, #59); on a phone they stack.
2. **Every action shows its stages,** with who did each one and how long it took: a proof on a phone takes minutes.
3. **Everything can be inspected:** for each action, what went on the ledger and what stayed on the device.
4. **History stays in view,** with a way to recover from a failure.
5. **Colour carries meaning only:** green for done, red for failed, blue for in progress, one brand colour. Everything else is greyscale.
6. **Data looks like data:** IDs, codes, times and values in a monospace font; labels in a sans-serif.

## The design system

In its own stylesheet, `ui/src/prod/theme.css`, so the demo is untouched. Since #58 it reads like a data product, after [Token Terminal](https://tokenterminal.com/): dense, greyscale, thin borders, figures in a monospace. Only the inspiration is taken, not its logo, words or layouts.

| Token | Night (default) | Light |
| --- | --- | --- |
| Background | `#0a0a0a` | `#fafafa` |
| Surface (cards, panels) | `#0f0f10` | white |
| Border | 1px, `#202028` | 1px, `#e4e5e2` |
| Text, muted text | `#fafafa`, `#9ba1ae` | `#0b0b0f`, `#5f6676` |
| Success, failure, progress | emerald, red, blue | the same, darker for contrast |
| Brand | **none:** the logo and the main buttons are white on black (black on white in light mode). Green stays the colour of "done" only | the same |

- **Type:** Geist Sans for the interface and Geist Mono for data, the same variable files tokenterminal.com uses (from Vercel's `geist` 1.9.2, bundled in `ui/src/prod/fonts` with their OFL licence): no font or script is loaded from another site. The `@fontsource` builds are not used because they drop the OpenType features. Body text is 14px; figures have equal widths everywhere (`tnum`), so columns of numbers line up; the mono text uses Geist Mono's `ss09` set, as Token Terminal does.
- **Shape:** Token Terminal's corners: 4px for status tags, code and keys; 6px for notices; 8px for buttons, inputs and header controls; 12px for cards, panels and tables. Buttons are 38px tall with 14px side padding. Thin borders, status tags rather than round pills, a sticky header that turns see-through and blurred as the page scrolls.
- **Data:** table headers in small grey capitals, values in the monospace font, numbers aligned right; figures in stat tiles (a small label, a large number). The home page shows the public ledger at a glance: clinics, researchers, visits, consents, requests and answers, and each study's rule. Counts only, never who.
- **QR codes stay black on white** in night mode, inside a white tile: phone scanners need it.
- Every text and control meets WCAG AA contrast in both themes (`theme.test.ts`).

## The shell

The same frame on every page:

| Part | Shows |
| --- | --- |
| Left of the header | The logo, "Telesphoros", and the page's subtitle: "Clinic · Satellite clinic 2", "Patient", … |
| Right of the header | **A network pill**, Devnet or Preprod (in the reference, "Test mode"), whose tooltip says "synthetic data only"; **a wallet chip** (connected, with a short address, or "Connect"); once connected, **the role chip** (the role, a link to its page, and "Disconnect"); the FR/EN and light/night switches |
| Footer | The synthetic-data notice |

There are no party tabs: a party reaches only its own page ([Role access](#role-access)). The parties' tabs (#33) were removed in #55.

```mermaid
flowchart LR
  subgraph Header["Header"]
    Logo["Logo · Telesphoros<br/>page subtitle"]
    Pills["Network pill · Wallet chip · FR/EN · light/night"]
  end
  subgraph Body["Two columns"]
    L["Compose<br/>field rows, the action's form,<br/>validation, primary button"]
    R["Result<br/>stepper, inspector,<br/>recent activity"]
  end
  Header --> Body
```

## Role access

Each party sees and reaches only its own information (milestone "Role access", #51–#56):

1. **Connect.** The home page is the connect screen: the person chooses a role. Its page asks for the role's **vault passphrase** and connects the tab as that role; the administrator, a clinic and a researcher also connect their wallet there. The patient needs no wallet: HRDF pays by default, which keeps their pseudonyms unlinked.
2. **One vault per role** (`ui/src/prod/vault.ts`, #54). Each role's entries are encrypted under a key derived from its own passphrase (PBKDF2, SHA-256, 600 000 iterations, non-extractable); one role's passphrase opens nothing of another's. On a clinic tablet the patient also uses, the clinic's records stay locked to the patient, and the patient's to the clinic. A vault can be backed up to an encrypted file and restored; a forgotten passphrase without a backup means starting again.
3. **One role at a time** (`store.ts`, `components/RoleGate.tsx`, #55). Connecting locks every other role's vault. Connected as one role, any other role's page shows the connect screen, which says so. "Disconnect" locks the vault and forgets its key; so does closing the tab or reloading.
4. **The contract checks each role** before it can act:

| Role | Checked against the contract | Until then |
| --- | --- | --- |
| Administrator | Its secret's `adminId` equals the sealed `admin` on the ledger, when it's imported | The secret isn't kept |
| Clinic | Its clinic ID is in the tree of registered clinics | Its page shows its ID for HRDF and "Not registered yet"; it can't record a visit |
| Researcher | Its researcher ID is in the tree of approved researchers (#51, #52) | Its page shows its ID for HRDF and "Not approved yet"; it can't open a request, and a patient can't answer one it didn't open |
| Patient | Holding their secret: patients are pseudonymous, so there is nothing on the ledger to check | — |

What a page shows is its own role's: the administrator's register of clinics and researchers, a clinic's visits, a patient's visits, consents and answers, a researcher's requests and answers. Public ledger values (studies, counts) stay visible to everyone, as anyone can read the ledger.

## The core pattern: compose, then see what happened

**Left, compose:**
- **Field rows** for the party's standing: the wallet, the clinic's ID, a secret (masked, with reveal and copy).
- **The action's form.** When a page has several actions, a picker chooses one (like "Event").
- **Validation as you type, in the form's footer:** "✓ Valid visit · 13 values · 2 to check", "✓ Request for FIU diabetes 2026", "✕ Not a request code".
- **One primary button** per action, with **⌘↵ / Ctrl↵** to send. Who proves and who pays sit just above it.

**Right, what happened:**
- **The stepper:** Built → Proved → Paid → On the ledger. Under each step, who and how long: "in this page · 0.9 s", "on this device · 146 s" or "HRDF's service · 7 s", "HRDF paid · 23 s", "block · 2.3 s". A step waiting shows a spinner and its elapsed time; a failed step turns red with the reason in plain words.
- **The inspector,** with three tabs:
  - **Public:** exactly what this action put on the ledger, such as "a salted commitment: 3f1a…", "pseudonym for FIU diabetes 2026: 55c8…", "answer: yes".
  - **Private:** what stayed on this device, such as the record, the salt, the secret, "never sent".
  - **Transaction:** its ID, its size, and a copy button for the raw transaction.
- **Recent activity:** the party's actions in this browser. Each row has a status pill (on the ledger, refused, failed, a proof file waiting for the researcher), the action, the time and the duration. Its header shows the count of failures, and a failed payment offers "Retry", which pays the same proof again without proving it again.

## The components

In `ui/src/prod/components/`, each with unit tests:

| Component | For |
| --- | --- |
| `AppShell`, `NetworkPill`, `WalletChip`, `PartyTabs` | The frame |
| `FieldRows`, `SecretField` | Label/value cards; a masked value with reveal and copy |
| `Segmented` | Short choices: who proves, who pays, the copy's format, the admin's action |
| `PrimaryButton` | The one bright button, with its keyboard shortcut |
| `ValidationFooter` | "✓ …" or "✕ …" under a form or a code |
| `Stepper` | The four stages, with detail, time, spinner and failure |
| `Inspector`, `Tabs` | Public / Private / Transaction, accessible as tabs |
| `ActivityList`, `StatusPill` | Recent activity, with Retry |
| `CodeView` | Syntax-coloured JSON and codes, for the visit copy and the proof file, with copy |
| `DropZone` | Opening a file by dropping or choosing it, with validation |
| `QrTile` | A QR code on a white tile, with its text and copy |

## Page by page

| Page | Left: compose | Right: result |
| --- | --- | --- |
| **Home, the connect screen** | A large headline (#40, #58): the name, one line, one sentence and two pill buttons, beside the public ledger at a glance. Then "Connect as …" for each role, or, once connected, as whom and "Disconnect" (#55) | What this browser holds: the network, the wallet, the vaults |
| **Administrator** | Field rows: wallet, secret. An action picker, **Register a clinic** or **Open a study**, then its fields | The stepper and inspector; recent activity: clinics registered, studies opened |
| **Clinic** | Field rows: wallet, site, the clinic's ID as a `QrTile`. The visit form in collapsible sections (Patient, Triage, Labs, Doctor), each marked done or to correct | Kept in view while the form scrolls: the review (values, warnings, what becomes public), then the stepper, then the patient's copy (QR code or file); recent visits |
| **Patient** | Their card as a `QrTile`. The actions as cards: **Receive a visit** (scan or file), **Consents** (one row per study), **Answer a request** (code or scan, the study asking, the visit used). Who proves and who pays as `Segmented`, with a privacy hint on each ("HRDF · unlinkable", "Own wallet · links your pseudonyms") | The stepper; the inspector, whose Public tab says what the researcher learns (yes or no); recent activity, with proof files waiting for the researcher |
| **Researcher** | **New request:** the study, then the code as a `QrTile`. **Pay a proof file:** a `DropZone` with validation ("✓ One answer · this contract · 5 KB", "✕ Not an answer: the circuit createStudy") | The answers as an activity list: yes / no / waiting pills, the participant, the time; the totals in the header ("2 yes · 2 no · 1 waiting · 2 participants") |

## On a phone

The patient's page is designed for phones first; the others work on phones too.

- The two columns stack. While an action runs, the result is a **bottom sheet** that the person can pull up or down, so the stepper stays visible during a long proof.
- The tabs scroll sideways, and the header keeps only the logo, the network pill and a menu.
- Targets are at least 44 px; the primary button sits at the bottom of the screen.

## What the page must keep

- **No code or font from another site:** the page must be the only code that can read its vault.
- **None of the demo in the production bundle:** a browser test checks the built files.
- **English and French** for every text; **night and light** modes.
- **The synthetic-data notice** on every page, and the warning before a patient pays with their own wallet, or proves with HRDF's service.
- **Accessibility:** WCAG AA contrast, visible keyboard focus, real tabs for screen readers, the stepper's progress announced (`role="status"`), and no animation for people who ask for reduced motion.

## What the logic needs to report

The page's logic stays, but the new screens need a little more from it:

| Need | Where |
| --- | --- |
| Who proved and who paid, for the stepper | `ActionResult` in `action.ts` |
| The transaction's size, and its raw bytes | `ActionResult` |
| What each circuit made public, and what it used privately, for the inspector | A small table per circuit, from its arguments and the ledger after it landed (`ui/src/prod/disclosure.ts`) |
| The party's recent actions, kept across reloads | A history in the vault (`<party>/history`), with each entry's status, times and transaction ID |
| Retry without proving again | Keep a failed payment's proven transaction until it is paid or dismissed |

## Testing

- **Unit tests** for every component and for the new reports, in both languages.
- **The 18 browser tests guard the redesign:** they find elements by their labels and test IDs, which the new screens keep. Where a screen's structure changes on purpose, the tests change with it, in the same step.
- **New browser checks:** the keyboard shortcut, Retry after a failed payment, the bottom sheet on a phone, contrast in both themes.
- **The screenshots and the user journey** ([SCREENSHOTS.md](SCREENSHOTS.md), [UX_FLOW.md](UX_FLOW.md)) are taken again at the end.

## Steps

Each step has an issue in the "Web app redesign" milestone, with the problems met and how they were fixed.

1. **Design tokens and the shell:** the theme in both modes, the fonts, the header with the network pill and the wallet chip, the party tabs. (#32)
2. **The components,** each with unit tests. (#33)
3. **What the logic reports:** who proved and paid, the transaction's size, public and private values per circuit, the history, Retry. (#34)
4. **The researcher's and the administrator's pages** in the new design. (#35)
5. **The patient's page,** phone first, with the bottom sheet. (#36)
6. **The clinic's page,** with the sectioned form and the review kept in view. (#37)
7. **Accessibility, phones, tests and docs:** contrast and keyboard checks, the browser tests updated, the screenshots and the user journey taken again. (#38)

## Progress

**All seven steps are done**, merged into the `prepod-ui-web-app` branch. Each issue says what was done, how it was tested, and the problems met with how they were fixed.

| Step | Issue | State |
| --- | --- | --- |
| 1. Design tokens and the shell | #32 | Done |
| 2. The components | #33 | Done |
| 3. What the logic reports | #34 | Done |
| 4. The researcher's and the administrator's pages | #35 | Done |
| 5. The patient's page | #36 | Done |
| 6. The clinic's page | #37 | Done |
| 7. Accessibility, phones, tests and docs | #38 | Done |

**Tests**, on 3 November 2026:
- `npm run check`: 44 contract, 89 backend and 152 UI tests pass.
- Browser tests on a freshly deployed devnet contract (`SCREENSHOTS=1 npm run test:browser:devnet`): 31 passed and 2 opt-in tests were skipped. The researcher's test stalled once (below) and passed when run again on its own.
- **New browser checks:**
  - `e2e/accessibility.spec.ts`: every page on a phone and on a computer, in both themes; the keyboard alone, with a visible focus on each control; the parties' tabs; reduced motion.
  - The administrator's test opens a study with Ctrl/⌘+Enter, has its payment fail once, and pays it with Retry, without proving again.
  - The patient's test runs on a phone and checks the bottom sheet. The end-to-end test takes a patient through on a computer.
- [SCREENSHOTS.md](SCREENSHOTS.md) and [UX_FLOW.md](UX_FLOW.md) were taken again on a contract of their own.

**Where it differs from the plan above:**
- On a phone, the header wraps onto two lines instead of folding into a menu. The main button stays at the end of its form rather than at the bottom of the screen: the bottom of the screen is where the sheet slides up.
- The bottom sheet opens when an action starts and folds when it ends. The person can't drag it; they open and close it with its handle.
- The patient's copy at the clinic is still a list of radio buttons, not a segmented control: its options are too long for one line on a phone.

**Still open:** an action has no time limit. In one full run, a patient's answer stalled before being paid, and the page kept waiting without saying so. It didn't happen again (#39).

