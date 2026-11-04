# Security review of the Telesphoros contract

Review of `contract/src/telesphoros.compact` and `contract/src/witnesses.ts`, done for the MVP on 2026-10-31.

**Method:** the Compact threat model (public ledger, ZK circuit, local witness), checked against the privacy and security checklists of the Midnight Compact review guide. Every rule the contract relies on is also tested in `contract/src/test/security.test.ts`, including with **hostile witnesses** that skip the honest checks on the device.

**Result:** no Critical or High findings in the contract. One Medium and one Low were fixed. The rest are limits of the design, accepted for the MVP and listed below so they can be explained honestly.

**Updated on 2026-11-04** after the [code review](CODE_REVIEW.md) and its fixes (milestone "Code review fixes", #41 to #50): the request key includes the study, a participant's answers for a study all use one visit, the administrator's ID is sealed, a clinic can only be registered once, a threshold of 0 is refused, and each clinic sees a different patient pseudonym.

## Table of contents

- [Trust model](#trust-model)
- [Findings](#findings)
- [What the tests prove](#what-the-tests-prove)
- [Before a real deployment](#before-a-real-deployment)

## Trust model

| Context | What runs there | Trusted? |
| --- | --- | --- |
| Public ledger | Hashes of the clinic IDs (anyone who knows an ID can check it is registered; the ID itself isn't stored), visit commitments, studies, consent pseudonyms, answers, and a tag of the visit each participant's answers use | Verified by the network, visible to everyone |
| ZK circuit | Every rule: who may act, whether a record matches a commitment, the threshold check | Trusted, because each input is checked inside the proof |
| Local witness | Secrets, the patient's copy of a visit, Merkle paths | **Not trusted**: a device can return anything |

**Authorization:** every party is identified by a domain-separated hash of a secret they hold (`telesphoros:admin`, `telesphoros:clinic`, `telesphoros:patient`, `telesphoros:consent`). Nothing is authorized by public key, and the contract never calls `ownPublicKey()`.

## Findings

| # | Severity | Finding | Status |
| --- | --- | --- | --- |
| 1 | Medium | Answers could be front-run | Fixed |
| 2 | Low | Visit commitment used a hash, not a commitment | Fixed |
| 3 | Low | Fee payments can link a patient's actions | Accepted for the demo; must be solved before real use |
| 4 | Low | The list of clinics is public | Accepted |
| 5 | Low | Within one study, a patient's actions share one pseudonym | Accepted, by design |
| 6 | Info | Transaction timing is public | Accepted |
| 7 | Info | The patient chooses which visit to prove | Accepted; since 2026-11-04 every later answer for the study must use the same visit |
| 8 | Info | Revocation doesn't erase past answers | Accepted |
| 9 | Info | The clinic is trusted for what it records | Accepted |
| 10 | Info | The administrator can't be replaced, and a clinic can't be removed | Accepted for the MVP |
| 11 | Info | The deployer holds the contract's maintenance key | Accepted for the demo |

### 1. Answers could be front-run (Medium, fixed)

The first version stored each answer under a request ID that the patient passed in, so the ID appeared in the patient's transaction. Someone watching pending transactions could copy the ID and submit their own answer first: the patient's real answer would be refused as "already answered", and the researcher would read a different patient's answer.

**Fix:** the researcher gives the patient a random **request secret**. The contract discloses only `requestKey(secret, study) = hash("telesphoros:request", secret, study)`. (The study was added on 2026-11-04, so a request can't be answered through another study: code review finding 1.) Someone who sees the transaction learns only the key, can't produce a proof for it, and so can't answer first. The test "does not contain the request secret, only its key" checks that the secret never reaches the ledger.

### 2. Visit commitment used a hash, not a commitment (Low, fixed)

The first version built the commitment as `persistentHash` with the salt as one of its inputs. With a 32-byte random salt that hides the record in practice, but the review guide recommends the dedicated commitment for hiding values.

**Fix:** the commitment is now `persistentCommit(record and identifiers, salt)`. The tests check that the same record with another salt gives another commitment, and that someone who knows the clinic, the patient's pseudonym and the exact record still can't find the commitment without the salt.

### 3. Fee payments can link a patient's actions (Low, must be solved before real use)

Every transaction is paid for by a wallet, and the paying wallet is visible on-chain. If each patient paid with their own wallet, an observer could link all of that patient's pseudonyms, across studies too, through the wallet. That would undo finding 5's protection.

**In the demo,** one wallet pays the fees for every party, which also matches how a sponsor such as HRDF would run it. **Before real use:** fees must keep being paid by a shared sponsor or relay, never by a wallet belonging to the patient.

### 4. The list of clinics is public (Low, accepted)

Registering a clinic is public, so anyone can count the registered clinics, and anyone who knows a clinic's ID can check that it's registered. The ID itself isn't on-chain, not even in its registration: the clinics tree and the `registered` set keep only hashes of it. The end-to-end browser test and `security.test.ts` check this. Recording a visit **doesn't** reveal which clinic recorded it: the clinic proves membership of the clinics tree, and only the tree's root is disclosed.

### 5. Within one study, a patient's actions share one pseudonym (Low, by design)

A patient's consent, revocation and answers for one study all use the same pseudonym. That lets the researcher avoid counting the same patient twice. Pseudonyms for different studies can't be linked, because they're hashes of the patient's secret with different study IDs. Hiding even the link between a consent and its answers would need nullifiers and a more complex revocation, which isn't worth it for the MVP.

### 6. Transaction timing is public (Info, accepted)

Anyone can see when a visit was recorded and when a consent was given or withdrawn. Within a small community, timing could hint at who acted ("a visit was recorded at 10:00 and a consent was given at 10:05"). Batching transactions, as the hub hospital would do when the Starlink connection is up, makes this harder.

### 7. The patient chooses which visit to prove (Info, accepted)

A patient with several visits can prove eligibility from any one of them. The proof doesn't enforce "the most recent visit". A real study would need the rule written into the circuit, for example a visit date the proof compares with the study's dates.

**Since 2026-11-04** (code review finding 2), the first answer for a study pins the visit it used: `answerVisits` stores, under the participant's pseudonym, `visitTag(secret, commitment)`, a hash that needs the patient's secret and so can't be matched to the visit. Every later answer for the study must use the same visit, so a participant's answers can't contradict each other. Only the first choice is free.

### 8. Revocation doesn't erase past answers (Info, accepted)

After revocation, new requests fail, but an answer already given stays on the ledger, as it was true when it was given. This is tested ("keeps an answer given before consent was withdrawn").

### 9. The clinic is trusted for what it records (Info, accepted)

A registered clinic can record any values for any patient pseudonym. The proof shows **what the clinic recorded**, not that the record is medically correct.

### 10. The administrator can't be replaced (Info, accepted for the MVP)

The administrator's ID is fixed at deployment, and since 2026-11-04 it's `sealed`: no circuit can change it. If the administrator's secret is lost or stolen, there's no way to rotate it or to remove a rogue clinic. A real deployment needs administrator rotation and clinic removal.

**Clinic removal isn't just a missing circuit** (code review finding 4). `clinics` is a `HistoricMerkleTree`, and `checkRoot` accepts every root the tree ever had. A removed clinic could keep proving membership against a root from before its removal. The options:

- a plain `MerkleTree`, whose proofs must use the current root (a clinic's proof fails if another clinic registers meanwhile, and must be made again);
- calling `resetHistory()` after a removal, which also invalidates other clinics' proofs in progress;
- a revocation set checked inside `proveClinic`. This one needs care: checking that a clinic isn't revoked must not disclose which clinic is proving.

### 11. The deployer holds the contract's maintenance key (Info, accepted for the demo)

Midnight contracts have a maintenance authority that can change circuits' verifier keys. In the demo the deployer holds it. A real deployment should hand it to a multi-party authority or give it up.

### Checked with no finding

- **Assert messages** reveal no private value: each is a fixed sentence.
- **Map lookups** (`studies.lookup`) always follow a membership check.
- **Merkle paths:** each proof checks both that the path's leaf is the expected value and that the root is one the contract had (`checkRoot`).
- **Historic trees:** proofs stay valid when other visits or clinics are added in the meantime.
- **Domain separation:** each hash or commitment has its own domain string (`admin`, `clinic`, `registered`, `patient`, `consent`, `visit`, `answer-visit`, `request`).
- **No unsigned subtraction,** so there's no underflow to guard against.
- **Disclosures:** every `disclose()` sits at a ledger operation. None discloses a whole struct of private data. The only value derived from the record that's disclosed is the yes/no answer.

## What the tests prove

`npm test` runs 55 tests on the contract. The privacy and hostile-witness tests are in `contract/src/test/security.test.ts`:

| Test | What it shows |
| --- | --- |
| Values meant to be public are found in the serialized public state | The byte search works (control) |
| No party's secret is in the public state | Secrets never leave the devices |
| The salt, the record details and the patient's visit pseudonym aren't in the public state | The visit stays hidden |
| The request secret isn't in the public state | Fix for finding 1 |
| An answer has only the study, the pseudonym and a boolean | Selective disclosure |
| A guessed record without the salt matches no commitment | Fix for finding 2 |
| The hostile witnesses are really called | The tests below aren't passing by accident (control) |
| An unregistered clinic with a registered clinic's path, or a forged path, is refused | Clinic check is enforced by the circuit |
| A raised glucose value with the real path, or with a forged path, is refused | The record can't be changed |
| Another patient's qualifying visit, with its real path, is refused | Visits are bound to the patient |
| Someone without consent holding a copy of a real visit is refused | Consent is enforced by the circuit |
| The visit tag pinned for an answer is neither the visit's commitment nor any leaf of the visits tree | The pinned visit can't be found |
| The clinic's ID isn't in the public state, but its hash shows it's registered | Registering a clinic doesn't publish its ID |

Added by the code review fixes, in `eligibility.test.ts`, `visits.test.ts` and `consent.test.ts`: a request for one study can't be answered through another; a second answer for a study from another visit is refused, from the same visit accepted, and another study may use another visit; two clinics see two different pseudonyms for the same patient, and a visit recorded under the pseudonym for another clinic is refused; a clinic can't be registered twice; a threshold of 0 is refused.

## Before a real deployment

- Fees paid by a shared sponsor or relay, never by the patient (finding 3)
- Administrator rotation and clinic removal (finding 10)
- A multi-party maintenance authority, or giving it up (finding 11)
- A rule for which visit a study accepts the first time (finding 7)
- Watch for contention on Preprod: every transaction writes a structure shared by all users (`visits`, `consents`, `answers`), so transactions sent at the same time may conflict and need a retry (code review finding 8, not measured)
- An independent audit
