# Screenshots of the production page

The production page ([PREPROD_UI.md](PREPROD_UI.md)) in the Metis design ([comparisons/METIS_DESIGN.md](comparisons/METIS_DESIGN.md), branch `metis-design`), captured from the built page on the local devnet while every party goes through the whole flow with real proofs. The administrator's, the clinic's and the researcher's pages are shown at desktop size. The patient's are shown both on a phone and on a computer: a patient can go through the whole process on either. Two patients take part, one on each, and the researcher reads a yes from one and a no from the other. The same journey, step by step and from a computer only, is in [UX_FLOW.md](UX_FLOW.md). **Every value is synthetic.**

The wallet shown is the tests' stand-in, which answers the DApp Connector as Lace would. On Preprod it would be Lace.

Every page has the same frame, after Metis: a title bar that says where you are ("Telesphoros / Clinic / New visit") with Quick Find (Ctrl+K), and a status bar at the bottom with the network, the wallet, the role and its vault, and the language, night and Mono / Electric switches. Each party connects to its own page with its vault's passphrase, and sees only that page ("Role access" in [PREPROD_WEB_APP_DESIGN.md](PREPROD_WEB_APP_DESIGN.md)). A role's page has a sidebar of its views, each a card with its count; a view shows a form or a list, and a **detail panel** beside it shows what happened: each stage with who did it and how long it took, what went public, what stayed here (never sent) and the transaction. Forms end with one main button (Ctrl+Enter, ⌘+Enter on a Mac). On a phone the patient's views are tabs at the bottom, and the stages slide up in a sheet.

To take them again, with the devnet running (README, steps 4 and 5):

```sh
# A fresh contract, so the pages show only this flow. On a long-lived devnet the genesis wallet
# can take very long to sync: the third pre-funded wallet deploys in seconds.
WALLET_SEED=0000000000000000000000000000000000000000000000000000000000000003 npm run devnet:contract -w backend
SCREENSHOTS=1 DEVNET=1 npm run test:browser -w ui -- e2e/screenshots.spec.ts
```

The images go to `doc/screenshots/`; the test is `ui/e2e/screenshots.spec.ts`.

## Table of contents

- [Home](#home)
- [Administrator (HRDF)](#administrator-hrdf)
- [Clinic](#clinic)
- [Patient, on a phone](#patient-on-a-phone)
- [Patient, on a computer](#patient-on-a-computer)
- [Researcher (FIU)](#researcher-fiu)
- [French, and night mode](#french-and-night-mode)

## Home

**Before connecting a wallet.** The connect screen is one card: the name, what the project does in one sentence, then a row for each role with its icon, "Connect as …" and what the role does, and the reminder that the data must be synthetic. Beside it, the public ledger at a glance (counts and each study's rule, never who) and this browser: the network and the contract, the wallet found in it, and its encrypted storage.

![The home page](screenshots/01-home.png)

**With the wallet connected:** its addresses, and the indexer it gives the page.

![The home page with a wallet connected](screenshots/02-home-wallet-connected.png)

## Connecting: the role's vault

**The first time a role connects in a browser,** it chooses its vault's passphrase, in a card in the middle of the page. Everything the page keeps for the role is encrypted with it; nothing of the role's page shows until the vault is open. Below, restoring a backup instead.

![The administrator's vault, before it is made](screenshots/02a-vault-create.png)

## Administrator (HRDF)

**Importing the administrator's secret,** the one the contract was deployed with. The page checks it against the ledger before keeping it, encrypted, in this browser.

![The administrator imports the secret](screenshots/03-admin-import-secret.png)

**Registering a clinic,** in the Clinics view, while the proof is being made. The stages are in the panel on the right, the one in progress with its elapsed time. The choice of prover is in the form: the device by default, the wallet, or HRDF's proving service, with what the chosen one means for the private inputs.

![The administrator registers a clinic, proving](screenshots/04a-admin-proving.png)

**After registering the clinic and opening a study,** in the Studies view: its form, then the studies on the ledger, each with its rule and the On the ledger chip. The panel shows how long each stage took, what went public (the study and its rule) and what stayed here (the administrator's secret, used in the proof, never sent). A clinic's name stays in this browser; the ledger keeps only a hash of its ID.

![The administrator's clinics and studies](screenshots/04b-admin-clinic-and-study.png)

**After approving the researcher** by the ID they gave, in the Researchers view. Like a clinic's, only a hash of the ID goes on the ledger; the name stays in this browser.

![The administrator approves a researcher](screenshots/04c-admin-researcher-approved.png)

## Clinic

**Setting up:** the clinic chooses its site, and the browser makes its secret.

![The clinic sets up](screenshots/05-clinic-setup.png)

**Its ID, to give the administrator,** as a QR code and text, with a copy button, in the New visit view. The rows above show the wallet and that it isn't registered yet.

![The clinic's ID, not registered yet](screenshots/06-clinic-id-not-registered.png)

**The visit form,** in the order of the consultation, in sections that fold: the patient (nurse) with the pseudonym from their card, triage, labs and the doctor's notes. Each section says whether it is filled in, done, or has fields to correct.

![The visit form](screenshots/07-clinic-visit-form.png)

**The review before recording,** in the panel beside the form once the visit is checked: every value with its unit, warnings for unusual values, and what becomes public: one salted commitment. **Correct** goes back to the form.

![The review of the visit](screenshots/08-clinic-review.png)

**Recorded, and the patient's copy as a QR code,** to scan face to face. The panel shows the stages, what went public (the salted commitment, recorded by "a registered clinic, without saying which"), what stayed here (the pseudonym, the values, the salt, the clinic's secret), then the copy: a QR code, or a file; Iagon is shown as not available yet. Ticking "The patient has their copy" takes the visit out of the To give view.

![The visit recorded, and its copy as a QR code](screenshots/09-clinic-visit-copy-qr.png)

## Patient, on a phone

**The patient's card,** the first of the four tabs at the bottom of the screen: their pseudonym for the clinic whose ID they entered, as a QR code, to show that clinic. Each clinic gets a different pseudonym. No wallet is needed; the secret was made on this phone.

![The patient's card](screenshots/10-patient-card-phone.png)

**Scanning the visit's copy with the camera.** The camera is read in the page; nothing from it leaves the phone. (In the test, Chromium's simulated camera plays the code the clinic showed, so the view looks empty in the picture.)

![The patient scans the visit](screenshots/11-patient-scanning-phone.png)

**The visit received,** in the Visits tab, and found on the ledger.

![The visit received](screenshots/12-patient-visit-added-phone.png)

**While the consent is proved,** the stages slide up from the bottom of the screen, above the tabs, so they stay in view during a long proof. When it is done, the sheet folds down to a "Show what happened" handle.

![The stages in a bottom sheet on a phone](screenshots/13a-patient-proving-sheet-phone.png)

**Consented,** in the Consents tab: one row per study with its state, its rule, how many answers were given, and the button to withdraw; above, who proves and who pays: HRDF is suggested.

![The patient consents](screenshots/13-patient-consent-phone.png)

**Answering a request,** in the Requests tab: the study asking, what the researcher learns (only yes or no), and who pays. Choosing "my own wallet" shows the warning that it links the patient's pseudonyms across studies.

![The patient answers, choosing who pays](screenshots/14-patient-answer-payers-phone.png)

**Answered, with HRDF paying:** the answer is on the ledger.

![The patient's answer, paid by HRDF](screenshots/14b-patient-answered-phone.png)

**"The researcher pays":** the answer becomes a proof file, downloaded to give the researcher.

![The patient's proof file for the researcher](screenshots/15-patient-proof-file-phone.png)

## Patient, on a computer

A second patient goes through the same process on a computer, with its webcam. Nothing changes: no wallet, and the secret and visits stay in that browser. Their visit's glucose is under the study's threshold, so their answers are "no".

**The card,** to show at the clinic.

![The patient's card on a computer](screenshots/20-patient-computer-card.png)

**Receiving the visit:** the webcam read the clinic's QR code at once, and the visit is added.

![The visit read by the webcam](screenshots/21-patient-computer-scanning.png)

**The visit on this computer,** found on the ledger.

![The visit received on a computer](screenshots/22-patient-computer-visit-added.png)

**Consenting,** with the choice of who proves and who pays.

![The patient consents on a computer](screenshots/23-patient-computer-consent.png)

**Answering a request:** what the researcher learns, and who pays. "My own wallet" shows its warning.

![Answering on a computer, choosing who pays](screenshots/24-patient-computer-answer-payers.png)

**Answered, with HRDF paying.**

![The answer on a computer, paid by HRDF](screenshots/25-patient-computer-answered.png)

**"The researcher pays":** the proof file, downloaded to give the researcher.

![The proof file on a computer](screenshots/26-patient-computer-proof-file.png)

## Researcher (FIU)

**Before HRDF approves them:** the researcher's ID, as a QR code and text, to give to the administrator. Until it is approved, the page can't open requests.

![The researcher's ID, not approved yet](screenshots/16a-researcher-identity.png)

**A new request,** in the New request view, opened on the ledger: the panel gives its code as a QR code and text for the patient, then the stages, what went public (the request's key) and what stayed here (its secret). A patient's proof file is paid in the Proof files view.

![The researcher's request](screenshots/16-researcher-request.png)

**Both patients' proof files paid, and the answers,** in the Answers view: each request's answer read from the ledger, as a ring (ticked yes, crossed no), with the participant's pseudonym for the study: yes twice for the patient on the phone, no twice for the patient on the computer, with the totals above and in the study's header.

![The researcher's answers](screenshots/17-researcher-answers.png)

## French, and night mode

**The patient's Visits in French.** The FR / EN switch in the status bar changes every page, and the pick is kept.

![The patient's page in French](screenshots/18-patient-french-phone.png)

**Night mode,** from the light / night switch in the status bar or the system's setting: Metis's Mono night palette. The Mono / Electric switch beside it adds Midnight blue as the accent.

![The home page in night mode](screenshots/19-home-night-mode.png)
