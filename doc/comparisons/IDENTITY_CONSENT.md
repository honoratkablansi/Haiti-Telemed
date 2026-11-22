# Identity and consent: options

A one-page comparison for the next meeting. The October 9 minutes list the identity and consent model as open. This page lays out the trade-offs; **it doesn't choose one**.

**What the demo already assumes:** each patient has a **secret**. Their visit pseudonym and a separate pseudonym for each study are derived from it, and only the holder of the secret can give or withdraw consent. The open questions are **who issues identifiers**, **where the patient's secret lives** and **how consent is given in practice**.

## 1. Who issues patient identifiers

iTERVE (vital signs), OnDoctor365 (consultations) and Iagon (storage) each need to know which records belong to the same patient.

| Option | How it works | For | Against |
| --- | --- | --- | --- |
| **A. One clinic-issued ID** | HRDF issues one ID per patient at the first visit; every system uses it | Simple; one record per patient | Every system holds the same ID, so a breach of one links all of them |
| **B. One ID per system, linked by HRDF** | Each system has its own ID; HRDF keeps the mapping, encrypted | A breach of one system doesn't reveal the others | HRDF's mapping becomes the sensitive point |
| **C. Pseudonyms from the patient's secret** (as in the demo) | Each system, and each study, gets a different pseudonym derived from the patient's secret | Unlinkable without the patient | Losing the secret means losing the link; needs a recovery plan |

## 2. Where the patient's secret lives

| Option | For | Against |
| --- | --- | --- |
| **Patient's phone** | Patient control | Many patients share phones or have none; phones get lost or compromised |
| **Card with a QR code** (could fit the GameChanger QR flows) | Cheap, works without a phone | Anyone who photographs it has it; needs a PIN or a second factor |
| **Held by the clinic on the patient's behalf** | Works for everyone | The clinic can act for the patient, so consent is only as strong as clinic procedures |
| **Split: card plus a clinic-held share** | Neither the card nor the clinic alone can act | More complex to explain and to operate |

## 3. How consent is given

| Option | For | Against |
| --- | --- | --- |
| **Spoken consent, recorded by the nurse** in the patient's language (Haitian Creole or French) | Fits low digital literacy | The nurse acts for the patient; needs a witness or an audit trail |
| **Patient confirms on a device** (tap or scan) | Patient acts directly | Needs a device and some literacy |
| **Paper form, then digitized** | Familiar, fits IRB practice | Slow; the paper becomes sensitive |

Whatever the method, the demo's contract records consent per study, and only the patient's secret can withdraw it.

## 4. Recovery

If a patient loses their secret, they lose control of their pseudonyms and their consents. Options:

- re-issue at the clinic with identity checks, losing the link to old pseudonyms,
- a recovery share held by HRDF,
- a trusted family member.

Each choice moves some control away from the patient.

## 5. Revealing identity to the hospital

A patient can tell a hospital who they are (name, ID documents) without that reaching the ledger or the researchers. This happens off-chain. The hospital then holds the patient's name, their **visit pseudonym** for that hospital, `patientRef(sk, clinic)`, and the visits it recorded (`VisitOpening`: clinic, record, salt).

| The hospital… | Why |
| --- | --- |
| **can't find the patient's visits on the ledger** | The ledger holds only `visitLeaf`, a salted commitment. Neither the pseudonym nor the name is on-chain. |
| **can't see which studies the patient consented to** | A consent tag is `consentTag(sk, study)`, which needs the patient's **secret**, not the pseudonym. The pseudonym is a one-way hash: the secret can't be worked out from it. |
| **can't link the patient's eligibility answers to them** | An answer discloses only `participant = consentTag(sk, study)` and `visitTag(sk, leaf)`, both derived from the secret. The visit proof discloses a Merkle root, not the leaf. |
| **can't give or withdraw consent for the patient** | Every patient action uses `secretKey()`. |
| **can't link the patient's records at other clinics** | Each clinic sees a different pseudonym: `patientRef` includes the clinic ID. |

The hospital learns "this named person had these visits here", which it already knows from treating them, and nothing more.

**What the patient must not reveal**

- **The secret (`sk`).** With it, the hospital could compute every study pseudonym, see and change consents, and answer researchers as the patient. This is the risk of the "held by the clinic on the patient's behalf" option in section 2.
- **Their identity at several clinics that may share data.** Each clinic would hold the name next to its own pseudonym, so they could link records by name. Per-clinic pseudonyms stop protecting the patient once the real name is attached at each clinic.

**Remaining risks, outside the contract**

- **The hospital's own database.** The list matching names to pseudonyms and records is the sensitive asset. A breach reveals the patient's visits at that hospital, but not their consents or answers.
- **Timing.** A `recordVisit` transaction sent while the patient is at the clinic could be matched to them by someone watching both the clinic and the chain. Recording visits in batches makes this harder.
- **No proof of holding the pseudonym.** No circuit lets a patient prove they own a pseudonym, so the hospital relies on ID documents. If needed, a challenge step could close this: the patient proves they know the `sk` behind the pseudonym.

In short, revealing identity to the hospital is safe as long as the patient keeps their secret and the hospital protects its name-to-pseudonym list.

## Open questions

**For FIU (ethics approval)**

- Which consent methods does the IRB accept, especially for patients who can't read?
- Must withdrawal also remove past answers? The demo keeps them, as they were true when given.
- How long must consent records be kept?

**For HRDF and the clinics**

- Who may act for a patient (family member, nurse), and how is that recorded?
- What identity documents do patients have at the first visit?
- Which option for the secret fits the patients actually seen in Aquin?

**For iTERVE, OnDoctor365 and Iagon**

- Which identifier does each system use today?
- Can each system accept a per-system pseudonym instead of a shared ID?
