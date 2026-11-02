# Deploying the production page on Preprod

How to put the production page ([PREPROD_UI.md](PREPROD_UI.md)) on Midnight Preprod: the contract, HRDF's service, and the page itself. Every step below has been run end to end on the local devnet (the last section shows how). On Preprod itself it is ready to run, and needs the credentials in step 1 (#12).

**Preprod is a public test network: everything written to it stays public. Use synthetic data only**, until FIU's ethics approval and a data-protection review.

## Table of contents

- [1. What you need](#1-what-you-need)
- [2. Deploy the contract](#2-deploy-the-contract)
- [3. Start HRDF's service](#3-start-hrdfs-service)
- [4. Build the page](#4-build-the-page)
- [5. Publish the page](#5-publish-the-page)
- [6. Set up each party](#6-set-up-each-party)
- [7. Check it](#7-check-it)
- [The same on the local devnet](#the-same-on-the-local-devnet)

## 1. What you need

| What | For | How |
| --- | --- | --- |
| A Blockfrost project ID for Midnight Preprod | Reaching Preprod: Midnight retired its own Preprod endpoints on 9 October 2026 | blockfrost.io, a "Midnight preprod" project. Its ID starts with `nightpreprod` ([PREPROD.md](PREPROD.md)) |
| A funded wallet to deploy | Paying for the deployment | A Lace wallet's 24 words, funded with tNIGHT from the Preprod faucet ([PREPROD.md](PREPROD.md)) |
| HRDF's wallet, funded | Paying patients' fees | A separate wallet, funded the same way. It only pays fees |
| Lace, on Preprod | The administrator, each clinic and the researcher | One per party, each funded for its own fees |
| A machine for HRDF's service | Paying, the patient's reads, the proving service | Node.js 22, a proof server, and HTTPS in front ([HRDF_SERVICE.md](HRDF_SERVICE.md)) |
| A static web host with HTTPS | The page | Any: the page is static files |
| The proving keys | Proving | `npm run compile:zk` (README, step 5) |

Keep every phrase and key in the environment or a password manager, never in a file in the repository.

## 2. Deploy the contract

```sh
MIDNIGHT_NETWORK=preprod BLOCKFROST_PROJECT_ID=nightpreprod… WALLET_PHRASE="…24 words…" \
  npm run deploy -w backend
```

It syncs the wallet (the first sync on Preprod can take about 20 minutes), deploys the contract with a new administrator's secret, and prints:

- **the contract's address**;
- **where the administrator's secret is:** `~/.telesphoros/admin-preprod-<address>.txt`, readable only by you. The administrator imports it into their page once (step 6). **Keep a copy offline:** without it, no clinic can be registered and no study opened, ever;
- **the page's settings:** `ui/.env.production.local`, with `VITE_CONTRACT_ADDRESS` and `VITE_NETWORK_ID=preprod`.

## 3. Start HRDF's service

On HRDF's machine, with the contract's address. Its settings and what it pays for are in [HRDF_SERVICE.md](HRDF_SERVICE.md):

```sh
MIDNIGHT_NETWORK=preprod BLOCKFROST_PROJECT_ID=nightpreprod… WALLET_PHRASE="…HRDF's 24 words…" \
CONTRACT_ADDRESS=<address> HRDF_ORIGINS=https://<the page's address> \
HRDF_DAILY_LIMIT=200 HRDF_LIMIT_FILE=/var/lib/hrdf/limit.json \
  npm run hrdf -w backend
```

Put HTTPS in front of it (Caddy or nginx), for example at `https://hrdf.example.org`. Check it: `curl https://hrdf.example.org/v1/status`.

## 4. Build the page

Add the rest of the settings to `ui/.env.production.local` ([PREPROD_UI.md](PREPROD_UI.md), "Build settings"):

```sh
VITE_PROVERS=device,service           # who may prove: the device by default, HRDF's service as a fallback
VITE_PAYERS=hrdf,researcher,own       # who may pay a patient's fees: HRDF is suggested
VITE_HRDF_SERVICE=https://hrdf.example.org
```

Then build:

```sh
npm run build:prod -w ui
```

The page is in `ui/dist-prod/`: about 14 MB, mostly Midnight's runtimes in WebAssembly (the ledger 10 MB, the prover 2 MB, the contract runtime 1.4 MB; the page's own code is 1 MB), and 38 MB of proving files under `zk/`, which the device downloads the first time it proves. On a slow connection, the first visit takes a while; serve the files compressed. A page built with a wrong setting stops and names the setting.

On phones, proving a visit or an answer on the device takes about 9 minutes even on a laptop ([PREPROD_UI.md](PREPROD_UI.md), "Step 2"). Offer `service` unless the target devices have been measured.

## 5. Publish the page

Copy `ui/dist-prod/` to the static host, served over **HTTPS**: the browser vault (WebCrypto), the camera and wallets all require it. No server-side code is needed.

- Serve `.wasm` files as `application/wasm`.
- The circuits' files under `zk/` don't change for a given contract: they can be cached for a long time.
- Don't load any script from another site: the page must be the only code that can read its vault.

## 6. Set up each party

| Who | Once |
| --- | --- |
| **Administrator (HRDF)** | Opens the page's `#/admin`, connects Lace, imports the secret from step 2, and keeps the file offline |
| **Each clinic** | Opens `#/clinic` on its own device, connects its Lace, chooses its site, creates its secret, and gives its ID to the administrator, who registers it |
| **The administrator** | Opens the studies, with their glucose thresholds |
| **The researcher (FIU)** | Opens `#/researcher` and connects Lace |
| **Each patient** | Opens `#/patient` on their phone: no wallet, nothing to set up |

Each secret is kept in the browser where it was made, encrypted. A cleared browser loses it: the administrator has the offline copy; a clinic or a patient would start again with a new secret.

## 7. Check it

- `#/` shows "Preprod" and the contract's address.
- Each party's page, once set up, shows its state from the ledger.
- `curl https://hrdf.example.org/v1/status` shows the network, the contract and the payments left today.

## The same on the local devnet

Everything above runs on the local devnet, and the browser tests check it. With the devnet running and the proving keys (README, steps 4 and 5):

```sh
npm run deploy -w backend                    # the devnet's genesis wallet pays
CONTRACT_ADDRESS=<address> npm run hrdf -w backend
# in ui/.env.production.local: VITE_PROVERS=device,service, VITE_PAYERS=hrdf,researcher,own,
# VITE_HRDF_SERVICE=http://127.0.0.1:8790
npm run build:prod -w ui && npx vite preview --config ui/vite.prod.config.ts
```

For the wallets, the browser tests use a stand-in wallet (`backend/src/standin/wallet.ts`) that answers the DApp Connector as Lace would, since the tests need a wallet they can drive without anyone approving each request.

The whole flow, with every party, the privacy check and the timings, is one browser test: `npm run test:browser:devnet` runs it with the others (`ui/e2e/end-to-end.spec.ts`). Its results are in [PREPROD_UI.md](PREPROD_UI.md), "Step 7".
