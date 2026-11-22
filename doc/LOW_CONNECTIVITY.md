# Using Telesphoros where the network is poor

How the production page on Preprod can be used safely in places with little or no connection, such as Aquin and its satellite clinics. It covers what already works offline, what needs the network, the risks, the setup we suggest, and what is still to build. It describes the `prepod-ui-web-app` branch on 21 November 2026. **All data stays synthetic.**

In short: the parts that matter most for privacy work without a network. Secrets and records stay on the device, the visit copy is handed over face to face, and proofs are made on the device. Only reading the ledger and paying for and submitting transactions need a connection.

## Table of contents

- [What already works offline](#what-already-works-offline)
- [What needs the network](#what-needs-the-network)
- [Risks](#risks)
- [Suggested setup in Aquin](#suggested-setup-in-aquin)
- [Still to build](#still-to-build)

## What already works offline

| Step | Why it needs no network | Where |
| --- | --- | --- |
| **Keeping secrets and records** | Each role has its own vault in the browser's IndexedDB, encrypted with AES-GCM under a key derived from its passphrase (PBKDF2). Nothing is synced to a server | `ui/src/prod/vault.ts` |
| **Handing over the visit copy** | The copy (about 850 bytes) goes from the clinic's screen to the patient's phone as a QR code, scanned face to face, or as a file. The camera is read in the page and nothing is uploaded | `ui/src/prod/components/VisitCopyPanel.tsx`, `ui/src/prod/components/QrScanner.tsx` |
| **Making the proof** | Once the proving keys are downloaded, proving on the device needs no network. The private inputs never leave the device | `ui/src/prod/chain/zk.ts` |
| **Keeping a proof when payment fails** | A failed payment keeps its proven transaction in the vault. "Retry" pays it again later without proving again | `ui/src/prod/history.ts` |
| **Getting a proof to the researcher by hand** | With "the researcher pays", the patient gets a proof file of about 5 KB. It can be carried by USB or Bluetooth, and the researcher pays and submits it from a place with a connection | `ui/src/prod/proofFile.ts` |

## What needs the network

1. **The first load.** The page and the proving keys (about 10 MB each for recording a visit and answering a request, under 3 MB for the others) are downloaded. The page has no service worker yet, so it can't load offline and the keys aren't reliably cached.
2. **Building a call.** The page reads the contract's current state from the ledger to build the call. A proof built from that state may be refused if the state changes before the transaction is submitted. Whether a proven Midnight transaction expires, and how much a change in the state invalidates it, **hasn't been checked** in this project.
3. **Paying and submitting.** This needs the wallet, HRDF's fee service or the researcher. The first sync of a wallet on Preprod takes about 20 minutes. HRDF's service has a daily limit, and once it's reached the service refuses until midnight UTC.
4. **Seeing the other parties' actions.** Every page reads the ledger again every 15 seconds and when its tab regains focus (`ui/src/prod/store.ts`). Offline, it shows the last state it read.

## Risks

- **Patients being pushed toward the proving service.** Proving on the device is slow: recording a visit took 529 s on a laptop, against 36 s on HRDF's proving service. When devices are slow and the network is poor, staff will be tempted to switch patients to the proving service, which **sees the patient's secret and the visit's values**. Choose it on purpose, and tell patients about it (see [PREPROD_UI.md](PREPROD_UI.md#who-proves)).
- **Lost devices.** There's no copy in the cloud, so a cleared or lost phone loses the patient's secret and visit copies. The vault can make a backup and restore it (`ui/src/prod/vault.ts`). Make backups part of the routine.
- **Stale proofs.** A transaction proven long before it's submitted may be refused (see [What needs the network](#what-needs-the-network), point 2). The page keeps the proof, but it may have to be made again.
- **Tampered proving keys.** Keys downloaded over an unreliable network or from a local copy should be checked against known hashes before use. The page doesn't check them yet.
- **Timing.** Anyone can see when a transaction lands ([DATA_FLOW.md](DATA_FLOW.md#limits)). In a small community, that could hint at who acted.

## Suggested setup in Aquin

- **Hub and spoke.** Do everything that needs a good connection at the hub hospital: HRDF's fee service, wallet syncs, and loading the page and proving keys onto each tablet and phone before they go to the field.
- **Clinic proofs on the clinic's own machine.** A proof server on the clinic's own laptop or local network is acceptable for the clinic's actions, because the clinic already holds that data. It is **not** acceptable for patients' proofs. Patients prove on their own device, or through HRDF's proving service as an explicit fallback.
- **Prove now, submit later.** Patients prove at the clinic, and the proven transactions or proof files are submitted once there is a connection. Submitting them in batches also blurs the timing a small community could otherwise read.
- **The existing rules still apply.** Never photograph or print the visit's QR code. On a shared tablet, each role keeps its own passphrase. Use synthetic data only until FIU's ethics approval and a data-protection review.

## Still to build

1. **A service worker** that caches the page and the proving keys, and checks the keys against known hashes, so a tampered copy is refused.
2. **An offline queue:** keep a proven transaction on the device and submit it on its own when the connection returns. Today, only a failed payment can be retried.
3. **A devnet test** of how long a proven transaction stays valid while the ledger's state changes.
4. **Measurements on the devices used in Aquin:** how long proving takes and how much memory it uses. This is already on the list in [PREPROD_UI.md](PREPROD_UI.md#to-verify-while-building).
