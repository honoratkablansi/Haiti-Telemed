# The production page's user journey

How each person goes through the production page ([PREPROD_UI.md](PREPROD_UI.md)), screen by screen, from setting up to the researcher reading an answer. The flowchart shows the whole journey across the four parties; each numbered step is then shown with its screen.

**All the screenshots here are from a computer**, including the patient's: a patient can use a laptop or a computer as well as a phone, and goes through exactly the same steps. The patient's screens on a phone are in [SCREENSHOTS.md](SCREENSHOTS.md). The screens were taken from the built page on the local devnet, with real proofs; the wallet shown is the tests' stand-in for Lace. **Every value is synthetic.**

Every screen has the same frame, in the Metis design ([comparisons/METIS_DESIGN.md](comparisons/METIS_DESIGN.md)): a title bar that says where you are, a sidebar of the party's views, and a status bar with the network, the wallet and the party's vault. A view holds a form, ending with one main button (Ctrl+Enter, ⌘+Enter on a Mac), or a list; the detail panel beside it shows what happened: each stage with who did it and how long it took, what went public and what stayed here. Each party's recent actions are in its Activity view.

For the page's logic behind these screens (who proves, who pays, what the fee service checks), see the flowcharts in [PREPROD_UI_FLOW.md](PREPROD_UI_FLOW.md).

## Table of contents

- [The journey](#the-journey)
- [1. Opening the page](#1-opening-the-page)
- [2. The clinic sets up](#2-the-clinic-sets-up)
- [3. The administrator registers the clinic and opens a study](#3-the-administrator-registers-the-clinic-and-opens-a-study)
- [4. The patient's card](#4-the-patients-card)
- [5. The clinic records a visit](#5-the-clinic-records-a-visit)
- [6. The patient receives the visit and consents](#6-the-patient-receives-the-visit-and-consents)
- [7. The researcher asks](#7-the-researcher-asks)
- [8. The patient answers](#8-the-patient-answers)
- [9. The researcher reads the answers](#9-the-researcher-reads-the-answers)
- [What waits for the person, and for how long](#what-waits-for-the-person-and-for-how-long)

## The journey

Solid arrows are the next screen for the same person. Dashed arrows are what one person hands another, face to face or by file: none of it goes through the ledger.

```mermaid
flowchart TB
  subgraph A["Administrator (HRDF), computer, wallet"]
    A1["3a. Import the deployment secret"]
    A2["3b. Register the clinic by its ID<br/>proof, then the wallet pays"]
    A3["3c. Open a study: name and threshold"]
    A1 --> A2 --> A3
  end
  subgraph C["Clinic, computer, wallet"]
    C1["2a. Choose the site<br/>create the clinic's secret"]
    C2["2b. The clinic's ID<br/>not registered yet"]
    C3["5a. The visit form<br/>pseudonym from the patient's card"]
    C4["5b. Check: values, warnings,<br/>what becomes public"]
    C5["5c. Recorded: the patient's copy<br/>as a QR code, or a file"]
    C1 --> C2
    C2 -.->|"registered: the page sees it"| C3
    C3 --> C4 --> C5
  end
  subgraph P["Patient, computer or phone, no wallet"]
    P1["4. My card: my pseudonym<br/>for the clinic's ID"]
    P2["6a. Scan the copy with the camera<br/>or open the file"]
    P3["6b. My visits: on the ledger"]
    P4["6c. My consents: I agree<br/>who proves, who pays"]
    P5["8a. Enter the request code<br/>what the researcher learns, who pays"]
    P6["8b. Answered, HRDF paid"]
    P7["8c. Or: a proof file<br/>for the researcher to pay"]
    P1 --> P2 --> P3 --> P4 --> P5
    P5 --> P6
    P5 --> P7
  end
  subgraph R["Researcher (FIU), computer, wallet"]
    R1["7. New request:<br/>a code as a QR code and text"]
    R2["9. Pay the proof file<br/>read yes or no, and the totals"]
    R1 --> R2
  end
  Start(["1. Open the page<br/>choose who you are"]) --> A1 & C1 & P1 & R1

  C2 -.->|"clinic ID"| A2
  A3 -.->|"the study is public"| P4
  P1 -.->|"card, shown at the clinic"| C3
  C5 -.->|"visit copy, face to face"| P2
  R1 -.->|"request code"| P5
  P7 -.->|"proof file"| R2
  P6 -.->|"the answer on the ledger"| R2
```

## 1. Opening the page

The home page is the connect screen: one card with the project's name, what it does in one sentence and a row for each party, "Connect as …" with what that party does, then the reminder that the data must be synthetic. Beside it are the public ledger at a glance, and the network and the contract. It also shows whether this browser can keep secrets: each party's secret is made and kept in their own browser, encrypted.

![The home page](screenshots/01-home.png)

The administrator, the clinic and the researcher connect their wallet, which pays their fees and gives the page the network's addresses. The patient needs none.

![The home page with a wallet connected](screenshots/02-home-wallet-connected.png)

## 2. The clinic sets up

**2a.** The clinic chooses its site; the browser makes the clinic's secret and keeps it.

![The clinic sets up](screenshots/05-clinic-setup.png)

**2b.** The clinic's ID, computed from its secret, as a QR code and text: the clinic gives it to the administrator. The page shows it isn't registered yet, and notices on its own once it is.

![The clinic's ID, not registered yet](screenshots/06-clinic-id-not-registered.png)

## 3. The administrator registers the clinic and opens a study

**3a.** The administrator imports the secret the contract was deployed with, once. The page checks it against the ledger before keeping it.

![The administrator imports the secret](screenshots/03-admin-import-secret.png)

**3b.** Registering the clinic by its ID, in the Clinics view. The panel shows each stage while the proof is made and the wallet pays; the form holds the choice of who makes the proof.

![The administrator registers a clinic](screenshots/04a-admin-proving.png)

**3c.** After registering the clinic and opening the study "FIU diabetes 2026" (glucose at or above 150 mg/dL), in the Studies view. The panel says how long the proof, the payment and the ledger took, and what went public.

![The administrator's clinics and studies](screenshots/04b-admin-clinic-and-study.png)

## 4. The patient's card

The first time the patient opens their page, their browser makes their secret. Their card is their pseudonym for visits at one clinic: the patient enters or scans the ID the clinic shows on its page, and the card shows the pseudonym for it, as a QR code and text. It doesn't reveal their name or their secret, and each clinic gets a different one, so clinics can't link the patient's visits.

![The patient's card on a computer](screenshots/20-patient-computer-card.png)

## 5. The clinic records a visit

**5a.** The visit form, in the order of the consultation, in sections that fold: the patient (nurse) with the pseudonym from their card, triage, labs and the doctor's notes. Each section says whether it is done or has fields to correct, and each problem is shown on its field.

![The visit form](screenshots/07-clinic-visit-form.png)

**5b.** The review, in the panel beside the form once the visit is checked: every value with its unit, warnings for unusual values (the clinic can still record them), and what becomes public: one salted commitment.

![The review of the visit](screenshots/08-clinic-review.png)

**5c.** Recorded. The panel shows what went public (one salted commitment) and what stayed here, then the patient's copy as a QR code to scan face to face; a file is the other choice, and Iagon is shown as not available yet. The full record stays in the clinic's browser, encrypted, and the visit waits in To give until the clinic ticks that the patient has their copy.

![The visit recorded, and its copy as a QR code](screenshots/09-clinic-visit-copy-qr.png)

## 6. The patient receives the visit and consents

**6a.** In the Visits view, the patient scans the clinic's QR code with the computer's webcam (or a phone's camera), or opens the file. The camera is read in the page: nothing from it leaves the device. Here the webcam read the code at once: the page says the visit was added. (The camera's view while scanning is shown on a phone in [SCREENSHOTS.md](SCREENSHOTS.md).)

![The visit read by the webcam](screenshots/21-patient-computer-scanning.png)

**6b.** The visit is kept on this device and found on the ledger. A copy made for another patient would be refused.

![The visit received](screenshots/22-patient-computer-visit-added.png)

**6c.** In the Consents view, the patient consents to the study. They choose who makes the proof (their device by default) and who pays: HRDF is suggested, so nothing links their actions. On a phone, the stages slide up from the bottom while the proof is made ([SCREENSHOTS.md](SCREENSHOTS.md)).

![The patient consents](screenshots/23-patient-computer-consent.png)

## 7. The researcher asks

The researcher chooses the study and creates a request: its code, as a QR code and text in the panel, goes to one patient. Its secret stays in the researcher's browser; only a hash of it goes on the ledger with the answer.

![The researcher's request](screenshots/16-researcher-request.png)

## 8. The patient answers

**8a.** In the Requests view, the patient enters (or scans) the request code. The page shows the study asking, what the researcher learns (only yes or no), and who can pay. Choosing their own wallet brings the warning that it links their pseudonyms across studies.

![The patient enters a request and chooses who pays](screenshots/24-patient-computer-answer-payers.png)

**8b.** Answered, with HRDF paying: the answer is on the ledger.

![The patient's answer, paid by HRDF](screenshots/25-patient-computer-answered.png)

**8c.** Or, with "the researcher pays": the answer becomes a proof file, downloaded to give the researcher, who pays for it.

![The patient's proof file](screenshots/26-patient-computer-proof-file.png)

## 9. The researcher reads the answers

In the Proof files view, the researcher opens the patient's proof file: the page checks it holds exactly one answer for this contract before the wallet pays. The Answers view then reads each request's answer from the ledger, with the participant's pseudonym for the study, and the totals. Here two patients answered twice each: one meets the rule, one doesn't.

![The researcher's answers](screenshots/17-researcher-answers.png)

## What waits for the person, and for how long

Measured on the local devnet with this laptop ([PREPROD_UI.md](PREPROD_UI.md), steps 3 and 7):

| Step | Waits for | With HRDF's proving service | On the device |
| --- | --- | --- | --- |
| 3b, 3c, 6c | A small proof, then the payment | About 30 s | About 3 minutes |
| 5c, 8b | A large proof, then the payment | About 50 s | About 9 minutes |
| 8c | A large proof only: the researcher pays later | About 25 s | About 9 minutes |
| 9 | The payment, for each proof file | About 25 s | |

While it waits, the page shows which stage it is at, and how long it has taken so far: building the call, making the proof, paying, waiting for the ledger. If the payment fails, the proof is kept: "Retry" in the recent activity pays it again without proving again.
