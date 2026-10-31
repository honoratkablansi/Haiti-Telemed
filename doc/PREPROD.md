# Running the demo on Midnight Preprod

How to run the demo on Midnight's public test network, Preprod, instead of the local devnet. This also covers the open items of upstream issue [jsierrax/Haiti-Telemed#1](https://github.com/jsierrax/Haiti-Telemed/issues/1): run on Preprod, and document the configuration.

Endpoints and faucet were checked against the official page [Networks and environments](https://docs.midnight.network/guides/networks-and-environments) on 2026-10-31.

## Table of contents

- [What changes on Preprod](#what-changes-on-preprod)
- [Configuration](#configuration)
- [Steps](#steps)
- [Troubleshooting](#troubleshooting)

## What changes on Preprod

| | Local devnet | Preprod |
| --- | --- | --- |
| Network ID | `undeployed` | `preprod` |
| Indexer | `http://127.0.0.1:8088/api/v4/graphql` | `https://midnight-preprod.blockfrost.io/api/v0?project_id=<token>` |
| Indexer (WebSocket) | `ws://127.0.0.1:8088/api/v4/graphql/ws` | `wss://midnight-preprod.blockfrost.io/api/v0/ws?project_id=<token>` |
| Node | `ws://127.0.0.1:9944` | `wss://rpc.midnight-preprod.blockfrost.io?project_id=<token>` |
| Proof server | From the devnet | **Your own**, on your machine, at `http://127.0.0.1:6300` |
| Fee wallet | The devnet's pre-funded genesis wallet | **Your own** wallet, funded from the faucet |
| Access | None | A Blockfrost project ID for Midnight Preprod |

Midnight retired its own Preprod endpoints (`indexer.preprod.midnight.network` and `rpc.preprod.midnight.network`) on 9 October 2026, which is why Preprod goes through Blockfrost. Don't use the old addresses: the indexer now answers `410 Gone`.

The proof server always runs on your own machine, whatever the network, because it handles the private inputs of each proof.

`testnet-02` isn't used anywhere in this repository.

## Configuration

Set these in your shell. **Never put them in a file in the repository.**

| Variable | What it is |
| --- | --- |
| `MIDNIGHT_NETWORK=preprod` | Selects Preprod. The `--network preprod` flag does the same |
| `BLOCKFROST_PROJECT_ID` | Your Blockfrost project ID for Midnight Preprod. It starts with `nightpreprod`; the demo refuses a token for another network |
| `WALLET_PHRASE` | The 24 words of the fee wallet (for example a Lace wallet), or `WALLET_SEED` with its hex seed instead |
| `PRIVATE_STATE_PASSWORD` | Encrypts the local store of the parties' private states. At least 16 characters, with 3 of: upper case, lower case, digit, symbol |

Optional: `MIDNIGHT_PROOF_SERVER_URL`, `MIDNIGHT_INDEXER_URL`, `MIDNIGHT_INDEXER_WS_URL` and `MIDNIGHT_NODE_URL` override the endpoints.

## Steps

### 1. Get a Blockfrost project ID

Create a free account on [blockfrost.io](https://blockfrost.io) and add a project for **Midnight Preprod**. Copy its project ID (`nightpreprod…`).

### 2. Start a proof server

```sh
docker run -d -p 6300:6300 midnightntwrk/proof-server:8.1.0 "midnight-proof-server -v"
```

Use version 8.1.0: it matches ledger v8, which the demo's SDK uses (see `doc/TOOLCHAIN.md`).

### 3. Compile the contract with its proving keys

```sh
npm install
npm run compile:zk        # about 3.5 minutes
```

### 4. Fund the fee wallet

```sh
export MIDNIGHT_NETWORK=preprod
export BLOCKFROST_PROJECT_ID=nightpreprod…
export WALLET_PHRASE="word1 word2 … word24"
npm run wallet --workspace backend
```

The first sync of a wallet on a public network is slow, about 20 minutes, and it logs its progress every 30 seconds. It then prints **the address to fund**. Paste it into the [Preprod faucet](https://midnight-tmnight-preprod.nethermind.dev/), which sends 5,000 tNIGHT per request. Run `npm run wallet` again to check the balance.

The fees are paid in DUST, which the wallet's NIGHT generates over time once it's registered. The demo registers it on its first run and waits for DUST, for up to 30 minutes on a public network.

One wallet pays every party's fees. That's deliberate: if patients paid their own fees, their wallet would link their actions (see `doc/SECURITY_REVIEW.md`, finding 3).

### 5. Run the demo

```sh
export PRIVATE_STATE_PASSWORD='…'
npm run cli -- demo --fresh      # the four steps, pausing between them
```

Or with the web page:

```sh
npm run build --workspace ui
npm run serve                    # then open http://127.0.0.1:8787
```

The contract address is printed and saved in `.demo-data/preprod/session.json`, so later commands reuse the same contract. `--fresh` deploys a new one.

### 6. Check it

```sh
npm run e2e --workspace backend
```

This runs every step for both synthetic patients with timings, then searches every submitted transaction and the public state for every secret, salt and private identifier.

## Troubleshooting

| Message | What to do |
| --- | --- |
| `preprod is reached through Blockfrost: set BLOCKFROST_PROJECT_ID` | Export your project ID (step 4) |
| `BLOCKFROST_PROJECT_ID is not a Midnight preprod project ID` | The token is for another network. Create a Midnight Preprod project |
| `The proof server is not reachable at 127.0.0.1:6300` | Start it (step 2) |
| `The Midnight node is not reachable` or `The indexer is not reachable` | Check your internet connection and the Blockfrost project ID |
| `On preprod, set WALLET_PHRASE or WALLET_SEED to a funded wallet` | Export the wallet's phrase (step 4) |
| `The fee wallet has no DUST yet` | Fund it from the faucet and wait for DUST to accrue, then run again |
| `On preprod, set PRIVATE_STATE_PASSWORD` | Export a password (step 5) |
