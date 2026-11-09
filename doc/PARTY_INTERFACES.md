# Interfaces for each party

The interfaces for each party, so each enters their own data instead of the demo running everything with fixed synthetic visits. **They are built**: the six steps are tracked in the "Party interfaces" milestone (issues #18 to #23), and [how to run them](#running-the-party-interfaces) is below. The rest of this page is the design they follow. **The demo still uses synthetic data only**: these interfaces must not be used with real patient data until ethics approval (FIU) and a data-protection review are done.

Flowcharts of the pages, of the flow across the parties and of each page's screens are in [UI_FLOW.md](UI_FLOW.md).

## Table of contents

- [Running the party interfaces](#running-the-party-interfaces)
- [Overview](#overview)
- [Rules for every interface](#rules-for-every-interface)
- [1. Administrator (HRDF)](#1-administrator-hrdf)
- [2. Clinic (nurse, triage, doctor)](#2-clinic-nurse-triage-doctor)
- [3. Patient](#3-patient)
- [4. Researcher (FIU)](#4-researcher-fiu)
- [5. Public view (anyone)](#5-public-view-anyone)
- [Visit data: fields, units and limits](#visit-data-fields-units-and-limits)
- [Backend: the API](#backend-the-api)
- [Suggested order of work](#suggested-order-of-work)

## Running the party interfaces

Start the backend and the page as for the guided demo ([RUNNING.md](RUNNING.md)):

```sh
npm run build --workspace ui
npm run serve -- --fresh          # or --simulate, without a network
```

Open http://127.0.0.1:8787 and choose a page. A full run, in order:

1. **Administrator** (`#/admin`): set up the demo. It deploys the contract, registers the two demo clinics and opens the FIU diabetes study. Open another study if you like.
2. **Clinic** (`#/clinic`):
   - press "use the card of Patient SYN-0001", or paste a pseudonym from the patient's page;
   - fill the visit, or press "Fill with an example visit";
   - check it, then record it.
3. **Patient** (`#/patient`): the visit appears under My visits. Give consent for the study.
4. **Researcher** (`#/researcher`): create a request and copy its code.
5. **Patient**: paste the code, choose the visit, answer.
6. **Researcher**: the answer appears, yes or no, with the participant's pseudonym.
7. **Public view** (`#/public`): what anyone can read on the ledger.

Each step with a proof takes 35 to 60 seconds on the devnet.

Screenshots of each page, after a full run on the simulator:

| Page | Night mode, English | Night mode, French |
| --- | --- | --- |
| Home: choose a page | [English](images/party-home-en.png) | [French](images/party-home-fr.png) |
| Administrator | [English](images/party-admin-en.png) | [French](images/party-admin-fr.png) |
| Clinic | [English](images/party-clinic-en.png) | [French](images/party-clinic-fr.png) |
| Patient | [English](images/party-patient-en.png) | [French](images/party-patient-fr.png) |
| Researcher | [English](images/party-researcher-en.png) | [French](images/party-researcher-fr.png) |
| Public view | [English](images/party-public-en.png) | [French](images/party-public-fr.png) |

To check the whole flow through these pages' API with real proofs, and the privacy of every transaction:

```sh
npm run e2e:parties --workspace backend
```

## Overview

| Interface | Who | Enters | Contract circuits | Never sees |
| --- | --- | --- | --- | --- |
| Administrator | HRDF | Clinic IDs, researcher IDs, studies and their rule | `registerClinic`, `approveResearcher`, `createStudy` | Any visit, any patient |
| Clinic | Nurse, triage, doctor at a clinic | The visit: vitals, labs, notes | `recordVisit` | Other clinics' visits, consents, study answers |
| Patient | The patient, on their own device or a clinic tablet with their card | Consent; their answer to a researcher's request | `grantConsent`, `revokeConsent`, `proveEligibility` | Other patients' data |
| Researcher | FIU | A request for a study | `openRequest`, once approved | The record, the values, the clinic, the patient's identity |
| Public view | Anyone | Nothing | None (reads the ledger) | Anything private: that's the point |

Today the web page runs all of these at once with fixed synthetic visits ([RUNNING.md](RUNNING.md)). The new interfaces split it by role, as it would work in the field.

**Suggested navigation:** one page per party, reachable from a short role chooser on the home page:

- `#/admin`
- `#/clinic`
- `#/patient`
- `#/researcher`
- `#/public`, which is the existing "What an attacker sees"

## Rules for every interface

These come from the contract's design and the security review ([SECURITY_REVIEW.md](SECURITY_REVIEW.md)). Breaking them would undo the demo's point.

1. **A party's secret never leaves its device.**
   - It is never shown, never put in a URL, a log or an error message, and never sent to another party's interface.
   - In the demo the backend holds every party's secret. Each interface should still only ever ask the backend to act **as its own party**.
2. **No patient data in URLs, logs or browser storage.**
   - Visit values go in request bodies, not query strings.
   - Don't keep form contents in `localStorage`.
3. **Show what becomes public before it happens.** Each action that writes to the ledger should say, before the button is pressed, what anyone will be able to read afterwards. The step reports already describe this ("Public ledger: …"); reuse them.
4. **Refusals are normal outcomes, not crashes.** The contract refuses with a fixed reason, for example "no active consent for this study". Show the translated reason (`reasonMessage` in `backend/src/demo/session.ts`). The administrator's and the clinic's reasons ("not the administrator", "study already exists", "not a registered clinic") aren't in its list yet: add them to `REASONS` and to both message catalogues.
5. **Proofs take 35 to 55 seconds** on the devnet. Every action needs a clear waiting state ("Generating the proof and waiting for the block…"), and must not be pressed twice.
6. **English and French.** Every text goes in both dictionaries (`ui/src/lib/i18n.ts` for the page, `backend/src/i18n/messages.ts` for reports). See [LANGUAGES.md](LANGUAGES.md). Clinic and patient screens are the most likely to be used in French, and later in Haitian Creole.
7. **The design system.** Use the existing tokens, bracketed buttons, panels and light/night switch in `ui/src/styles.css`.
8. **Accessibility.**
   - Every input has a visible label and its unit.
   - Errors are announced (`role="alert"`).
   - Everything works with the keyboard, and touch targets are at least 44 px (`--hit`).

## 1. Administrator (HRDF)

**Job:** set up the network of clinics and the studies patients can consent to.

**Screens**

1. **Clinics**
   - The list of registered clinics: a name kept locally, and the clinic ID.
   - "Register a clinic": the clinic gives its **clinic ID** off-chain (for example by QR code). The administrator enters a display name for local use, and pastes or scans the ID.
   - Before submitting: "Public: this clinic ID. Not public: the clinic's name."
2. **Studies**
   - The list of studies with their rule.
   - "Open a study": a name of at most 32 characters (it becomes the study's on-chain ID) and the glucose threshold in mg/dL. The rule is public by design.
   - Show the threshold's meaning in plain words ("eligible if glucose ≥ 126 mg/dL").

**Validation**

- A clinic ID is 64 hexadecimal characters.
- A study name is 1 to 32 characters (bytes, after UTF-8), and must not already exist.
- The threshold is a whole number from 1 to 65535.

**Refusals to explain:** "not the administrator", "study already exists".

**Not in scope yet:** removing a clinic or replacing the administrator. The contract doesn't support them; see the security review, finding 10.

## 2. Clinic (nurse, triage, doctor)

**Job:** record a visit. The full record stays at the clinic, encrypted; only a salted commitment goes on-chain. Then hand the patient their copy.

The clinical mind map gives the order: **nurse → triage → doctor**. Suggested screens:

1. **Identify the patient.** The patient shows their **visit pseudonym for this clinic**, for example a QR code on a card or phone. Each clinic sees a different pseudonym, so clinics can't link a patient's records. The clinic scans or pastes it (64 hexadecimal characters). The clinic never learns the patient's secret.
2. **Patient details** (kept off-chain, in the encrypted record):
   - a local ID;
   - age, sex;
   - language of the visit (Haitian Creole, French, other);
   - the visit date.

   These are covered by the record's `details` hash, not separate on-chain fields.
3. **Triage (nurse):** heart rate, oxygen level, breathing rate, blood pressure, temperature, BMI (see [the table below](#visit-data-fields-units-and-limits)).
4. **Labs:** hematocrit, glucose, HDL, LDL, hemoglobin, creatinine. Labs often arrive later: allow saving a draft locally, encrypted, and recording the visit once the labs are in.
5. **Doctor:** ECG and otoscope notes as text. No images yet: they would need their own encrypted storage.
6. **Review and record.** Show every value with its unit, and say what becomes public: "Public: one salted commitment, hiding the clinic, the patient and every value." Then record (a proven transaction).
7. **Hand the copy to the patient.** The patient needs their copy (the visit and its salt) to prove anything later. Options:
   - an encrypted file;
   - a QR code;
   - the patient's own device on the same network.

   The demo hands it over in the backend. A real handover needs a design decision; see [comparisons/STORAGE_OPTIONS.md](comparisons/STORAGE_OPTIONS.md).

**Also useful:** a list of the clinic's own recorded visits (from its encrypted store), showing each one's commitment and whether it's on the ledger.

**Refusals to explain:** "not a registered clinic".

## 3. Patient

**Job:** keep control. Show the clinic their pseudonym, keep their copy of each visit, give or withdraw consent per study, and answer a researcher's request.

This interface must work for people with low digital literacy, on a shared or basic phone, or on a clinic tablet with the patient present. Keep it to **one decision per screen**, large buttons, plain words in the patient's language, and icons where they help.

**Screens**

1. **My card:** the visit pseudonym for one clinic, as a QR code and as text, to show at that clinic. The patient chooses the clinic, or enters or scans the ID it shows. Explain that it doesn't reveal their name, and that each clinic gets a different one.
2. **My visits:** the visits whose copies the patient holds, with the date, the clinic and the main values in plain words ("Glucose: 152 mg/dL"). It's the patient's own data, so they see all of it.
3. **My consents:** one card per study, with its rule in plain words.
   - **Give consent** or **Withdraw consent**.
   - Before each: what becomes public ("A pseudonym that only works for this study, not your name"). After withdrawing: answers already given stay, as the limits say ([DATA_FLOW.md](DATA_FLOW.md#limits)).
4. **Answer a request.** The researcher sends a **request secret**, by QR code or by a link the patient opens.
   - Show which study is asking and what will be shared: "Only yes or no. Not your glucose value, not your record, not your name."
   - If the patient has several visits, let them choose which one to use. This is a known limit of the design.
   - Without consent, explain that they must consent first, or can decline.

**Refusals to explain:**

- "no active consent for this study";
- "consent already given";
- "the record does not match a recorded visit";
- "request already answered";
- "no visit on this device".

**Recovery:** if the patient loses their secret, they lose control of their pseudonyms. This interface should eventually include a recovery path; see [comparisons/IDENTITY_CONSENT.md](comparisons/IDENTITY_CONSENT.md#4-recovery).

## 4. Researcher (FIU)

**Job:** ask whether patients qualify for a study, and read answers they can check themselves.

**Screens**

1. **Studies:** the studies on the ledger with their rule, and the number of active consents **for all studies together**. The ledger can't give a count per study: every study's consents are in one set of pseudonyms, and a pseudonym can't be linked to its study. That's part of the privacy design.
2. **New request.** Choose a study. The interface generates a random **request secret** and shows it as a QR code or a link to give to the patient off-chain.
   - Only its hash, the request key, will appear on-chain.
   - Keep the request secret locally, encrypted, to find the answer later.
3. **Answers**
   - For each request: waiting, **yes** or **no**. A refused proof never reaches the ledger, so "refused" and "not answered yet" both show as waiting: the researcher can't tell them apart, and the page must not pretend it can.
   - The participant's pseudonym, so the same patient isn't counted twice.
   - Totals per study: yes, no, waiting.
   - Say plainly what the researcher doesn't learn: the values, the record, the clinic, who the patient is.

**Never:** a field for the patient's name, ID or values. The researcher's interface has no way to see them, and must not invite anyone to type them.

## 5. Public view (anyone)

The existing "What an attacker sees" (`ui/src/components/AttackerView.tsx`) becomes its own page.

It shows:

- the contract's full public state;
- the answers;
- the tampering check;
- and, for the demo only, the clinic's and researcher's columns next to it.

For the field, a version without those two columns lets anyone (auditors, donors) check the ledger themselves.

## Visit data: fields, units and limits

The contract stores each value as a whole number in a fixed unit (`VisitRecord` in `contract/src/telesphoros.compact`). The interface takes the value as clinicians write it, and `toRecord` in `backend/src/data/record.ts` converts it.

**Hard limits** come from the contract's field types: a value outside them can't be recorded. **Plausible ranges** are suggestions for a warning ("Please check this value") rather than a refusal. They're my starting values, **to be confirmed by the clinical leads**.

| Field | Entered as | Stored as | Hard limit | Plausible range (warn outside) |
| --- | --- | --- | --- | --- |
| Heart rate | beats/min, whole | beats/min | 0 to 65535 | 20 to 250 |
| Oxygen (SpO2) | %, whole | % | 0 to 100 | 50 to 100 |
| Breathing rate | breaths/min, whole | breaths/min | 0 to 255 | 4 to 60 |
| Blood pressure, systolic | mmHg, whole | mmHg | 0 to 65535 | 50 to 260 |
| Blood pressure, diastolic | mmHg, whole | mmHg | 0 to 65535 | 30 to 160, and below systolic |
| Temperature | °C, one decimal | tenths of °C | 0 to 6553.5 | 30.0 to 43.0 |
| BMI | one decimal | tenths | 0 to 6553.5 | 10.0 to 70.0 |
| Hematocrit | %, one decimal | tenths of % | 0 to 6553.5 | 10.0 to 70.0 |
| Glucose | mg/dL, whole | mg/dL | 0 to 65535 | 20 to 600 |
| HDL | mg/dL, whole | mg/dL | 0 to 65535 | 10 to 150 |
| LDL | mg/dL, whole | mg/dL | 0 to 65535 | 10 to 400 |
| Hemoglobin | g/dL, one decimal | tenths of g/dL | 0 to 6553.5 | 3.0 to 25.0 |
| Creatinine | mg/dL, two decimals | hundredths of mg/dL | 0 to 655.35 | 0.10 to 20.00 |

Everything else in the visit (patient details, date, language, the nurse → triage → doctor flow, ECG and otoscope notes) goes into the encrypted record and the `details` hash, not into separate on-chain fields.

**Input details:**

- Accept a comma or a point as the decimal separator, since French uses a comma.
- Show units next to every field.
- Block more decimals than the field keeps, rather than silently rounding.
- Every value is required for the commitment. If a lab isn't available yet, the visit stays a draft.

## Backend: the API

**Today** (`backend/src/server.ts`): five step endpoints, all acting on the two fixed synthetic patients:

- `POST /api/setup`
- `POST /api/record-visit`
- `POST /api/consent-grant`
- `POST /api/consent-revoke`
- `POST /api/check-eligibility`

There are also two reading endpoints: `GET /api/status` and `GET /api/view`. All accept `?lang=en|fr`.

**Built for the party interfaces** (`backend/src/http/app.ts`):

| Endpoint | For | Notes |
| --- | --- | --- |
| `GET /api/admin/clinics` and `POST` with `{ clinicId, name }` | Administrator | The administrator's register; `POST` calls `registerClinic`, and the name stays local |
| `POST /api/admin/studies` with `{ name, glucoseThreshold }` | Administrator | Calls `createStudy` |
| `GET /api/clinic/:clinic/identity` | Clinic | The clinic's ID, to give to the administrator |
| `POST /api/clinic/:clinic/visits` with the visit (JSON body) | Clinic | Validates with `toRecord`, stores the encrypted bundle, calls `recordVisit` |
| `GET /api/clinic/:clinic/visits` | Clinic | The clinic's own visits, decrypted with its key |
| `GET /api/clinic/example` and `GET /api/visit-fields` | Clinic | An example visit, and the fields' units and limits the form is drawn from |
| `GET /api/patient/:patient/card?clinic=` | Patient | The visit pseudonym for that clinic |
| `GET /api/patient/:patient/visits` | Patient | The patient's own copies |
| `GET /api/patient/:patient/consents` | Patient | Each study, and whether the patient's consent is active |
| `POST /api/patient/:patient/consents/:study` and `DELETE` on the same path | Patient | `grantConsent` and `revokeConsent` |
| `POST /api/patient/:patient/answers` with `{ code, visitId }` | Patient | `proveEligibility`, with the request code and a chosen visit |
| `GET /api/researcher/studies` | Researcher | The studies, and one total of active consents for all of them |
| `POST /api/researcher/requests` with `{ study }` | Researcher | Generates and keeps the request secret, returns its code to hand over |
| `GET /api/researcher/requests` | Researcher | Each request's answer, read from the ledger by its key |

`DemoSession` (`backend/src/demo/session.ts`) already has the building blocks:

- `recordVisit` with a generated visit: split it so it takes a visit entered by the clinic;
- `grantConsent`, `revokeConsent`, `checkEligibility`;
- per-party private states and encrypted stores.

Keep returning step reports as messages, so they stay translatable.

Parties are fixed today (one administrator, two clinics, two patients). Supporting more, for example a new patient created on the patient page, means storing more secrets in the session.

## Suggested order of work

1. **Navigation:** the role chooser and one page per party. Move "What an attacker sees" to `#/public`.
2. **Clinic visit form:**
   - the fields, units, validation and warnings from the table above;
   - a `POST /api/clinic/:clinic/visits` endpoint that takes the form's values instead of a synthetic visit.

   This is the core of "enter the data".
3. **Patient page:** card, visits, consents, answering a request.
4. **Researcher page:** new request with its QR code or link, answers and totals.
5. **Administrator page:** clinics and studies.
6. **Tests for each page,** in both languages, and an end-to-end run where each step is done through its party's page.

Each step should keep `npm run check` passing, and add its texts to both language dictionaries.
