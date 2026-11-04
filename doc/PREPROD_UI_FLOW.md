# Flowcharts of the production web page

Flowcharts of the web page that runs on **Midnight Preprod**, following the decisions in [PREPROD_UI.md](PREPROD_UI.md). Unlike the demo ([UI_FLOW.md](UI_FLOW.md)), there's no backend holding everyone's secrets: each party's page runs in their own browser. **All data stays synthetic** until FIU's ethics approval and a data-protection review.

## Table of contents

- [1. The parts and how they connect](#1-the-parts-and-how-they-connect)
- [2. One action: who proves, who pays](#2-one-action-who-proves-who-pays)
- [3. The administrator's page](#3-the-administrators-page)
- [4. The clinic's page and the visit copy](#4-the-clinics-page-and-the-visit-copy)
- [5. The patient's page](#5-the-patients-page)
- [6. The researcher's page](#6-the-researchers-page)
- [7. HRDF's fee service](#7-hrdfs-fee-service)

## 1. The parts and how they connect

Solid arrows are network requests; dashed arrows are things handed from one person to another, off-chain.

```mermaid
flowchart TB
  Site["Static website<br/>pages, proving keys, compiled circuits, public parameters"]

  subgraph AdminB["Administrator's browser"]
    AdminP["Administrator's page<br/>secret in the browser vault"]
    AdminW["Wallet extension<br/>pays, gives the network addresses"]
  end
  subgraph ClinicB["Clinic's browser"]
    ClinicP["Clinic's page<br/>secret, storage key, records in the vault"]
    ClinicW["Wallet extension"]
  end
  subgraph PatientB["Patient's browser"]
    PatientP["Patient's page<br/>secret and visit copies in the vault<br/>no wallet needed"]
  end
  subgraph ResearcherB["Researcher's browser"]
    ResearcherP["Researcher's page<br/>request secrets in the vault"]
    ResearcherW["Wallet extension"]
  end

  Fee["HRDF fee service<br/>HRDF's wallet, spending limit"]
  Node["Preprod node"]
  Indexer["Preprod indexer"]

  Site --> AdminP & ClinicP & PatientP & ResearcherP
  AdminP <--> AdminW
  ClinicP <--> ClinicW
  ResearcherP <--> ResearcherW
  AdminW & ClinicW & ResearcherW --> Node
  PatientP -->|"proven transaction, HRDF pays"| Fee --> Node
  Node --> Indexer
  Indexer --> AdminP & ClinicP & PatientP & ResearcherP

  ClinicP -.->|"clinic ID"| AdminP
  PatientP -.->|"card: pseudonym"| ClinicP
  ClinicP -.->|"visit copy: QR code, file, Iagon later"| PatientP
  ResearcherP -.->|"request code"| PatientP
  PatientP -.->|"proof file, the researcher pays"| ResearcherP
```

## 2. One action: who proves, who pays

Every action that writes to the ledger follows these stages. The proving and paying options shown are only those the build enables (`VITE_PROVERS`, `VITE_PAYERS`).

```mermaid
flowchart TB
  Start(["The person presses the action"]) --> Read["Read the contract's state<br/>from the indexer"]
  Read --> Build["Build the call in the page<br/>with the secret from the browser vault"]
  Build --> Check{"Would the contract accept it?"}
  Check -->|"no"| Refused["Refused, with the reason in the reader's language<br/>nothing is sent anywhere"]
  Check -->|"yes"| Prove{"Who proves?"}

  Prove -->|"the device, by default"| Device["WASM prover in a background worker<br/>inputs never leave the device"]
  Prove -->|"the wallet"| WalletP["The wallet extension proves"]
  Prove -->|"HRDF's service"| Service["HRDF's proof server<br/>sees the inputs: a fallback"]

  Device & WalletP & Service --> Proven["Proven, unpaid transaction"]
  Proven --> Pay{"Who pays?"}
  Pay -->|"the person's own wallet<br/>administrator, clinic, researcher, or a patient who chooses it"| Own["The wallet pays the fee and submits"]
  Pay -->|"HRDF, for a patient"| Hrdf["HRDF's fee service pays and submits"]
  Pay -->|"the researcher, for an answer"| File["The patient downloads a proof file<br/>the researcher's page pays and submits"]

  Own & Hrdf & File --> OnChain["Accepted in a block"]
  OnChain --> Report["Report: what happened,<br/>who knows what, what is public"]
```

## 3. The administrator's page

```mermaid
flowchart TB
  Start(["Open the administrator's page"]) --> Wallet{"Wallet connected<br/>on Preprod?"}
  Wallet -->|"no"| Connect["Connect the wallet<br/>the wallet asks for approval"] --> Wallet
  Wallet -->|"yes"| Secret{"Administrator's secret<br/>in the browser vault?"}
  Secret -->|"no"| Import["Import the administrator's secret<br/>the one the contract was deployed with"] --> Secret
  Secret -->|"yes"| Home["Clinics and studies"]

  Home --> Clinic["Register a clinic by its ID"]
  Home --> Study["Open a study: name and threshold"]
  Clinic & Study --> Action["One action:<br/>prove, the administrator's wallet pays"]
  Action --> Home
```

## 4. The clinic's page and the visit copy

```mermaid
flowchart TB
  Start(["Open the clinic's page"]) --> Wallet{"Wallet connected?"}
  Wallet -->|"no"| Connect["Connect the wallet"] --> Wallet
  Wallet -->|"yes"| Secret{"Clinic's secret in the vault?"}
  Secret -->|"no"| Create["Create the clinic's secret<br/>show its ID to give to the administrator"] --> Wait["Wait until the administrator registers it"]
  Wait --> Secret
  Secret -->|"yes"| Scan["Scan the patient's card: their pseudonym"]
  Scan --> Form["Enter the visit:<br/>patient, triage, labs, doctor"]
  Form --> Review["Check: values, warnings,<br/>what becomes public"]
  Review --> Record["Record: prove, the clinic's wallet pays<br/>the full record stays in the vault, encrypted"]
  Record --> Copy{"Hand the copy to the patient"}
  Copy -->|"default"| QR["QR code on the screen<br/>scanned face to face"]
  Copy -->|"option"| FileC["File for the patient"]
  Copy -->|"later"| Iagon["Iagon: not available yet"]
```

## 5. The patient's page

```mermaid
flowchart TB
  Start(["Open the patient's page"]) --> Secret{"Patient's secret in the vault?"}
  Secret -->|"no"| Create["Create it on this device"] --> Card
  Secret -->|"yes"| Card["My card: the clinic's ID,<br/>then the pseudonym for it as a QR code"]

  Card --> Receive["Receive a visit copy:<br/>scan its QR code or open its file"]
  Receive --> Visits["My visits"]

  Card --> Consent["My consents: agree or withdraw"]
  Card --> Answer["Answer a request:<br/>scan or paste its code, choose a visit"]

  Consent & Answer --> Prove["Prove on the device"]
  Prove --> Payer{"Who pays?"}
  Payer -->|"HRDF, suggested"| Hrdf["Send to HRDF's fee service"]
  Payer -->|"the researcher, answers only"| FileP["Download the proof file<br/>give it to the researcher"]
  Payer -->|"my own wallet"| Warn["Warning: the wallet links<br/>my pseudonyms across studies"] --> Own["My wallet pays and submits"]
  Hrdf & Own --> Done["Done: the report"]
  FileP --> Later["Done once the researcher pays"]
```

## 6. The researcher's page

```mermaid
flowchart TB
  Start(["Open the researcher's page"]) --> Wallet{"Wallet connected?"}
  Wallet -->|"no"| Connect["Connect the wallet<br/>it gives the page the network addresses"] --> Wallet
  Wallet -->|"yes"| Home["Studies, requests and answers"]

  Home --> New["New request: choose a study"]
  New --> Code["Request code as a QR code and text<br/>request secret kept in the vault"]
  Code -.->|"handed to the patient"| PatientSide["The patient answers"]

  Home --> Load["Pay for a patient's proof file"]
  Load --> Verify{"Exactly one answer<br/>on this contract, nothing else?"}
  Verify -->|"no"| Reject["Refused: not an answer for this study"]
  Verify -->|"yes"| PayIt["The wallet pays and submits"]

  PayIt & PatientSide --> Read["Read the answers from the ledger<br/>waiting, yes or no, totals"]
```

## 7. HRDF's fee service

```mermaid
flowchart TB
  Req(["A proven, unpaid transaction arrives"]) --> Parse{"Readable transaction?"}
  Parse -->|"no"| Bad["Refused: not a transaction"]
  Parse -->|"yes"| Shape{"Exactly one contract call,<br/>no coins, nothing else?"}
  Shape -->|"no"| NotOne["Refused: only a single call is paid for"]
  Shape -->|"yes"| Contract{"On this contract?"}
  Contract -->|"no"| Other["Refused: another contract"]
  Contract -->|"yes"| Circuit{"grantConsent, revokeConsent<br/>or proveEligibility?"}
  Circuit -->|"no"| NotPatient["Refused: not a patient's action"]
  Circuit -->|"yes"| Limit{"Under today's spending limit?"}
  Limit -->|"no"| Later["Refused: try again tomorrow,<br/>or choose another payer"]
  Limit -->|"yes"| Pay["HRDF's wallet pays the fee in DUST<br/>and submits"]
  Pay --> Reply["Reply with the transaction ID<br/>nothing about the sender is kept"]
```
