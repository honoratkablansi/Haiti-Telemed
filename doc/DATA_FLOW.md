# How the data protection demo works

One page on how data moves in the demo, who holds which key, what is public, and what the demo doesn't prove. **All data in the demo is synthetic.**

## Table of contents

- [The question it answers](#the-question-it-answers)
- [The parties](#the-parties)
- [Data flow](#data-flow)
- [Who holds which secret](#who-holds-which-secret)
- [What is public, what is private](#what-is-public-what-is-private)
- [Limits](#limits)

## The question it answers

At the October 9 meeting, a professor asked what privacy-preserving verification across organizations adds beyond a patient portal with login, access control and encryption.

A portal works when everyone logs in to one hospital's system, and everyone trusts that hospital's server and its administrators. The demo shows what changes **between organizations that don't share a system**:

- **The researcher gets an answer it can check itself.** The network has verified the proof, so the researcher needs no account at the clinic and doesn't have to trust anyone's server.
- **The researcher learns one thing:** yes or no. Not the patient's identity, not the glucose value, not the clinic.
- **The clinic can't change the record afterwards.** A changed record no longer matches the commitment on the ledger, so no proof can use it.
- **The patient controls the answer.** Without the patient's consent there is no answer at all, and withdrawing consent stops new answers.

## The parties

| Party | In the demo | Holds |
| --- | --- | --- |
| Administrator | HRDF | A secret; registers clinics, approves researchers and opens studies |
| Clinics | Aquin Community Hospital, Satellite clinic 1 | A secret, a storage key, the full records they recorded |
| Patients | SYN-0001 (glucose 152), SYN-0002 (glucose 94) | A secret, their own copy of their visit |
| Researcher | FIU | A secret, request secrets; opens requests once approved, reads answers from the ledger |
| Midnight | Local devnet or Preprod | Only commitments, pseudonyms and yes/no answers |

## Data flow

```mermaid
flowchart TB
  subgraph Clinic["Clinic (Aquin)"]
    A["Visit: triage, labs, ECG, otoscope (synthetic)"] --> B["Encrypt with the clinic's key"]
    B --> C[("Encrypted record store<br/>local folder, Iagon later")]
    A --> D["Salted commitment<br/>commit(record, clinic, patient pseudonym; salt)"]
  end
  subgraph Patient["Patient's device"]
    E["Patient secret"] --> F["Visit pseudonym<br/>one per clinic"]
    E --> G["Study pseudonym<br/>one per study"]
    H["Copy of the visit and its salt"]
  end
  subgraph Midnight["Midnight public ledger"]
    I["Visit commitments"]
    J["Consents: study pseudonyms"]
    K["Answers: request key, pseudonym, yes or no<br/>and a tag of the visit used"]
  end
  subgraph Researcher["Researcher (FIU)"]
    L["Request secret"]
    M["Reads yes or no"]
  end
  F -- "shown at the visit" --> A
  D -- "1. clinic proves it is registered;<br/>only the commitment is public" --> I
  A -- "copy handed over" --> H
  G -- "2. consent" --> J
  L -- "sent off-chain" --> Patient
  H -- "3. proof: consent active, record matches a commitment,<br/>same visit as earlier answers, glucose ≥ threshold" --> K
  K --> M
  G -- "4. withdraw: pseudonym removed,<br/>new requests fail" --> J
```

1. **Record.** The patient shows the clinic their visit pseudonym **for that clinic**: each clinic sees a different one, so clinics can't link a patient's records. The clinic stores the full visit encrypted, off-chain. It proves, without saying which clinic it is, that it's registered, and puts only the salted commitment on the ledger. It hands the patient a copy of the visit and its salt.
2. **Consent.** The patient's device computes the patient's pseudonym for the study from their secret and adds it to the study's consents.
3. **Eligibility.** The researcher, approved by the administrator, opens a request on the ledger: it proves, without saying which researcher it is, that it's approved, and discloses only the request key. It sends the patient the random request secret. A patient can only answer a request an approved researcher opened. The patient's device builds a proof that consent is active, that the copy matches a commitment a registered clinic recorded, that it's the same visit as the patient's earlier answers for the study (if any), and whether glucose is at or above the study's threshold. The ledger stores only the request key (a hash of the secret and the study), the pseudonym and yes or no, and, on the first answer, a tag of the visit used, which can't be matched to the visit. The researcher reads the answer under their request's key, so an answer proved for another study is never read as theirs.
4. **Withdrawal.** The patient's device removes the pseudonym. The same request now fails: there is no answer.

## Who holds which secret

| Secret | Held by | Used for | Ever public? |
| --- | --- | --- | --- |
| Administrator secret | Administrator | Registering clinics, approving researchers, opening studies | No; only its hash |
| Clinic secret | Each clinic | Proving it's registered | No; only its hash, at registration |
| Researcher secret | Each researcher | Proving it's approved, when opening a request | No; only its hash, at approval |
| Clinic storage key | Each clinic | Encrypting full records | No |
| Patient secret | Each patient's device | Visit pseudonyms (one per clinic), study pseudonyms, consent, proofs | No |
| Visit salt | Clinic (encrypted) and patient | Hiding the record inside its commitment | No |
| Request secret | Researcher and patient | Naming one request, so nobody can answer it first | No; only its hash |
| Fee wallet | One sponsor wallet (HRDF) | Paying every party's fees | Its address, by design |

In the demo all parties run on one machine, and their secrets are kept in `.demo-data/` (git-ignored) so the demo can be repeated. In real use each secret stays on its owner's device.

## What is public, what is private

| Data | Public ledger | Researcher | Clinic | Patient |
| --- | --- | --- | --- | --- |
| Patient identity (synthetic ID) | No | No | Yes | Yes |
| Full record (vitals, labs, ECG, otoscope) | No | No | Yes | Yes (own copy) |
| Glucose value | No | No | Yes | Yes |
| Which clinic recorded a visit | No | No | Yes | Yes |
| That some clinic recorded a visit, and when | Yes | Yes | Yes | Yes |
| Registered clinic IDs (hashes) | Yes | Yes | Yes | Yes |
| Approved researcher IDs (hashes) | Yes | Yes | Yes | Yes |
| Which researcher opened a request | No | Yes (own) | No | No |
| Study and its rule (glucose ≥ 126 mg/dL) | Yes | Yes | Yes | Yes |
| Study pseudonyms with active consent | Yes | Yes | No link to the patient | Yes (own) |
| Eligibility answer (yes or no) | Yes | Yes | No link to the patient | Yes (own) |

Checked by tests: the contract's tests and the end-to-end run search the public state, and every transaction actually submitted, for every secret, salt and private identifier (`doc/SECURITY_REVIEW.md`, `npm run e2e --workspace backend`).

## Limits

The demo is honest about what it does **not** prove:

- **The proof shows what the clinic recorded, not that the record is medically correct.** A clinic can record wrong values.
- **Revoking consent blocks new answers but doesn't erase answers already given.** They were true when given.
- **A patient with several visits chooses which visit to prove, the first time.** After that, every answer for the study must use the same visit, so the answers always agree. A real study would write its rule into the circuit (for example, the visit's date).
- **An approval can't be withdrawn.** As with clinics, membership is proved against any past state of the approved list, so removing a researcher would need a new contract design.
- **Within one study, the patient's consent, withdrawal and answers share one pseudonym.** That lets the researcher avoid counting a patient twice. Pseudonyms for different studies can't be linked.
- **Timing is public.** Anyone can see when a visit was recorded and when consent changed. In a small community, timing could hint at who acted.
- **Fees must be paid by a shared sponsor.** If a patient paid their own fees, their wallet would link their actions.
- **Midnight complements device security; it doesn't replace it.** Phishing defenses, authentication, encryption at rest and endpoint security are still needed, as the students' questions on October 9 showed.
- **Proving needs a proof server,** with more computing power than a basic tablet. In the demo it runs on a laptop; in the field it would likely run at the hub hospital.
- **Synthetic data only.** No real patient data has been used, and none should be until ethics approval (FIU) and data-protection review are complete.
