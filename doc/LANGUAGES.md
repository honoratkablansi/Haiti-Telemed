# English and French

The demo runs in English or French: the web page, the step reports, the "what an attacker sees" view and the command line. This page explains how to switch, how it works, the French conventions it follows, and how to change or add a translation.

## Table of contents

- [Switching language](#switching-language)
- [What is translated, and what isn't](#what-is-translated-and-what-isnt)
- [How it works](#how-it-works)
- [French conventions](#french-conventions)
- [Changing or adding a translation](#changing-or-adding-a-translation)
- [Tests](#tests)

## Switching language

**Web page:** press **[ FR ]** (or **[ EN ]**) at the top right, next to the light / night switch.

- The whole page changes language, **steps already run included**, so you can switch in the middle of a presentation.
- On a first visit the page follows the browser's language: French if the browser prefers French, otherwise English.
- The choice is saved in the browser, like the light / night mode, and applied before the page is drawn, so it never flashes in the other language.
- The page's `lang` attribute follows the choice, so screen readers read it in the right language. The button's own label is written in the language it switches to ("Passer en français", "Switch to English"), so a reader who doesn't know the current language can still find it.

**Command line:** add `--lang fr` to any command, for example:

```sh
npm run cli -- demo --lang fr
npm run cli -- view --lang fr
```

English is the default.

## What is translated, and what isn't

| Translated | Kept as it is, and why |
| --- | --- |
| Everything on the page: titles, steps, buttons, the step reports, the three columns of "what an attacker sees", the tampering check | **The study's name as stored on-chain**, "FIU diabetes study". The public-ledger column shows the ledger's actual data, so it is quoted ("FIU diabetes study" in English, « FIU diabetes study » in French) to mark it as data |
| Party names: "Hôpital communautaire d'Aquin", "Clinique satellite 1", "Équipe de recherche de la FIU" | **Synthetic patient IDs** (SYN-0001), contract addresses, hashes and transaction IDs |
| Refusal reasons from the contract: "aucun consentement actif pour cette étude" | **The contract's own messages**, which stay in English inside the contract; the demo translates them when showing them |
| The command line's steps, view, prompts and the synthetic-data notice | **Operator error messages**, such as "Run `npm run cli -- deploy` first", which stay in English like the Midnight SDK's own errors |
| Numbers: "36,1 °C" in French, "36.1 °C" in English | **Data files**: the synthetic visits and the encrypted records keep their English field names |

## How it works

**Step reports** are built by the backend. Instead of English sentences, each report is a list of messages: a key and its values.

```ts
msg("visit.title", { clinic: REF.hospital, patient: REF.patient1 })
```

The backend renders them in the requested language only when sending them:

- the web page adds `?lang=en` or `?lang=fr` to every request;
- the command line passes its `--lang` option.

Because the history is stored as messages, the same steps can be shown in either language at any time.

**The page's own text** (titles, buttons, labels) is in a dictionary in the page itself.

| File | What it holds |
| --- | --- |
| `backend/src/i18n/messages.ts` | Every sentence of the step reports, the command line and the terminal view, in both languages |
| `backend/src/demo/session.ts` | Builds the reports from message keys; `renderReport` turns them into text |
| `backend/src/server.ts` | Renders reports in the language of each request |
| `ui/src/lib/i18n.ts` | The page's dictionary, the language switch, and number formatting |
| `ui/src/components/LangToggle.tsx` | The **[ FR ]** / **[ EN ]** button |
| `ui/index.html` | Applies the saved language before the page is drawn |

## French conventions

The French was written for the Haitian and academic audience of the demo. These choices are deliberate:

- **Articles.** French needs an article where English doesn't ("registered Aquin Community Hospital" becomes "a enregistré **l'**Hôpital communautaire d'Aquin"). Each party therefore has two forms:
  - `party.*`, its name on its own, for labels and headings: "Patient SYN-0001";
  - `ref.*`, the form used inside a sentence: "le patient SYN-0001".

  In English both forms are the same. A value written `{patient^}` in a template is capitalized, for a sentence that starts with it: "**Le** patient SYN-0001 consent à…".
- **Neutral wording for people.**
  - The researcher is "**l'équipe de recherche de la FIU**".
  - The administrator is "**l'administration de HRDF**".
  - Participants are "**la personne participante**".

  This avoids choosing a gender for people the demo doesn't describe.
- **Typography.**
  - A space before ":", ";", "?" and inside « guillemets ».
  - Decimal commas ("1,2 mg/dL").
  - No thousands separator in numbers, matching the English.
- **Medical terms.** "glycémie", "tension artérielle", "fréquence cardiaque", "hématocrite", "créatinine", "IMC" (BMI), "consultation" (visit), "dossier" (record).
- **Technical terms.**
  - "engagement salé" for salted commitment.
  - "registre" for the public ledger.
  - "hors chaîne" for off-chain.
  - "preuves à divulgation nulle de connaissance" for zero-knowledge proofs.

A French-speaking reviewer from the Haiti team should still read the French before a public presentation: it was written and checked carefully, but not by a native speaker of Haitian French.

## Changing or adding a translation

**To change a sentence,** edit it in both languages in the same file:

- step reports, the command line and the terminal view: `backend/src/i18n/messages.ts`;
- the page's own text: `ui/src/lib/i18n.ts`.

Keep the same `{values}` in both languages: the tests check this.

**To add a sentence,** add its key to the English catalogue first. The French catalogue is typed against the English one, so the type check (`npm run typecheck`) fails until the French is added too. A sentence can't be forgotten in one language.

**For a count,** add a singular form with the `.one` suffix, as `view.public.visitsText.one` does. The page uses it when the count is 1: "1 salted commitment", "1 engagement salé".

**To add a third language** (for example Haitian Creole):

1. add its code to `Lang` and `LANGS` in both i18n files;
2. add a catalogue typed like the French one in each file;
3. turn the switch into a choice of three;
4. add it to the startup script in `ui/index.html`.

## Tests

`npm test` runs these checks:

| Test | File |
| --- | --- |
| Every French template uses only the values its English one provides | `backend/src/i18n/messages.test.ts` |
| A full simulated demo renders in both languages, refusals included, with no value left unfilled | `backend/src/i18n/messages.test.ts` |
| Every French report differs from the English one, so no English slips through | `backend/src/i18n/messages.test.ts` |
| Articles, capitalization and French decimals | `backend/src/i18n/messages.test.ts` |
| The page's two dictionaries use the same values | `ui/src/lib/i18n.test.tsx` |
| The switch changes the language, saves it and sets `<html lang>` | `ui/src/lib/i18n.test.tsx` |
| "What an attacker sees" in French, with French decimals and no record value in the public column | `ui/src/components/AttackerView.test.tsx` |

The end-to-end check on a devnet (`npm run e2e --workspace backend`) reads each step's answer from its message key rather than from its wording, so translations can't break it. It passed with real proofs on 2026-11-01 after this change.
