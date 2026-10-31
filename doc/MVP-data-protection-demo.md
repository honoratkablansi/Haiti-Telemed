# MVP: data protection demo

What to build for the next meeting to demonstrate Midnight's data protection, and in what order.

**Based on:** the October 9, 2026 technical review and its meeting prep (private notes, not in this repository)

**Tracked in:** the `MVP: data protection demo` milestone on [honoratkablansi/telesphoros](https://github.com/honoratkablansi/telesphoros/milestones)

## Table of contents

- [Goal](#goal)
- [The demo: one scenario in four steps](#the-demo-one-scenario-in-four-steps)
- [The "what an attacker sees" view](#the-what-an-attacker-sees-view)
- [Design rules](#design-rules)
- [Limits to state upfront](#limits-to-state-upfront)
- [Out of scope for this MVP](#out-of-scope-for-this-mvp)
- [Order of work](#order-of-work)
- [Tasks](#tasks)

## Goal

Answer the professor's question from October 9: **what does privacy-preserving verification across organizations add beyond a normal patient portal with login, access control and encryption?**

A portal works when everyone logs in to one hospital's system. Midnight's advantage shows up between organizations that don't share a system:

- A researcher gets an answer it can check, such as "this patient qualifies and has consented", without an account at the clinic.
- It never sees the patient's identity or the record.
- The clinic can't change the record afterwards.

The demo uses **synthetic data only**.

## The demo: one scenario in four steps

### 1. The clinic records a visit

- A registered clinic records a synthetic visit using fields from the mind map: triage vital signs (heart rate, oxygen level, breathing, blood pressure, temperature, BMI) and lab tests (hematocrit, glucose, HDL and LDL cholesterol, hemoglobin, creatinine).
- The record is encrypted and stored off-chain. A local folder stands in for Iagon in the MVP.
- Only a **salted commitment** to the record goes on Midnight. A plain hash isn't enough: hashes of small or predictable records can be guessed by trying every likely value.
- Only a registered clinic can record visits. The check is based on a secret the clinic holds, not on the caller's public key.

### 2. The patient consents

- The patient grants consent for one purpose, for example "FIU diabetes study", without revealing who they are.
- Each purpose uses its own identifier, so consent entries for the study can't be linked to the treatment record or to other studies.

### 3. The researcher gets an eligibility answer (selective disclosure)

- The proof shows three things together:
  - the values open a commitment that a registered clinic recorded
  - glucose is at or above the study threshold
  - consent for this study is active
- The only public output is yes or no. The glucose value and the patient's identity stay private.
- The proof is generated on the patient's or clinic's side, not the researcher's. The researcher only checks the result.
- The values used in the proof are tied to the clinic's commitment, so nobody can enter a value that qualifies without it being in the record.

### 4. The patient withdraws consent

- The patient revokes consent, and the same eligibility request now fails.

## The "what an attacker sees" view

This is the screen that answers the portal comparison, so it gets its own step in the demo. Show three columns side by side:

| Who | What they have |
| --- | --- |
| Anyone reading the public ledger | The contract's full public state, read from the indexer |
| The researcher | One yes/no answer they can check |
| The clinic | The full decrypted record |

The point to make: in a portal, every organization has to trust the hospital's server and its admins. Here, the researcher checks the answer without trusting anyone's server, the clinic can't change the record, and the public data reveals nothing about the patient.

## Design rules

- **No PHI on-chain.** Not in ledger state, not in public circuit outputs, not in error messages.
- **Salted commitments, never plain hashes**, for anything derived from patient data.
- **Separate identifiers for each purpose**, so a patient's actions can't be linked across purposes.
- **Authorization from secrets, not public keys.** A public key alone doesn't prove who is calling.
- **Verify Midnight details against the current tools.** Commitment functions, disclosure rules and SDK calls change quickly between versions. Check them against the current compiler and SDK while writing the code, not from memory or old examples.

## Limits to state upfront

- **The proof shows what the clinic recorded, not that the record is medically correct.**
- **Revocation blocks new answers, it doesn't erase old ones.** An eligibility answer already given stays valid for the time it was given.
- **Midnight complements device security, it doesn't replace it.** Phishing defenses, authentication, encryption and endpoint security are still needed (the students' questions on October 9).
- **Proving needs a proof server**, which needs more compute than a basic tablet. In the demo it runs on a laptop; in the field it would likely run at the hub hospital.

## Out of scope for this MVP

- **Clinician access control** (a clinician proves membership of an authorized group before getting a decryption key). It's a strong second scenario, but it doubles the scope. Keep it for the meeting after next.
- **Real Iagon storage and Cardano anchors.** The MVP uses local stand-ins and keeps the existing Cardano anchor design unchanged.
- **Real patient data** of any kind.

## Order of work

1. Confirm scope and a meeting date with Juan.
2. Set up the toolchain and a local devnet.
3. Write the contract for steps 1 and 2, with tests. This includes a test that the public state contains no record fields.
4. Add the eligibility proof (step 3). It's the riskiest part, so leave enough time for it.
5. Build the synthetic data generator, off-chain storage and the command-line tool for the four steps.
6. Add the "what an attacker sees" view.
7. Run end to end on the local devnet, then on Preprod.
8. Write the documentation and rehearse.
9. Open the PR to Juan's repository.

About three weeks in total:

| Week | Work |
| --- | --- |
| 1 | Toolchain, contract and tests on a local devnet |
| 2 | Eligibility proof, backend, synthetic data, attacker view, Preprod |
| 3 | Documentation, comparisons for the agenda, rehearsal, PR |

## Tasks

Each task is a GitHub issue in the milestone.

| # | Task |
| --- | --- |
| 1 | Confirm MVP scope and the next meeting date with Juan |
| 2 | Set up the Compact toolchain, project structure and local devnet |
| 3 | Contract: clinic registration and visit commitments |
| 4 | Contract: consent grant and revoke |
| 5 | Contract: eligibility proof with selective disclosure |
| 6 | Contract tests, privacy checks and security review |
| 7 | Synthetic patient data generator |
| 8 | Off-chain encrypted record storage |
| 9 | Command-line tool for the four demo steps |
| 10 | "What an attacker sees" view |
| 11 | End-to-end run on the local devnet |
| 12 | Deploy to Midnight Preprod and document the configuration |
| 13 | Documentation: data-flow diagram, run instructions and limits |
| 14 | One-page comparisons: storage options and identity and consent models |
| 15 | Demo script and rehearsal |
| 16 | Open the PR to Juan's repository and clean up the fork |
