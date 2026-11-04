# Demo script for the next meeting

A short script for presenting the data protection demo, with a fallback if something fails, answers to likely questions, and the key points in French. **All data in the demo is synthetic.**

## Table of contents

- [Before the meeting](#before-the-meeting)
- [Script](#script)
- [Timing](#timing)
- [Fallback](#fallback)
- [Likely questions](#likely-questions)
- [Presenting in French](#presenting-in-french)
- [Points clés en français](#points-clés-en-français)

## Before the meeting

- [ ] Start the devnet (`npm run devnet:up`) and compile with keys (`npm run compile:zk`) at least 10 minutes before.
- [ ] Run `npm run e2e --workspace backend` once: it confirms every step and the privacy checks.
- [ ] Start the page with a new contract: `npm run build --workspace ui`, then `npm run serve -- --fresh`. Open http://127.0.0.1:8787 and press **0. Set up** before the meeting starts: it takes about 2 minutes.
- [ ] Have the fallback ready in a second tab (see [Fallback](#fallback)).
- [ ] Have [DATA_FLOW.md](DATA_FLOW.md) open for the diagram and the limits.

## Script

### 1. The question (1 minute)

> On October 9, a professor asked what this adds beyond a patient portal with login and encryption. A portal works when everyone uses one hospital's system and trusts its server. Today's demo is about what happens **between organizations that don't share a system**: a clinic in Aquin and a researcher at FIU.

### 2. The four steps (8 minutes)

Use **Patient SYN-0001** (glucose 152). For each step, point at "Who knows what" and "Public ledger" under the buttons.

1. **The clinic records the visit.** "The full record stays at the clinic, encrypted. Only a salted commitment goes on Midnight, and nobody can tell which clinic recorded it."
2. **The patient consents** to the FIU diabetes study. "The patient's device adds a pseudonym that only works for this study."
3. **The researcher asks.** "The researcher sends a random request. The patient's device proves three things at once: consent is active, the record matches what a registered clinic recorded, and glucose is at or above 126. The researcher reads **YES**, and nothing else."
4. **The patient withdraws consent,** then press **3. Researcher asks** again. "Refused. Without consent there is no answer at all."

Optional: switch to **Patient SYN-0002** (glucose 94), record, consent and ask: the answer is **NO**.

### 3. What an attacker sees (4 minutes)

Scroll to the three columns.

- **Public ledger:** "This is everything anyone in the world can read. Open **Raw state**: it's the whole thing. No name, no glucose value, no clinic."
- **Researcher:** "One yes or no it can check itself. No account at the clinic, no trust in anyone's server."
- **Clinic:** "The clinic still has the full record, decrypted with its key."
- **Can the record be changed afterwards?** "If anyone changes glucose by even one unit, the record matches nothing on the ledger, so no proof can use it."

### 4. Limits and next steps (3 minutes)

Read the limits from [DATA_FLOW.md](DATA_FLOW.md#limits). The most important ones:

- the proof shows what the clinic recorded, not that it's medically correct,
- withdrawing consent doesn't erase answers already given,
- fees must be paid by a shared sponsor,
- Midnight complements device security; it doesn't replace it.

Then the decisions for others, using the two one-page comparisons:

- where records are stored ([comparisons/STORAGE_OPTIONS.md](comparisons/STORAGE_OPTIONS.md)),
- the identity and consent model ([comparisons/IDENTITY_CONSENT.md](comparisons/IDENTITY_CONSENT.md)).

## Timing

Measured on the local devnet with real proofs (see [Timing measurements](#timing-measurements) below). Proving takes most of the time: during each step, explain what the step does while the page shows "Generating the proof and waiting for the block…".

### Timing measurements

From `npm run e2e --workspace backend` on 2026-10-31 (local devnet, a 16-core laptop):

| Step | Seconds | Result |
| --- | --- | --- |
| Set up: deploy, register 2 clinics, open the study | 132.6 | ok |
| 1. Record visit, SYN-0001 | 53.9 | ok |
| 2. Consent, SYN-0001 | 36.3 | ok |
| 3. Eligibility, SYN-0001 | 53.9 | yes |
| 4. Withdraw consent, SYN-0001 | 36.3 | ok |
| 3 again, after withdrawal | 1.9 | refused: no active consent |
| 1. Record visit, SYN-0002 | 46.6 | ok |
| 2. Consent, SYN-0002 | 34.9 | ok |
| 3. Eligibility, SYN-0002 | 48.6 | no |

Set up before the meeting. The four steps for one patient then take about 3 minutes of waiting, which fits the talk: say each step's point while its proof is generated. The refused request is fast because the proof fails on the patient's device and nothing is submitted.

## Fallback

If the devnet, the proof server or the laptop fails:

1. **Same demo, no network:** `npm run serve -- --simulate` (or `npm run cli -- demo --simulate`). The same circuits and checks run locally without proofs, and the page says so.
2. **Recorded run:** [demo-run-devnet.txt](demo-run-devnet.txt) is the output of a full run with real proofs on the local devnet.
3. **Screenshots:** [images/demo-page-night.png](images/demo-page-night.png), [images/demo-page-light.png](images/demo-page-light.png) and, in French, [images/demo-page-french.png](images/demo-page-french.png).

## Likely questions

**How is this different from a portal?**
In a portal, each organization trusts the hospital's server and administrators. Here, the researcher checks the answer itself, because the network verified the proof. The clinic can't change the record afterwards, and the researcher learns only yes or no.

**Where does proving happen in the field?**
On a proof server, which needs more computing power than a basic tablet. Most likely at the hub hospital, batched when the Starlink connection is up.

**Who pays the fees?**
One sponsor wallet, for example HRDF's. That's also a privacy requirement: if patients paid their own fees, their wallet would link their actions.

**What if a tablet is lost?**
The full records are encrypted with the clinic's key, so a stolen tablet without the key reveals nothing. Key backup and recovery is an open question for the Iagon team (see [comparisons/STORAGE_OPTIONS.md](comparisons/STORAGE_OPTIONS.md)).

**What if the patient loses their secret?**
They lose control of their pseudonyms. The recovery options are in [comparisons/IDENTITY_CONSENT.md](comparisons/IDENTITY_CONSENT.md).

**Can clinics link a patient's records?**
No. The patient shows each clinic a different pseudonym, made from their secret and the clinic's ID.

**Can a patient answer yes to one request and no to another?**
No. Their first answer for a study fixes the visit it used; every later answer for that study must use the same visit, so the answers agree.

**How does this relate to the Cardano anchors?**
It doesn't replace them. Cardano keeps proving that stored files weren't altered. Midnight adds consent and selective disclosure.

**Is this real patient data?**
No. Every value is synthetic and marked as such. No real data should be used until FIU's ethics approval and a data-protection review.

**Has it been audited?**
It has had an internal security review and a code review, with tests ([SECURITY_REVIEW.md](SECURITY_REVIEW.md), [CODE_REVIEW.md](CODE_REVIEW.md)), not an independent audit. An audit is listed as required before any real use.

## Presenting in French

The page and the command line run in French too:

- **Page:** press **[ FR ]** at the top right. Steps already run switch to French too, so you can change language in the middle of the demo.
- **Command line:** `npm run cli -- demo --lang fr`.

Data stays as it is: the synthetic patients' IDs, and the study's name as stored on-chain ("FIU diabetes study"), shown in quotation marks.

## Points clés en français

- **La question :** qu'est-ce que cela apporte de plus qu'un portail patient ? Un portail fonctionne quand tout le monde utilise le système d'un seul hôpital et fait confiance à son serveur. La démonstration montre ce qui change **entre des organisations qui ne partagent pas de système** : une clinique à Aquin et un chercheur à FIU.
- **Ce que le chercheur apprend :** seulement oui ou non (« ce patient remplit les critères et a donné son consentement »). Ni son identité, ni la valeur de glycémie, ni la clinique.
- **Ce qui est public :** des engagements salés, des pseudonymes et des réponses oui/non. Aucun nom, aucune valeur médicale.
- **Le dossier ne peut pas être modifié après coup :** un dossier modifié ne correspond plus à aucun engagement, et aucune preuve ne peut l'utiliser.
- **Le patient garde le contrôle :** sans son consentement, il n'y a pas de réponse ; s'il le retire, les nouvelles demandes échouent.
- **Les limites :** la preuve montre ce que la clinique a enregistré, pas que c'est médicalement exact ; retirer son consentement n'efface pas les réponses déjà données ; Midnight complète la sécurité des appareils, il ne la remplace pas.
- **Données synthétiques uniquement.** Aucune donnée réelle de patient n'a été utilisée.
