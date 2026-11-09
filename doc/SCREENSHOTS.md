# Screenshots of the production page

The production page ([PREPROD_UI.md](PREPROD_UI.md)) in its web-app design ([PREPROD_WEB_APP_DESIGN.md](PREPROD_WEB_APP_DESIGN.md)), captured from the built page on the local devnet while every party goes through the whole flow with real proofs. The administrator's, the clinic's and the researcher's pages are shown at desktop size. The patient's are shown both on a phone and on a computer: a patient can go through the whole process on either. Two patients take part, one on each, and the researcher reads a yes from one and a no from the other. The same journey, step by step and from a computer only, is in [UX_FLOW.md](UX_FLOW.md). **Every value is synthetic.**

The wallet shown is the tests' stand-in, which answers the DApp Connector as Lace would. On Preprod it would be Lace.

Every page has the same layout: the header with the network, the wallet and the role the tab is connected as, then two columns. Each party connects to its own page with its vault's passphrase, and sees only that page ("Role access" in [PREPROD_WEB_APP_DESIGN.md](PREPROD_WEB_APP_DESIGN.md)). On the left, what the person fills in, ending with one main button (Ctrl+Enter, ⌘+Enter on a Mac). On the right, what happened: each stage with who did it and how long it took, an inspector with what went public, what stayed private and the transaction, and the party's recent activity. On a phone the columns stack.

To take them again, with the devnet running (README, steps 4 and 5):

```sh
npm run devnet:contract -w backend    # a fresh contract, so the pages show only this flow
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

**Before connecting a wallet.** A large headline: the name, what the project does in one sentence, two pill buttons (the patient's page, or choosing who you are), and the reminder that the data must be synthetic. Beside it, the public ledger at a glance: counts and each study's rule, never who. Below, "Connect as …" for each role; then this browser: the network and the contract, the wallet found in it, and its encrypted storage.

![The home page](screenshots/01-home.png)

**With the wallet connected:** its addresses, and the indexer it gives the page.

![The home page with a wallet connected](screenshots/02-home-wallet-connected.png)

## Connecting: the role's vault

**The first time a role connects in a browser,** it chooses its vault's passphrase. Everything the page keeps for the role is encrypted with it; nothing of the role's page shows until the vault is open. Below, restoring a backup instead.

![The administrator's vault, before it is made](screenshots/02a-vault-create.png)

## Administrator (HRDF)

**Importing the administrator's secret,** the one the contract was deployed with. The page checks it against the ledger before keeping it, encrypted, in this browser.

![The administrator imports the secret](screenshots/03-admin-import-secret.png)

**Registering a clinic,** while the proof is being made. The stages are on the right, the one in progress with its elapsed time. The choice of prover is on the left: the device by default, the wallet, or HRDF's proving service, with what the chosen one means for the private inputs.

![The administrator registers a clinic, proving](screenshots/04a-admin-proving.png)

**After registering the clinic and opening a study.** Each stage shows how long it took; the inspector shows what the action made public. The clinic's name stays in this browser; the ledger keeps only a hash of its ID. The study and its rule are public.

![The administrator's clinics and studies](screenshots/04b-admin-clinic-and-study.png)

**After approving the researcher** by the ID they gave. Like a clinic's, only a hash of the ID goes on the ledger; the name stays in this browser.

![The administrator approves a researcher](screenshots/04c-admin-researcher-approved.png)

## Clinic

**Setting up:** the clinic chooses its site, and the browser makes its secret.

![The clinic sets up](screenshots/05-clinic-setup.png)

**Its ID, to give the administrator,** as a QR code and text, with a copy button. The rows above show the wallet and that it isn't registered yet.

![The clinic's ID, not registered yet](screenshots/06-clinic-id-not-registered.png)

**The visit form,** in the order of the consultation, in sections that fold: the patient (nurse) with the pseudonym from their card, triage, labs and the doctor's notes. Each section says whether it is filled in, done, or has fields to correct.

![The visit form](screenshots/07-clinic-visit-form.png)

**The review before recording,** beside the form: every value with its unit, warnings for unusual values, and what becomes public: one salted commitment.

![The review of the visit](screenshots/08-clinic-review.png)

**Recorded, and the patient's copy as a QR code,** to scan face to face. A file is the other choice; Iagon is shown as not available yet. Below, the clinic's visits, kept encrypted in this browser.

![The visit recorded, and its copy as a QR code](screenshots/09-clinic-visit-copy-qr.png)

## Patient, on a phone

**The patient's card:** their pseudonym for the clinic whose ID they entered, as a QR code, to show that clinic. Each clinic gets a different pseudonym. No wallet is needed; the secret was made on this phone.

![The patient's card](screenshots/10-patient-card-phone.png)

**Scanning the visit's copy with the camera.** The camera is read in the page; nothing from it leaves the phone. (In the test, Chromium's simulated camera plays the code the clinic showed, so the view looks empty in the picture.)

![The patient scans the visit](screenshots/11-patient-scanning-phone.png)

**The visit received,** and found on the ledger.

![The visit received](screenshots/12-patient-visit-added-phone.png)

**While the consent is proved,** what happened slides up from the bottom of the screen, so the stages stay in view during a long proof. When it is done, it folds down to a "Show what happened" handle.

![The stages in a bottom sheet on a phone](screenshots/13a-patient-proving-sheet-phone.png)

**Consented,** with the choice of who proves and who pays: HRDF is suggested.

![The patient consents](screenshots/13-patient-consent-phone.png)

**Answering a request:** the study asking, what the researcher learns (only yes or no), and who pays. Choosing "my own wallet" shows the warning that it links the patient's pseudonyms across studies.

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

**A new request,** opened on the ledger, with its code as a QR code and text for the patient. Below, the drop zone for a patient's proof file.

![The researcher's request](screenshots/16-researcher-request.png)

**Both patients' proof files paid, and the answers:** each request's answer read from the ledger, with the participant's pseudonym for the study: yes twice for the patient on the phone, no twice for the patient on the computer, with the totals above them. The drop zone said what the last file held before paying it: one answer, for this contract.

![The researcher's answers](screenshots/17-researcher-answers.png)

## French, and night mode

**The patient's page in French.** The **[ FR ] / [ EN ]** switch changes every page, and the pick is kept.

![The patient's page in French](screenshots/18-patient-french-phone.png)

**Night mode,** from the light / night switch or the system's setting. The colour blurs are fainter, so the text keeps its contrast.

![The home page in night mode](screenshots/19-home-night-mode.png)
