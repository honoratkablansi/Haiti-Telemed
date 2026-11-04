# The web page's flow

Flowcharts of the demo's web page: how its pages connect, the order in which the parties use them, and the screens and decisions within each page. For what each page is for and the rules they follow, see [PARTY_INTERFACES.md](PARTY_INTERFACES.md). For how the data moves underneath, see [DATA_FLOW.md](DATA_FLOW.md). **All data is synthetic.**

## Table of contents

- [1. Pages and navigation](#1-pages-and-navigation)
- [2. The flow across the parties](#2-the-flow-across-the-parties)
- [3. The administrator's page](#3-the-administrators-page)
- [4. The clinic's page](#4-the-clinics-page)
- [5. The patient's page](#5-the-patients-page)
- [6. The researcher's page](#6-the-researchers-page)
- [7. Waiting for a proof](#7-waiting-for-a-proof)

## 1. Pages and navigation

Every page has the same header: the name (a link home), the menu, and the **[ FR ] / [ EN ]** and light / night switches. The address after `#` selects the page, so the back and forward buttons and direct links work.

```mermaid
flowchart TB
  Home["Home: choose who you are<br/>#/"]
  Demo["Guided demo<br/>#/demo<br/>every step in order, synthetic visits"]
  Admin["Administrator<br/>#/admin"]
  Clinic["Clinic<br/>#/clinic"]
  Patient["Patient<br/>#/patient"]
  Researcher["Researcher<br/>#/researcher"]
  Public["Public view<br/>#/public<br/>what an attacker sees"]
  NotFound["Page not found<br/>any other address"]

  Home --> Demo & Admin & Clinic & Patient & Researcher & Public
  NotFound -->|"Back to the home page"| Home
```

The menu links every page to every other, and the current page is marked in it.

## 2. The flow across the parties

The order of a full run, across the pages. Each box is one action on one page. Dashed arrows are things handed over off-chain, from one party to another. The right column is what anyone can then read on the public ledger.

```mermaid
flowchart TB
  subgraph AdminPage["Administrator #/admin"]
    A1["Set up the demo"]
    A2["Register a clinic by its ID"]
    A3["Open a study: name and glucose threshold"]
  end
  subgraph ClinicPage["Clinic #/clinic"]
    C0["Show the clinic's full ID"]
    C1["Enter the patient's pseudonym"]
    C2["Enter the visit:<br/>patient, triage, labs, doctor"]
    C3["Check, then record"]
  end
  subgraph PatientPage["Patient #/patient"]
    P0["My card: the pseudonym for one clinic, as a QR code"]
    P1["My visits: the copy from the clinic"]
    P2["My consents: I agree"]
    P3["Paste the request code, choose a visit, answer"]
    P4["My consents: I withdraw"]
  end
  subgraph ResearcherPage["Researcher #/researcher"]
    R1["Create a request for a study"]
    R2["Read the answer: yes, no or waiting"]
  end
  subgraph Ledger["Public ledger, readable by anyone #/public"]
    L1["Clinic IDs"]
    L2["Studies and their rules"]
    L3["A salted commitment per visit"]
    L4["Consent pseudonyms"]
    L5["Request key, pseudonym, yes or no"]
  end

  A1 --> L1
  C0 -.->|"clinic ID, off-chain"| A2
  A2 --> L1
  A3 --> L2
  P0 -.->|"pseudonym, shown at the clinic"| C1
  C1 --> C2 --> C3
  C3 --> L3
  C3 -.->|"copy of the visit and its salt"| P1
  P2 --> L4
  R1 -.->|"request code, by QR or text"| P3
  P1 --> P3
  P3 --> L5
  L5 --> R2
  P4 --> L4
```

After the patient withdraws, the same flow is refused at the answer: nothing reaches the ledger, and the researcher keeps reading **waiting**.

## 3. The administrator's page

```mermaid
flowchart TB
  Start(["Open #/admin"]) --> SetUp{"Demo set up?"}
  SetUp -->|"no"| DoSetUp["Set up the demo:<br/>deploy, register the two demo clinics,<br/>open the FIU diabetes study"]
  DoSetUp --> Wait1["Waiting for the proofs<br/>about 2 minutes on a devnet"]
  Wait1 --> Register
  SetUp -->|"yes"| Register["Clinic register: name, ID, on the ledger"]

  Register --> ClinicForm["Register a clinic:<br/>name and clinic ID"]
  ClinicForm --> CheckClinic{"ID is 64 hexadecimal characters<br/>and a name is given?"}
  CheckClinic -->|"no"| ClinicError["Error on the field"] --> ClinicForm
  CheckClinic -->|"yes"| SendClinic["Register"]
  SendClinic --> Dup{"Already in the register?"}
  Dup -->|"yes"| DupError["Already registered."] --> ClinicForm
  Dup -->|"no"| ClinicDone["Report: the clinic's ID is public, not its name"]

  Register --> StudyForm["Open a study:<br/>name, glucose threshold"]
  StudyForm --> CheckStudy{"Name 1 to 32 bytes,<br/>threshold 1 to 65535?"}
  CheckStudy -->|"no"| StudyError["Error on the field"] --> StudyForm
  CheckStudy -->|"yes"| SendStudy["Open the study"]
  SendStudy --> Exists{"Study already exists?"}
  Exists -->|"yes"| Refused["Refused by the contract:<br/>study already exists"]
  Exists -->|"no"| StudyDone["Report: the study and its rule are public"]
```

## 4. The clinic's page

```mermaid
flowchart TB
  Start(["Open #/clinic"]) --> Choose["Choose the clinic:<br/>Aquin Community Hospital or Satellite clinic 1"]
  Choose --> Identity["Clinic ID, registered or not<br/>Show the full ID: QR code and text"]
  Identity --> Ready{"Demo set up?"}
  Ready -->|"no"| GoSetUp["Set it up first:<br/>links to the administrator and the guided demo"]
  Ready -->|"yes"| Form

  subgraph Form["New visit, in the order of the consultation"]
    F1["1. Patient: pseudonym<br/>(or: use the card of a demo patient)<br/>ID, age, sex, language, visit date"]
    F2["2. Triage: heart rate, oxygen, breathing,<br/>blood pressure, temperature, BMI"]
    F3["3. Labs: hematocrit, glucose, HDL, LDL,<br/>hemoglobin, creatinine"]
    F4["4. Doctor: ECG and otoscope notes"]
    F1 --> F2 --> F3 --> F4
  end
  Example["Fill with an example visit"] -.-> Form

  Form --> Check["Check the visit"]
  Check --> Valid{"Every field valid?<br/>units, decimals, limits"}
  Valid -->|"no"| Errors["N fields to correct,<br/>each error on its field"] --> Form
  Valid -->|"yes"| Review["Review: every value with its unit,<br/>warnings for unusual values,<br/>what becomes public"]
  Review -->|"Correct"| Form
  Review -->|"Record the visit"| Proof["Waiting for the proof"]
  Proof --> Backend{"Accepted by the backend?"}
  Backend -->|"a field is refused"| Errors
  Backend -->|"yes"| Done["Visit recorded: the report<br/>only a salted commitment is on-chain"]
  Done -->|"Enter another visit"| Form
  Done --> List["This clinic's visits:<br/>date, patient, values, commitment, on the ledger"]
```

## 5. The patient's page

The page is four independent sections, one task each, for the chosen synthetic patient.

```mermaid
flowchart TB
  Start(["Open #/patient"]) --> Who["Who are you?<br/>Patient SYN-0001 or SYN-0002"]
  Who --> Card & Visits & Consents & Answer

  Card["My card:<br/>the clinic, then the pseudonym for it<br/>as a QR code and text, Copy"]
  Visits["My visits:<br/>each visit's copy in plain words"]

  subgraph ConsentsBox["My consents: one card per study"]
    Consents["The study and its rule"] --> Given{"Consent given?"}
    Given -->|"no"| Give["What becomes public: a pseudonym<br/>for this study only<br/>I agree"]
    Given -->|"yes"| Withdraw["New requests will be refused,<br/>answers already given stay<br/>I withdraw"]
    Give --> WaitC["Waiting for the proof"] --> Consents
    Withdraw --> WaitC
  end

  subgraph AnswerBox["Answer a researcher"]
    Answer["Paste the request code"] --> IsCode{"Starts with tsr1.<br/>and well formed?"}
    IsCode -->|"no"| BadCode["This isn't a request code"] --> Answer
    IsCode -->|"yes"| Asked["The study asking,<br/>what the researcher learns: only yes or no"]
    Asked --> HasConsent{"Consent given<br/>for this study?"}
    HasConsent -->|"no"| Warn["Warning: the answer will be refused"]
    HasConsent -->|"yes"| Pick
    Warn --> Pick["Choose the visit to use<br/>if there is more than one"]
    Pick --> Send["Answer"] --> WaitA["Waiting for the proof"]
    WaitA --> Result{"Proof accepted?"}
    Result -->|"yes"| Yes["Result: the researcher reads yes or no"]
    Result -->|"no consent, already answered,<br/>or the visit doesn't match"| No["Result: refused, nothing on the ledger"]
  end
```

## 6. The researcher's page

```mermaid
flowchart TB
  Start(["Open #/researcher"]) --> NotLearned["What you don't learn: name, values,<br/>record, clinic"]
  NotLearned --> Ready{"Demo set up?"}
  Ready -->|"no"| SetUpFirst["Set up the demo first"]
  Ready -->|"yes"| Studies["Studies and their rules<br/>one total of consents for all studies"]

  Studies --> Choose["Choose a study"] --> Create["Create a request"]
  Create --> Code["The request code: QR code and text, Copy<br/>give it to the patient"]
  Code -.->|"the patient answers on #/patient"| List

  Studies --> List["Requests and answers, read from the ledger"]
  List --> Status{"Answer on the ledger?"}
  Status -->|"no"| Waiting["waiting: not answered yet,<br/>or refused on the patient's device.<br/>The researcher can't tell which"]
  Status -->|"yes"| Answer["yes or no,<br/>with the participant's pseudonym"]
  Waiting & Answer --> Totals["Totals per study:<br/>yes, no, waiting, distinct participants"]
```

## 7. Waiting for a proof

Every action that writes to the ledger follows the same pattern on every page.

```mermaid
flowchart LR
  Press["Press the action"] --> Busy["Buttons disabled:<br/>Generating the proof and waiting for the block"]
  Busy --> Outcome{"Outcome"}
  Outcome -->|"accepted, 35 to 60 s on a devnet"| Report["Report: what happened,<br/>who knows what, what is public"]
  Outcome -->|"refused by the contract, about 2 s"| Refusal["Refused, with the reason in the reader's language:<br/>nothing reaches the ledger"]
  Outcome -->|"a value to correct"| Field["Error on the field"]
  Report & Refusal & Field --> Again["Buttons available again"]
```
