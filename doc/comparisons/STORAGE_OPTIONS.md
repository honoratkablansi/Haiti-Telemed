# Where patient records are stored: options

A one-page comparison for the next meeting. The October 9 minutes list four options and no decision. This page lays out the trade-offs; **it doesn't choose one**. The decision belongs to the clinical, research and storage teams.

**What stays the same in every option:** no patient data on any blockchain. Midnight holds only salted commitments, pseudonyms and yes/no answers (see [DATA_FLOW.md](../DATA_FLOW.md)), and the existing Cardano integrity anchors are unchanged. The options differ in who holds the **encrypted full records** and their **keys**.

## The options

| | 1. Patient-held | 2. Clinic-held | 3. Third-party custody (Iagon) | 4. Hybrid |
| --- | --- | --- | --- | --- |
| **Who holds the record** | The patient, on a phone or card | Each clinic, on its own machines | A decentralized storage network | Clinic keeps it; an encrypted copy goes to Iagon |
| **Who holds the key** | The patient | The clinic | The clinic (Iagon stores only ciphertext) | The clinic, with a recovery copy held by HRDF |
| **Works offline** | Yes, if the patient has the device | Yes | Upload and download need connectivity | Yes for daily care; sync when Starlink is up |
| **Survives a lost or broken device** | No, unless backed up | Only with clinic backups | Yes | Yes |
| **Referral to another clinic** | The patient brings it | Clinic-to-clinic transfer needed | Any authorized clinic can fetch it | Any authorized clinic can fetch it |
| **Patient control** | Highest | Low | Depends on key holder | Medium: consent on Midnight gates access |
| **Who answers for a breach** | Unclear | The clinic | Shared: clinic and provider | The clinic and HRDF |
| **Cost and effort** | Devices for every patient | Clinic hardware and backups | Storage fees, connectivity | Both, but each is smaller |
| **Fit with the demo** | The patient's copy already works this way | The clinic's encrypted store already works this way | `RecordStore` interface ready for an Iagon client | Both stores exist in the demo |

## How each option fits rural Aquin

- **Patient-held:** strongest patient control. But the October 9 discussion noted low digital literacy, shared phones and phone compromise (the WhatsApp incident), so lost or compromised devices are likely. Without a backup, a lost phone means a lost record.
- **Clinic-held:** simplest and works offline. But satellite clinics have limited hardware and power, and a fire, theft or failed disk loses records unless backups exist somewhere else.
- **Third-party custody (Iagon):** survives local loss and makes referral easy. But it needs connectivity for every access, and the storage contract and data-protection terms must cover health data.
- **Hybrid:** care continues offline at the clinic, Iagon provides the off-site copy, and the patient's consent on Midnight decides who may get a decryption key. It's the most moving parts.

## Open questions

**For the Iagon team**

- How are keys managed: who generates them, where they're stored, how they're rotated?
- What happens when a clinic tablet is lost? Can access be revoked and re-keyed?
- Where are the storage nodes, and which jurisdiction's law applies?
- Retention and deletion: can a record be truly deleted on request?

**For FIU (ethics approval) and HRDF**

- Which storage options does the IRB accept for research data from this population?
- Who is the data controller in each option, and who signs the data-processing agreement?
- What must happen, and how fast, after a breach (incident response)?
- What does Haitian law require about where health data is stored?

**For the clinics and the clinical leads**

- What hardware, power and connectivity can each satellite clinic count on daily?
- How are records shared at referral today, and how long does it take?
