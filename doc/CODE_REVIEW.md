# Code review of the Telesphoros contract

Review of `contract/src/telesphoros.compact` and `contract/src/witnesses.ts`, done on 2026-11-04 with the Compact review checklists (privacy, security, concurrency, compilation, performance, architecture, testing).

It follows the [security review](SECURITY_REVIEW.md) of 2026-10-31 and doesn't repeat the findings accepted there, except where it adds something new.

**Method:** the contract was compiled with the pinned compiler (0.31.1, `--skip-zk`) and its 44 tests pass. Each finding marked "reproduced" below was confirmed by a throwaway test on the simulator.

**Result:** no Critical or High findings. Two Medium findings, both reproduced.

## Table of contents

- [Findings](#findings)
- [Missing tests](#missing-tests)
- [What's done well](#whats-done-well)

## Findings

| # | Severity | Finding | Status |
| --- | --- | --- | --- |
| 1 | Medium | An answer isn't tied to the study the researcher asked about | Open, reproduced |
| 2 | Medium | One patient can give contradictory answers for the same study | Open, reproduced |
| 3 | Low | `admin` isn't `sealed` | Open |
| 4 | Low | The historic clinics tree makes clinic removal hard to add later | Open |
| 5 | Low | `registerClinic` accepts duplicates | Open, reproduced |
| 6 | Low | `createStudy` doesn't validate the threshold | Open |
| 7 | Suggestion | Give each clinic its own patient pseudonym | Open |
| 8 | Suggestion | Possible contention under load | Not verified |

### 1. An answer isn't tied to the study the researcher asked about (Medium)

**Where:** `telesphoros.compact`, `requestKey` and `proveEligibility`; `backend/src/demo/session.ts`, `readAnswer`.

`requestKey` hashes only the request secret. A patient holding a request for study A can call `proveEligibility(secretA, studyB)` with any study they consented to, and the answer is stored under A's key. `readAnswer()` returns `eligible` and `participant` but never compares `answer.study` with the study of the request.

**Reproduced:** a patient who never consented to study A, with glucose below A's threshold but above B's, answered A's request through study B. Researcher A reads "eligible". From the researcher's point of view, the consent requirement for A is bypassed. This matters as soon as request codes travel between devices, as they do in `createRequestRecord`.

**Fix:** bind the key to the study in the contract:

```compact
export pure circuit requestKey(requestSecret: Bytes<32>, study: Bytes<32>): Bytes<32> {
  return persistentHash<Vector<3, Bytes<32>>>([pad(32, "telesphoros:request"), requestSecret, study]);
}
```

Also have `readAnswer` check `answer.study` against the request's study, as a second line of defence. Changing the circuit means regenerating the proving keys and `backend/src/hrdf/fixtures/*`.

### 2. One patient can give contradictory answers for the same study (Medium)

**Where:** `telesphoros.compact`, `proveEligibility`.

Finding 7 of the security review notes that the patient chooses which visit to prove. What it doesn't cover is that nothing limits answers per participant.

**Reproduced:** with one visit at 90 mg/dL and one at 140 mg/dL (threshold 126), the same `participant` answered one request "no" and another "yes".

The researcher gets conflicting answers for one participant and no on-chain rule saying which one counts, and a patient can retry until they get "yes". It's rated Medium rather than Info because it affects whether the eligibility result can be trusted at all.

**Fix:** choose one of these rules:

- One answer per participant per study, for example a `Set` of `persistentHash([pad(32, "telesphoros:answered"), participant])`.
- A visit date in `VisitRecord` and a date window in `Study`, enforced in the circuit.

### 3. `admin` isn't `sealed` (Low)

`admin` is only written in the constructor. `export sealed ledger admin: Bytes<32>;` compiles with 0.31.1, records the intent and stops any future circuit from overwriting it.

### 4. The historic clinics tree makes clinic removal hard to add later (Low)

The security review lists clinic removal before a real deployment. But `clinics` is a `HistoricMerkleTree`, and `checkRoot` accepts every past root: even after a removal, a removed clinic could keep proving membership against an old root. Plan for this now, with one of:

- a plain `MerkleTree` with fresh paths,
- `resetHistory()` after a removal,
- a revocation set checked inside `proveClinic`.

### 5. `registerClinic` accepts duplicates (Low)

**Reproduced:** registering the same clinic ID twice succeeds. It's harmless, but it uses up leaves in a tree that holds only 1,024.

### 6. `createStudy` doesn't validate the threshold (Low)

A threshold of 0 makes every consenting patient eligible. Consider requiring `glucoseThreshold > 0`.

### 7. Give each clinic its own patient pseudonym (Suggestion)

`patientRef(sk)` is the same at every clinic, so clinics can link a patient's records with each other off-chain. `patientRef(sk, clinic)`, with `visit.clinic` used in `proveEligibility`, would prevent that at almost no cost.

### 8. Possible contention under load (Suggestion, not verified)

Every transaction writes a shared structure: `visits`, `consents` or `answers`. If several are submitted at once on Preprod, some may conflict and need a retry. The demo uses one fee-paying wallet, so this is unlikely to matter yet.

## Missing tests

- An answer filed under the wrong study (finding 1)
- Two answers from one participant for the same study (finding 2)
- Duplicate clinic registration (finding 5)
- Revoking consent for a study that doesn't exist

## What's done well

- **Hostile-witness tests:** the circuit, not the device, enforces every rule.
- **Every hash has its own domain,** and visits use `persistentCommit` with a random salt.
- **Merkle checks are complete:** each one checks both `path.leaf` and `checkRoot`.
- **`HistoricMerkleTree` for `visits`:** proofs stay valid when other visits are added.
- **Disclosure is minimal:** every `disclose()` sits at a ledger operation, and `eligible` is the only value derived from the record that's disclosed.
- **Assert messages are fixed sentences,** so they reveal nothing private.
- **Answers can't be front-run,** because only the hash of the request secret is disclosed.
