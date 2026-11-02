# Screenshots of the production page

The production page ([PREPROD_UI.md](PREPROD_UI.md)), captured from the built page on the local devnet while every party goes through the whole flow with real proofs. The administrator's, the clinic's and the researcher's pages are shown at desktop size. The patient's are shown at phone size, since most patients will use their phones, and on a computer. **Every value is synthetic.**

The wallet shown is the tests' stand-in, which answers the DApp Connector as Lace would. On Preprod it would be Lace.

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

**Before connecting a wallet.** The network and the contract, the reminder that the data must be synthetic, a link to each party's page, the wallet found in the browser, and the browser's encrypted storage.

![The home page](screenshots/01-home.png)

**With the wallet connected:** its addresses, and the indexer it gives the page.

![The home page with a wallet connected](screenshots/02-home-wallet-connected.png)

## Administrator (HRDF)

**Importing the administrator's secret,** the one the contract was deployed with. The page checks it against the ledger before keeping it, encrypted, in this browser.

![The administrator imports the secret](screenshots/03-admin-import-secret.png)

**Registering a clinic,** while the proof is being made. The choice of prover is above: the device by default, the wallet, or HRDF's proving service, with what each means for the private inputs.

![The administrator registers a clinic, proving](screenshots/04a-admin-proving.png)

**After registering the clinic and opening a study.** The time each stage took is shown. The clinic's name stays in this browser; the ledger keeps only a hash of its ID. The study and its rule are public.

![The administrator's clinics and studies](screenshots/04b-admin-clinic-and-study.png)

## Clinic

**Setting up:** the clinic chooses its site, and the browser makes its secret.

![The clinic sets up](screenshots/05-clinic-setup.png)

**Its ID, to give the administrator,** as a QR code and text. It isn't registered yet.

![The clinic's ID, not registered yet](screenshots/06-clinic-id-not-registered.png)

**The visit form,** in the order of the consultation: the patient's pseudonym from their card, the patient (nurse), triage, labs and the doctor's notes.

![The visit form](screenshots/07-clinic-visit-form.png)

**The review before recording:** every value with its unit, warnings for unusual values, and what becomes public: one salted commitment.

![The review of the visit](screenshots/08-clinic-review.png)

**Recorded, and the patient's copy as a QR code,** to scan face to face. A file is the other choice; Iagon is shown as not available yet. Below, the clinic's visits, kept encrypted in this browser.

![The visit recorded, and its copy as a QR code](screenshots/09-clinic-visit-copy-qr.png)

## Patient, on a phone

**The patient's card:** their pseudonym as a QR code, to show the clinic. No wallet is needed; the secret was made on this phone.

![The patient's card](screenshots/10-patient-card-phone.png)

**Scanning the visit's copy with the camera.** The camera is read in the page; nothing from it leaves the phone. (In the test, Chromium's simulated camera plays the code the clinic showed, so the view looks empty in the picture.)

![The patient scans the visit](screenshots/11-patient-scanning-phone.png)

**The visit received,** and found on the ledger.

![The visit received](screenshots/12-patient-visit-added-phone.png)

**Consenting to the study,** with the choice of who pays: HRDF is suggested.

![The patient consents](screenshots/13-patient-consent-phone.png)

**Answering a request:** the study asking, what the researcher learns (only yes or no), and who pays. Choosing "my own wallet" shows the warning that it links the patient's pseudonyms across studies.

![The patient answers, choosing who pays](screenshots/14-patient-answer-payers-phone.png)

**"The researcher pays":** the answer becomes a proof file, downloaded to give the researcher.

![The patient's proof file for the researcher](screenshots/15-patient-proof-file-phone.png)

## Patient, on a computer

The same patient, in the same browser profile, at desktop size: a patient can also use a computer, or a clinic's computer with the patient present. Nothing else changes: no wallet, and the secret and visits stay in that browser.

**The whole page after the flow:** the card, receiving a visit, the visit on the ledger, the consent given (with the choice of prover and of payer), and answering a researcher.

![The patient's page on a computer](screenshots/20-patient-computer.png)

**Answering a request on a computer:** the study asking and its rule, what the researcher learns, and who pays. With "my own wallet" chosen, the warning that it links the patient's pseudonyms across studies, and the wallet to connect.

![Answering a request on a computer](screenshots/21-patient-computer-answer.png)

## Researcher (FIU)

**A new request,** with its code as a QR code and text for the patient.

![The researcher's request](screenshots/16-researcher-request.png)

**The patient's proof file paid, and the answers:** each request's answer read from the ledger, with the participant's pseudonym for the study, and the totals.

![The researcher's answers](screenshots/17-researcher-answers.png)

## French, and night mode

**The patient's page in French.** The **[ FR ] / [ EN ]** switch changes every page, and the pick is kept.

![The patient's page in French](screenshots/18-patient-french-phone.png)

**Night mode,** from the light / night switch or the system's setting.

![The home page in night mode](screenshots/19-home-night-mode.png)
