# The production web page on Preprod

The design of the web page that runs on **Midnight Preprod**, built on the `preprod-ui` branch. It replaces the demo's backend, which holds every party's secret and pays every fee, with pages that run in **each party's own browser**.

**Preprod is a public test network.** "Production" here means production-grade software running on Preprod. The data must stay **synthetic** until FIU's ethics approval and a data-protection review, and everything written to Preprod stays public.

Flowcharts of these parts and flows are in [PREPROD_UI_FLOW.md](PREPROD_UI_FLOW.md), screenshots of every page in [SCREENSHOTS.md](SCREENSHOTS.md), the user journey, screen by screen, in [UX_FLOW.md](UX_FLOW.md), and the page's redesign as a web app in [PREPROD_WEB_APP_DESIGN.md](PREPROD_WEB_APP_DESIGN.md).

## Table of contents

- [Decisions](#decisions)
- [How one action is processed](#how-one-action-is-processed)
- [Who proves](#who-proves)
- [Who pays the patient's fees](#who-pays-the-patients-fees)
- [How the patient gets their visit copy](#how-the-patient-gets-their-visit-copy)
- [Each party's setup](#each-partys-setup)
- [What the production build removes](#what-the-production-build-removes)
- [Build settings](#build-settings)
- [To verify while building](#to-verify-while-building)
- [Suggested steps](#suggested-steps)
- [Progress](#progress)

## Decisions

| Question | Decision |
| --- | --- |
| Where do proofs run? | **On the device, by default**, in the page itself. The wallet and an HRDF service are options |
| Who pays the patient's fees? | **The patient chooses, for each action**, from the options HRDF enables: HRDF, the researcher, or their own wallet |
| How does the researcher read the ledger? | **Through their own wallet**, which also gives the page its network addresses and can pay for answers |
| How does the patient get their visit copy? | **QR code by default.** A file and Iagon are options |

These choices follow your dokimasia project, which already lets the user choose who proves and who pays, and was tested on a devnet with real proofs (`dokimasia/doc/testnet.md`, "Admission proofs").

## How one action is processed

A patient answering a researcher's request, with the default choices:

```mermaid
flowchart LR
  subgraph Device["The patient's browser"]
    S["Secret and visit copy<br/>encrypted in browser storage"]
    C["The contract's code<br/>builds the call"]
    P["Proof made on the device<br/>WASM prover in a background worker"]
    S --> C --> P
  end
  subgraph Pay["Fee: the patient's choice"]
    H["HRDF fee service"]
    R["The researcher's wallet<br/>via a proof file"]
    W["The patient's own wallet"]
  end
  P -->|"proven, unpaid transaction"| H & R & W
  H & R & W -->|"pays the fee in DUST, submits"| N["Preprod node"]
  N --> I["Indexer"]
  I -->|"the researcher's wallet<br/>gives the page the address"| RP["Researcher's page<br/>reads yes or no"]
```

1. **The patient's page** holds their secret and visit copy in the browser, encrypted, and never sends them anywhere.
2. **The contract's code runs in the page** and builds the call from the contract's state, read from the ledger.
3. **The proof** is made on the device by default (see [Who proves](#who-proves)).
4. **The fee** is paid by whoever the patient chose (see [Who pays](#who-pays-the-patients-fees)). The payer sees only the proven transaction, which becomes public anyway once submitted.
5. **The transaction** reaches a Preprod node, and the researcher's page reads the answer through the indexer.

## Who proves

| Option | How | For | Against |
| --- | --- | --- | --- |
| **On the device** (default) | The page proves itself, with the WASM prover in a background worker | The private inputs never leave the device; no service to trust or run | The page downloads the proving keys (about 10 MB each for recording a visit and answering a request, under 3 MB for the others). Speed on a basic tablet or phone is unknown: to measure in Aquin |
| **The wallet** | The wallet extension proves | The person's own software | The person needs a wallet extension that can prove |
| **HRDF's proving service** | A service at the hub hospital proves | Works on any phone | The service **sees the private inputs**: the patient's secret and the visit's values. A fallback only, and HRDF must say so to patients |

The administrator decides which options the page offers. The page shows only those, and "on the device" is selected by default.

## Who pays the patient's fees

The administrator and the clinics are institutions: they pay their own fees from their own wallets. The patient chooses for each action, from the options HRDF enables:

| Option | For a consent | For an answer | Privacy | Practical |
| --- | --- | --- | --- | --- |
| **HRDF pays** | Yes | Yes | Good: one sponsor wallet pays for everyone, so no wallet links a patient's actions | HRDF runs a **fee service**, a small server with HRDF's wallet that pays and submits proven transactions. It never sees secrets, but sees the time and network address of each request. It needs a spending limit, so it can't be drained |
| **The researcher pays** | No: a consent has no researcher | Yes | Good: the researcher's wallet pays for many patients | The patient's page gives a **proof file** (the proven, unpaid transaction, about 5 KB: too large for one QR code). The researcher's page loads it, checks it's an answer on this contract, pays and submits |
| **The patient's own wallet** | Yes | Yes | **Weak**: the wallet's address is public and the same for every transaction, so it **links the patient's pseudonyms across studies**. The page must say so before the patient chooses it | The patient needs a funded wallet extension, which most won't have |

The page should suggest **HRDF pays**: it keeps the patient's pseudonyms unlinked, and patients need no wallet. This is security review finding 3 ([SECURITY_REVIEW.md](SECURITY_REVIEW.md)).

## How the patient gets their visit copy

After recording a visit, the clinic hands the patient their copy: the visit and its salt. Without it, the patient can't prove anything about the visit.

| Option | How | Notes |
| --- | --- | --- |
| **QR code** (default) | The clinic's screen shows the copy as a QR code; the patient's page scans it with the phone's camera | Checked: a real visit copy is 850 bytes, a 109 × 109 QR code (version 23 of 40, error correction M), and a QR reader (`zbarimg`) decodes it exactly. With both doctor's notes at their 500-character maximum, it stays under the limit. The code shows the visit in plain form on the clinic's screen: scan it face to face, never photograph or print it |
| **File** | The clinic's page offers the copy as a file; the patient opens it on their page | For a patient who can't scan. The file is sensitive: the patient keeps it like a medical record |
| **Iagon** | The clinic stores the copy encrypted on Iagon; the patient gets a reference and a key, by QR code | Needs the Iagon integration. The demo's `RecordStore` interface (`backend/src/storage/store.ts`) is where an Iagon client would plug in |

## Each party's setup

| Party | Device | Wallet | Secret kept in | Pays |
| --- | --- | --- | --- | --- |
| Administrator (HRDF) | Computer | Yes, funded with tNIGHT | The administrator's vault in the browser, locked with its passphrase | Its own fees |
| Clinic | Tablet or computer at the clinic | Yes, funded | The clinic's vault, with the encrypted records | Its own fees |
| Patient | Phone, or a clinic tablet with the patient present | No, unless they choose to pay themselves | The patient's vault, with its own passphrase: on a shared tablet the clinic's vault stays locked to them, and theirs to the clinic | Their choice (see above) |
| Researcher | Computer | **Yes**: it gives the page its network addresses, opens requests, and can pay for answers | The researcher's vault, with its secret and the request secrets | Opening its requests, and answers if patients choose them |

The contract is deployed **once**, by a script, with a funded wallet (as in `doc/PREPROD.md`), not from the page. Its address is fixed in the build.

## What the production build removes

| Removed | Why |
| --- | --- |
| The demo backend that holds every party's secret, and its session file | In production each secret stays on its owner's device |
| The simulator mode | It makes no proofs |
| The guided demo | It acts as every party at once |
| "Use the card of" a demo patient, and "Fill with an example visit" | Demo helpers |
| The clinic's and researcher's columns in the public view | They show what only those parties know |

What stays: each party's page, the public view of the ledger, English and French, and the light and night modes.

## Build settings

Fixed when the page is built, in environment variables, as vespers does:

| Setting | Meaning |
| --- | --- |
| `VITE_CONTRACT_ADDRESS` | The contract on Preprod |
| `VITE_NETWORK_ID` | `preprod` |
| `VITE_PROVERS` | Which proving options to offer: `device`, `wallet`, `service` |
| `VITE_PAYERS` | Which fee options to offer patients: `hrdf`, `researcher`, `own` |
| `VITE_HRDF_SERVICE` | The address of HRDF's fee and proving service |

The service's address is fixed in the build, so a changed setting can hide or show an option but can't send a patient's transaction elsewhere.

## To verify while building

These came from how vespers and dokimasia work. What has been checked in this project so far, on the local devnet:

| To verify | State |
| --- | --- |
| **Building a call without a wallet** | **Confirmed** (step 2). The contract never uses the caller's coin keys, so the page builds every call from the contract's state with empty keys, and the patient's page works with no wallet at all |
| **Paying for a transaction proven elsewhere** | **Confirmed on the devnet** with the stand-in wallet (steps 2, 4 and 5): a transaction proven in the page, then paid by a wallet, by HRDF's service, or by the researcher from a proof file, about 20 s to pay and submit. **Still to check with Lace on Preprod** |
| **Proving on a basic tablet or phone** | **Measured on a laptop only** (steps 2 and 3): 146 s for a small circuit, 529 s for recording a visit. **Still to measure on the devices used in Aquin**, with memory use |
| **Scanning QR codes in the browser** | **Works in Chromium** with a simulated camera (step 4), and a visit copy at its largest fits one QR code. **Still to check on the phones used in Aquin**, with a real camera |

## Suggested steps

1. **Browser foundations:** wallet connection through the DApp Connector, the Preprod build settings, secrets and records in browser storage.
2. **Proving on the device,** with the wallet and the HRDF service as options.
3. **The administrator's and the clinic's pages** on their own wallets, with the visit copy as a QR code, a file, or Iagon later.
4. **The patient's page** without a wallet, with the choice of payer.
5. **The researcher's page** on their wallet, including paying for a patient's proof file.
6. **HRDF's fee service,** with its spending limit.
7. **Deployment on Preprod and an end-to-end check,** with measured timings on the target devices.

## Progress

Each step has an issue in the "Preprod UI" milestones, with the problems met and how they were fixed. How to build and test the page is in the README, under "The production page on Preprod".

| Step | Issue | State |
| --- | --- | --- |
| Flowcharts | #24 | Done: [PREPROD_UI_FLOW.md](PREPROD_UI_FLOW.md) |
| 1. Browser foundations | #25 | Done (see below) |
| 2. Proving | #26 | Done (see below) |
| 3. Administrator and clinic | #27 | Done (see below) |
| 4. Patient | #28 | Done (see below) |
| 5. Researcher | #29 | Done (see below) |
| 6. HRDF's fee service | #30 | Done: [HRDF_SERVICE.md](HRDF_SERVICE.md). Running it on Preprod needs the credentials (#12) |
| 7. Deployment and end-to-end check | #31 | Done on the devnet: [PREPROD_DEPLOY.md](PREPROD_DEPLOY.md). Running on Preprod needs the credentials (#12) |

### Where it stands

**All three milestones are done** ("Preprod UI 1: browser foundations", #24 to #26; "Preprod UI 2: party pages", #27 to #29; "Preprod UI 3: services and launch", #30 and #31), merged into the `preprod-ui` branch. The whole flow passes end to end on the local devnet, and the Preprod steps are written down ([PREPROD_DEPLOY.md](PREPROD_DEPLOY.md)). Running it on Preprod itself needs the credentials (#12).

**Tests**, on 2 November 2026:
- `npm run check`: 44 contract, 89 backend and 109 UI tests pass;
- `npm run test:browser:devnet`: 18 of 18 browser tests pass on a freshly deployed devnet contract, including the end-to-end run (step 7). They run the built page in Chromium with real proofs, in English and French. The device-timing test runs only with `MEASURE=1`, and the fixture capture only with `CAPTURE=1`; both passed when run.

**The web-app redesign** ("Web app redesign" milestone, #32 to #38, on the `prepod-ui-web-app` branch) changed how every page looks and is laid out, not what it does. Each page puts what the person fills in on the left and what happened on the right: each stage with who did it and how long it took, what went public and what stayed private, and the party's recent activity, with Retry for a failed payment. On a phone the patient's stages slide up from the bottom during a proof. The design, its progress and its tests are in [PREPROD_WEB_APP_DESIGN.md](PREPROD_WEB_APP_DESIGN.md). After it, on 3 November 2026: `npm run check` passes 44 contract, 89 backend and 152 UI tests. The browser tests on a fresh devnet contract, now including accessibility checks on every page, passed 31, with 2 opt-in tests skipped. The researcher's test stalled once and passed when run again (#39).

**Role access** ("Role access" milestone, #51 to #58, on the same branch): each party sees and reaches only its own information. Researchers are approved by the administrator, as clinics are registered, and a patient can only answer a request an approved researcher opened on the ledger (#51, #52). Each role has its own vault, locked with its own passphrase (#54). The home page is the connect screen: a person connects as one role, and only that role's page opens in the tab until they disconnect (#55). The wallet stays optional for the patient. How it works: [PREPROD_WEB_APP_DESIGN.md](PREPROD_WEB_APP_DESIGN.md), "Role access". The page also took a denser, greyscale look after Token Terminal (#58). After it, on 9 November 2026: `npm run check` passes 66 contract, 92 backend and 170 UI tests; the browser tests on a fresh devnet contract passed 32, with 2 opt-in tests skipped, each party in its own browser with its own vault, and the end-to-end privacy check found neither the researcher's secret nor its ID on-chain; `npm run e2e --workspace backend` passed every step and privacy check on the devnet.

**What each page does:**

| Page | Does |
| --- | --- |
| Administrator | Imports the deployment secret after checking it against the ledger, registers clinics, approves researchers and opens studies, paid by its own wallet |
| Clinic | Makes its secret in the browser and shows its ID. Records visits with the demo's checks, paid by its own wallet. Hands the patient their copy as a QR code by default or a file; Iagon is shown as not available yet |
| Patient, with no wallet | Receives visits by camera or by file, consents and withdraws, and answers requests, choosing who pays: HRDF (suggested), the researcher through a proof file, or their own wallet, after a warning that it links their pseudonyms |
| Researcher | Makes its secret in the browser and shows its ID for HRDF to approve. Once approved, opens requests on the ledger, paid by its own wallet, reads the answers and totals through their wallet, and pays for a patient's proof file only after checking that it holds exactly one answer for this contract. A file that isn't an answer is refused before the wallet is asked anything |
| HRDF's service | Built in steps 4 and 6 ([HRDF_SERVICE.md](HRDF_SERVICE.md)). It pays only for a patient's action on this contract, up to a daily limit, and passes the patient's ledger reads and proving requests on. Every refusal is tested on real transactions |

**Problems worth knowing about.** The details are on each step's issue.
- **Proving on the device is slow.** Recording a visit took 529 s on the device, almost 9 minutes, against 36 s with the proving service. The device is still the default, as decided. On phones, most people will probably need HRDF's proving service to record visits and answer requests.
- **A page left open didn't see the other parties' actions.** Found by step 5's test, in the patient's page from step 4: a study opened after the page loaded never appeared. Every page now reads the ledger again every 15 seconds and when its tab regains focus.
- **A broken test was merged.** At the end of step 5, a commit was merged and pushed with one failing unit test. The test was the demo's, comparing a form dated today against a fixed date, and it had started failing at midnight. The command that merged hid the check's failure. The test was fixed within about 10 minutes, and changes are now merged only once the check itself has passed.

**Still to do:**
- **Preprod itself:** a Blockfrost project ID, funded wallets for the deployment, HRDF and each party, and Lace (#12). Then the steps in [PREPROD_DEPLOY.md](PREPROD_DEPLOY.md).
- **On the devices used in Aquin:** how long proving takes and how much memory it uses, and scanning with a real camera (see "To verify while building").

### Step 1: browser foundations

| Part | Where | What it does |
| --- | --- | --- |
| Production build | `ui/prod/index.html`, `ui/vite.prod.config.ts`, `ui/src/prod/` | A separate page, built into `ui/dist-prod/`. It shares the styles and the language and light / night switches with the demo, but none of the demo's pages, text or backend calls: a browser test checks the built files for them |
| Build settings | `ui/src/prod/settings.ts`, `ui/.env.example` | Checks the five settings when the page loads, and names every wrong one. HRDF's service must use HTTPS, except on the same computer |
| Wallet connection | `ui/src/prod/wallet.ts` | Finds the wallets in `window.midnight`, connects on the page's network, and refuses a wallet on another network or with another DApp Connector version. It reads the wallet's addresses and the network's addresses (indexer, node) |
| Browser vault | `ui/src/prod/vault.ts`, `components/RoleGate.tsx` | One vault per role (administrator, clinic, patient, researcher), locked with its own passphrase (#54). The role's AES-GCM key is derived from the passphrase with PBKDF2 (SHA-256, 600 000 iterations, a random salt per role) as non-extractable; only the salt and a check value are stored, never the key. Each entry is encrypted under its role's key with its name bound to it, so a role's passphrase opens no other role's entries. A party's page shows only once its vault is unlocked; locking forgets the key. An encrypted backup file can be downloaded and restored; a forgotten passphrase without a backup means starting again. Entries from before role vaults move into the role's vault when it is created. Byte arrays and big integers are kept as such |
| Stand-in wallet | `backend/src/standin/wallet.ts`, `ui/e2e/standin.ts` | Answers the DApp Connector calls from a wallet run with the wallet SDK. Offline it derives its addresses; live it syncs with the devnet, reports balances, and balances and submits transactions |
| Browser tests | `ui/e2e/`, `ui/playwright.config.ts` | Playwright 1.59.1 with Chromium. On NixOS, `nix-shell` provides the matching browsers |

Checked in a real browser: the vault keeps no plaintext and stores no key, and a role's vault opens only with its own passphrase, not with a wrong one or another role's; the page connects the stand-in wallet, and says when the connection is declined, or the wallet is on another network or another version. On the devnet, the live stand-in reports a DUST balance, and the page reads the ledger directly from the indexer the wallet gives it.

### Step 2: proving

| Part | Where | What it does |
| --- | --- | --- |
| Reading the contract | `ui/src/prod/chain/indexer.ts` | One GraphQL query by plain fetch: the contract's state, the zswap state and the ledger parameters, and the public ledger |
| Building a call | `ui/src/prod/chain/call.ts` | Runs the circuit in the page against the current state, with the party's private state and no wallet. A call the contract would refuse fails here, with the contract's reason, before anything is sent |
| Provers | `ui/src/prod/chain/provers.ts`, `prove-worker.ts` | The device (zkir-v2 WASM in a worker), the wallet (the DApp Connector's proving provider) and a proof server, all as one ProvingProvider. `ProverChoice.tsx` offers only the build's options, the device by default, and says that the service sees the private inputs |
| The wallet pays | `ui/src/prod/chain/pay.ts` | Balances, binds and submits the proven transaction through the DApp Connector |
| Circuits' files | `ui/scripts/zk-assets.mjs` | Copies each circuit's keys and compiled circuit into `ui/prod/public/zk/`, and the public parameters for the circuits' sizes (2^13 and 2^15), 38 MB in all |
| Test contract | `npm run devnet:contract -w backend` | Deploys a fresh contract on the devnet for the browser tests, with the production deployment script (`backend/src/deploy.ts`, step 7) |

Checked on the devnet in Chromium, for each prover: the page built `createStudy` as the administrator, proved it, the stand-in wallet paid and submitted it, and the new study appeared on the ledger. A call with the wrong secret was refused before the wallet was asked for anything.

**Measured** on this laptop (local devnet, 1 November 2026), for `createStudy`, one of the small circuits (2^13):

| Prover | Build | Prove | Pay and submit | In a block |
| --- | --- | --- | --- | --- |
| The device (WASM, browser worker) | 0.9 s | **146 s** | 23 s | 1.3 s |
| The wallet (the stand-in proves with the same WASM, in Node) | 1.0 s | **154 s** | 18 s | 1.3 s |
| A proof server (native, the devnet's) | 1.1 s | 7 s | 23 s | 1.3 s |

**This puts the "on the device" default in question.** The published WASM prover is single-threaded and about 20 times slower than the native proof server, as dokimasia found (8 to 9 minutes for its admission proof). Recording a visit and answering a request use the large circuits (2^15), about four times the work: roughly 10 minutes on this laptop, and more on a phone. Step 3 measured `recordVisit` on the device, from the built page: **529 s, almost 9 minutes**, against 36 s on the proof server. The device stays the default as decided, but HRDF should expect most people to need the proving service for recording visits and answering requests, at least on phones.

### Step 3: the administrator's and the clinic's pages

The page now has an address per party (`#/admin`, `#/clinic`, …), and every action goes through one runner (`ui/src/prod/action.ts`): build, prove, pay with the person's wallet, then wait until the ledger shows it, with each stage on screen.

| Page | What it does |
| --- | --- |
| Administrator (`pages/AdminPage.tsx`) | Imports the secret the contract was deployed with, and checks it against the ledger before keeping it in the vault. Registers a clinic by its ID and opens a study with its threshold. Names stay in the browser: the ledger keeps only a hash of each clinic ID, in a tree that doesn't list them (step 7 checked that the ID itself is in no transaction and not in the public state) |
| Clinic (`pages/ClinicPage.tsx`) | Makes the clinic's secret in the browser and shows its ID as a QR code and text for the administrator. Once registered, the visit form (the demo's checks and warnings, `components/VisitForm.tsx`), a review, then recording. Each visit is kept in the vault, encrypted |
| Visit copy (`components/VisitCopyPanel.tsx`, `visitCopy.ts`) | The clinic's bundle as one JSON text: a QR code by default, a file, or Iagon, shown as "not available yet". With both doctor's notes at their 500-character maximum it still fits one QR code |

Checked on the devnet in Chromium, from the built page, with the administrator in English and the clinic in French, each in its own browser profile:
- a wrong administrator secret is refused, and the right one is kept;
- a clinic is registered (proved on the device: 153 s);
- a study is opened, and the same study again is refused;
- the clinic records a visit (proved by the proof server: 36 s);
- the QR code, read from a screenshot, gives back the exact copy, and so does the downloaded file;
- after a reload, the clinic's identity and visits come back from the vault.

### Step 4: the patient's page

The patient needs no wallet. Their secret is made in the browser the first time the page opens, and their visit copies are kept in its vault.

| Part | Where | What it does |
| --- | --- | --- |
| The patient's page | `ui/src/prod/pages/PatientPage.tsx` | Their card (the pseudonym for the clinic whose ID is entered or scanned, as a QR code), receiving a visit (camera or file; a copy for another patient is refused), their visits with whether each is on the ledger, consenting and withdrawing per study, and answering a request code (typed or scanned), choosing the visit the first time (later answers for the study use the same visit) |
| Camera | `ui/src/prod/components/QrScanner.tsx` | The back camera, read frame by frame with jsQR in the page. Nothing from the camera leaves the device |
| Who pays | `ui/src/prod/PayerChoice.tsx`, `action.ts` | Only the build's `VITE_PAYERS`, HRDF suggested. The researcher is offered for answers only. "My own wallet" shows the warning that it links the patient's pseudonyms, and asks for the wallet |
| HRDF pays | `ui/src/prod/chain/hrdf.ts` | Sends the proven transaction to HRDF's service |
| The researcher pays | `ui/src/prod/proofFile.ts` | The answer is downloaded as a proof file, for the researcher's page (step 5) |
| HRDF's service | `backend/src/hrdf/`, `npm run hrdf -w backend` | Pays for a patient's transaction with HRDF's wallet, only if it is a single call to `grantConsent`, `revokeConsent` or `proveEligibility` on this contract. It passes the page's one indexer query on, for this contract only, so a patient without a wallet can read the ledger (on Preprod the indexer needs a key that can't be in a public page). It passes proving requests on to its proof server. It answers only the page's origins. The spending limit is step 6 |

Checked on the devnet in Chromium, from the built page, with the patient in French:
- with no wallet, the patient's secret and card are made, and the ledger is read through HRDF's service;
- the clinic's QR code is scanned **with the camera** (Chromium's fake camera, playing the code the clinic showed), and the visit is shown as on the ledger;
- consenting, paid by HRDF;
- an answer paid by HRDF: the ledger shows it as eligible, for that study;
- an answer paid by the researcher: the proof file is downloaded, nothing is on the ledger yet, and once a wallet pays the file, the answer is;
- HRDF's service refuses to pay for an administrator's `createStudy`;
- withdrawing, paid by the patient's own wallet, after the warning;
- after withdrawing, an answer is refused before anything is sent.

### Step 5: the researcher's page

The researcher connects their wallet; the page reads the ledger through it.

| Part | Where | What it does |
| --- | --- | --- |
| Requests | `ui/src/prod/pages/ResearcherPage.tsx` | The researcher's secret, made in the browser; its ID, as a QR code and text, for HRDF to approve (#52). Once approved, a new request for a chosen study: a random request secret, kept in the vault, opened on the ledger (`openRequest`: only its key is public, and not which researcher opened it), then its code (`tsr1.<study>.<secret>`) as a QR code and text for the patient. A request whose opening failed shows "not opened" and can be opened again |
| Answers | same | Each request with its answer from the ledger: waiting, yes or no, and the participant's pseudonym for that study. An answer stored under the request but for another study is shown as such. Totals per study: yes, no, waiting, distinct participants |
| Paying for a proof file | same, with `backend/src/hrdf/refuse.ts` | The file is checked before anything is paid: a proof file, for this network and contract, holding exactly one `proveEligibility` call on this contract and nothing else (the same check as HRDF's service). Then the wallet pays and submits it, and the page waits for the answer on the ledger |

Every page now reads the ledger again every 15 seconds and when its tab regains focus, so a page left open sees what the other parties did.

Checked on the devnet in Chromium, from the built page, with the researcher in French:
- a request's code, read from its QR code, is the code shown as text;
- the request shows as waiting;
- three files are refused, and the wallet is asked for nothing: text that isn't a proof file, a proof for another contract, and a proven administrator's call (`createStudy`) put in a proof file;
- the patient's real proof file is paid by the researcher's wallet, and its answer appears: yes, with "1 yes, 0 no, 0 waiting, 1 distinct participants";
- a second request, answered and paid by HRDF: "2 yes, …, 1 distinct participants", since the same patient has the same pseudonym in a study.

### Step 6: HRDF's service

Its first part came with step 4. Step 6 adds the rest; [HRDF_SERVICE.md](HRDF_SERVICE.md) describes it all, with how to run it on the devnet and on Preprod.

- **A daily limit** (`backend/src/hrdf/limit.ts`): at most `HRDF_DAILY_LIMIT` paid transactions per day (UTC, default 200), kept in a file across restarts. Past it, the service answers 429 with `Retry-After`, and the patient's page says: "HRDF has paid for all the patients' actions it can today. Try again tomorrow, or choose another payer."
- **Every refusal tested on real transactions** (`refuse.test.ts`): a real patient's consent is paid for, and a real administrator's call refused. Both were proven on the devnet and saved as fixtures by `ui/e2e/capture.spec.ts`. The ledger's API builds the other cases: another contract, shielded and unshielded coins, a rewards claim, a deployment, an empty intent, no intent, two transactions merged.
- **Its log never says who asked,** which a test checks; the limit's file holds only the day and a number.

### Step 7: deployment and the end-to-end check

- **Deploying the contract:** `npm run deploy -w backend` (`backend/src/deploy.ts`) deploys it on `MIDNIGHT_NETWORK` with a new administrator's secret. The secret goes to a file only its owner can read, outside the repository, and the page's settings for the contract to `ui/.env.production.local`. The browser tests deploy with the same script (`npm run devnet:contract`).
- **How to deploy and run on Preprod:** [PREPROD_DEPLOY.md](PREPROD_DEPLOY.md). It covers what's needed, the contract, HRDF's service, building and publishing the page, and setting up each party.
- **The end-to-end check** (`ui/e2e/end-to-end.spec.ts`), from the built page on the devnet, each party in its own browser profile:
  1. the administrator registers the clinic (proved on the device, the default) and opens a study;
  2. the clinic records a visit and shows its copy as a QR code;
  3. the patient scans it with the camera and consents, paid by HRDF;
  4. the administrator approves the researcher, who opens three requests on the ledger;
  5. the patient answers them, paid once by HRDF, once by the researcher (a proof file) and once by their own wallet;
  6. the researcher pays the file and reads "3 yes, 0 no, 0 waiting, 1 distinct participants".

**The privacy check.** The run's 7 transactions were read back from the indexer, as anyone can, together with the contract's public state: 78,463 bytes in all.
- They were searched for 9 secrets, each party's taken from its own browser's vault. **None was found:**
  - the administrator's, the clinic's and the patient's secrets;
  - the patient's visit pseudonym;
  - the visit's salt and record hash;
  - the three request secrets.
- As a control, the values that must be public were all found: the patient's pseudonym for the study, and the three request keys.
- **The clinic's ID is nowhere on-chain**, not even in its registration: the ledger keeps only a hash of it. So a visit or an answer can't be tied to a clinic.

**Timings** from that run (local devnet, this laptop, 2 November 2026), in seconds:

| Action | Prove | Pay and submit | On the ledger |
| --- | --- | --- | --- |
| Register a clinic, proved on the device | 151 | 21 | 2.3 |
| Open a study | 8 | 24 | 2.2 |
| Record a visit | 29 | 24 | 2.3 |
| Consent, HRDF pays | 8 | 24 | 2.3 |
| Answer, HRDF pays | 26 | 21 | 2.4 |
| Answer, the patient's own wallet pays | 24 | 24 | 2.4 |
| Answer, the researcher pays the proof file | (by the patient) | 23 | (included) |

Except the first, these were proved by the proving service. On the device, recording a visit took 529 s (step 3).
