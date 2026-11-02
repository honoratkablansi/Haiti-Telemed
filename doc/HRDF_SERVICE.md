# HRDF's service

A small server HRDF runs for the production page ([PREPROD_UI.md](PREPROD_UI.md)), so that patients need no wallet. Its code is in `backend/src/hrdf/`.

**All data stays synthetic** until FIU's ethics approval and a data-protection review.

## Table of contents

- [What it does](#what-it-does)
- [What it pays for, and what it refuses](#what-it-pays-for-and-what-it-refuses)
- [What it sees and keeps](#what-it-sees-and-keeps)
- [Settings](#settings)
- [Run it on the local devnet](#run-it-on-the-local-devnet)
- [Run it for Preprod](#run-it-for-preprod)
- [Check it](#check-it)

## What it does

| Address | Does |
| --- | --- |
| `POST /v1/pay` | Pays the fee for a patient's proven transaction with HRDF's wallet, and submits it. Answers with the transaction's ID |
| `POST /v1/indexer` | Passes the page's one query, for this contract only, on to the indexer, so a patient without a wallet can read the ledger. On Preprod the indexer needs an access key that can't be put in a public page |
| `POST /check`, `POST /prove` | HRDF's proving service: passed on to its proof server, for anyone who chooses it on the page |
| `GET /v1/status` | The network and contract it serves, whether it can pay, and how many payments are left today |

The page finds it at the address fixed in its build, `VITE_HRDF_SERVICE`.

## What it pays for, and what it refuses

It pays only for a transaction holding **exactly one call to `grantConsent`, `revokeConsent` or `proveEligibility` on this contract, and nothing else**. Otherwise it would sponsor anything anyone sends it. It refuses, without paying (`refuse.ts`):

| Refused | Answer |
| --- | --- |
| Something that isn't a proven transaction | 400 |
| Another circuit, such as the administrator's or a clinic's | 403 |
| A call on another contract | 403 |
| Shielded or unshielded coins, DUST actions, a rewards claim | 403 |
| A deployment or a maintenance update | 403 |
| Several actions, or several intents | 403 |
| Anything once today's limit is reached | 429, with `Retry-After` until midnight UTC. The page tells the patient to try again tomorrow or choose another payer |

The limit counts paid transactions per day, UTC (`limit.ts`). A place is taken before paying and given back if the payment fails, so two requests at once can't both use the last place. A refused transaction doesn't count.

Each refusal is tested in `backend/src/hrdf/refuse.test.ts` and `service.test.ts`. The tests use a real patient's consent and a real administrator's call, captured from the devnet by `ui/e2e/capture.spec.ts`; the other cases are built with the ledger's API.

## What it sees and keeps

- **Paying:** it sees only the proven transaction, which becomes public anyway once submitted. No secret is involved.
- **Proving:** whoever chooses HRDF's proving service sends it the private inputs: the patient's secret, the visit's values. The page says so before anyone chooses it. The service passes them on to its proof server and keeps nothing.
- **Its log** says what it paid (the transaction's ID, public anyway) or refused and why. Never who asked: no address, no origin. A test checks this.
- **The limit's file** holds only the day and a number.
- **Your network:** whoever runs the server, and any proxy in front of it, can see the time and network address of each request. Keep their access logs off, or short.

## Settings

| Variable | Meaning | Default |
| --- | --- | --- |
| `CONTRACT_ADDRESS` | The contract it serves (required) | |
| `MIDNIGHT_NETWORK` | `undeployed` (the local devnet), `preview` or `preprod` | `undeployed` |
| `BLOCKFROST_PROJECT_ID` | Preprod's access key, as for the demo ([PREPROD.md](PREPROD.md)) | |
| `WALLET_PHRASE` or `WALLET_SEED` | HRDF's funded wallet, which pays the fees. Required off the devnet; on the devnet, the second pre-funded wallet | |
| `HRDF_ORIGINS` | The page's origins allowed to call it, comma separated. Required off the devnet | any, on the devnet |
| `HRDF_DAILY_LIMIT` | Paid transactions per day, UTC | 200 |
| `HRDF_LIMIT_FILE` | Where today's count is kept, so a restart doesn't start the day over | `hrdf-limit.json` |
| `HRDF_PORT`, `HRDF_HOST` | Where it listens | `8790`, `127.0.0.1` |
| `MIDNIGHT_PROOF_SERVER_URL` | The proof server it passes proving requests to | `http://127.0.0.1:6300` |

## Run it on the local devnet

With the devnet running (README, step 4) and a contract deployed for the page (`npm run devnet:contract -w backend` writes its address to `ui/e2e/.devnet.json`):

```sh
CONTRACT_ADDRESS=<the address> npm run hrdf -w backend
```

It syncs its wallet, then prints `HRDF service ready on http://127.0.0.1:8790: pays up to 200 transactions a day, 200 left today`. The browser tests start it this way on their own (`ui/playwright.config.ts`).

## Run it for Preprod

Not done yet: it needs HRDF's Blockfrost project ID and a funded Preprod wallet (#12).

1. **A wallet for HRDF only,** funded with tNIGHT from the Preprod faucet, as in [PREPROD.md](PREPROD.md). Check it with `npm run wallet -w backend`. Its NIGHT is registered for DUST on the first start, and DUST then builds up over time: start it a while before patients need it.
2. **A proof server** on the same machine (`midnightntwrk/proof-server`, as for the demo), if HRDF offers its proving service.
3. **Start it** with its settings in the environment, never in a file in the repository:

   ```sh
   MIDNIGHT_NETWORK=preprod BLOCKFROST_PROJECT_ID=… WALLET_PHRASE="…" \
   CONTRACT_ADDRESS=… HRDF_ORIGINS=https://<the page's address> \
   HRDF_DAILY_LIMIT=200 HRDF_LIMIT_FILE=/var/lib/hrdf/limit.json \
   npm run hrdf -w backend
   ```

4. **HTTPS in front of it.** It listens on `127.0.0.1` only. A reverse proxy (Caddy, nginx) gives it an HTTPS address, which the page's build uses as `VITE_HRDF_SERVICE`; the page refuses plain HTTP except on the same computer. Turn the proxy's access log off, or keep it short.
5. **Watch its DUST.** When the wallet runs short, payments fail and the page shows the service's error. Raise the limit only as far as the wallet's DUST allows.

## Check it

- `npm run test -w backend` runs the service's tests: every refusal, the limit, and the log.
- `npm run test:browser:devnet` includes a patient whose consent and answer HRDF pays for on the devnet, and HRDF refusing an administrator's call.
- `curl http://127.0.0.1:8790/v1/status` shows how many payments are left today.
