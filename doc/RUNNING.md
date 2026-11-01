# Running the data protection demo

Step-by-step instructions to run the demo on your own machine. For how it works, see [DATA_FLOW.md](DATA_FLOW.md). For Preprod, see [PREPROD.md](PREPROD.md). **All data is synthetic.**

## Table of contents

- [Requirements](#requirements)
- [Install and check](#install-and-check)
- [Run the demo](#run-the-demo)
- [Commands](#commands)
- [Without a network](#without-a-network)
- [Repository layout](#repository-layout)

## Requirements

| Tool | Version | Check with |
| --- | --- | --- |
| Node.js | 22 or later | `node -v` |
| Compact CLI | 0.5.3 or later | `compact --version` |
| Compact compiler | 0.31.1, installed with `compact update 0.31.1` | `compact list` |
| Docker | Any recent version with Compose | `docker compose version` |

The demo uses the stable Midnight line: Midnight.js 4.1.1, `compact-runtime` 0.16.0 and ledger v8. [TOOLCHAIN.md](TOOLCHAIN.md) explains why the newest compiler isn't used yet.

## Install and check

```sh
npm install
npm run check          # lint, compile (without keys), type check and all tests
```

`npm run check` takes about a minute and needs no network. It runs:

- 44 contract tests, with privacy and hostile-witness checks,
- 23 backend tests: synthetic data, encrypted storage and the full demo on the simulator,
- 4 page tests.

## Run the demo

### 1. Start the local devnet

```sh
npm run devnet:up      # node, indexer and proof server in Docker
npm run devnet:status
```

The first start downloads the images. A devnet that's already running on ports 9944, 8088 and 6300 with the same images works too.

### 2. Compile the contract with its proving keys

```sh
npm run compile:zk     # about 3.5 minutes
```

### 3a. On the command line

```sh
npm run cli -- demo --fresh
```

It runs the steps in order and waits for Enter between them, so you can talk through each one:

- set up,
- the clinic records the visit,
- the patient consents,
- the researcher asks (YES),
- the patient withdraws,
- the same request again (refused),
- what an attacker sees.

Add `--patient 2` for the patient below the threshold (NO), and `--no-pause` to run straight through.

### 3b. In the browser

```sh
npm run build --workspace ui
npm run serve          # then open http://127.0.0.1:8787
```

Add `-- --fresh` to start with a new contract instead of the saved one. The **[ FR ]** / **[ EN ]** button at the top right switches the page between English and French, steps already run included. On a first visit the page follows the browser's language; the choice is then saved in the browser.

Press the steps in order. "What an attacker sees" shows:

- the contract's full public state,
- the researcher's answers,
- the clinic's decrypted record,
- the check that a changed record matches nothing on the ledger.

For development, run `npm run serve` and `npm run ui` together, and open the address Vite prints.

### 3c. One page per party

The page also has one page per party, each entering its own data:

- administrator, clinic, patient and researcher;
- the public view.

Choose one from the home page. [PARTY_INTERFACES.md](PARTY_INTERFACES.md#running-the-party-interfaces) gives a full run through them.

### 4. Check everything end to end

```sh
npm run e2e --workspace backend
```

It runs every step for both patients with real proofs and prints the time each step takes. `npm run e2e:parties --workspace backend` does the same through the party pages' API: the administrator opens a study, the clinic records typed visits, the patient consents and answers, and the researcher reads the answers. Then it searches every submitted transaction and the public state, as raw bytes, for every secret, salt and private identifier. It exits with an error if anything is found.

## Commands

`npm run cli -- <command> [options]`

| Command | What it does |
| --- | --- |
| `deploy` | Deploys the contract, registers two clinics and opens the "FIU diabetes study" |
| `record-visit` | The clinic records a synthetic visit for the patient |
| `consent grant` / `consent revoke` | The patient grants or withdraws consent |
| `check-eligibility` | The researcher asks; the patient's device answers with a proof |
| `view` | What an attacker sees, next to what the researcher and the clinic know |
| `demo` | All of the above, in order |

| Option | Meaning |
| --- | --- |
| `--patient 1` or `2` | SYN-0001 (glucose 152, qualifies) or SYN-0002 (glucose 94, doesn't) |
| `--network undeployed` or `preprod` | The local devnet (default) or Preprod |
| `--fresh` | Deploy a new contract instead of reusing the saved one |
| `--no-pause` | Don't wait for Enter between demo steps |
| `--simulate` | No network (see below); only with `demo` |
| `--lang en` or `fr` | Language of the steps and the view: English (default) or French |

Other scripts:

| Script | What it does |
| --- | --- |
| `npm run generate --workspace backend -- [count] [seed]` | Writes reproducible synthetic visits to `.demo-data/synthetic-visits.json` |
| `npm run wallet --workspace backend` | Shows the fee wallet's address and balances |
| `npm run smoke --workspace backend` | Deploys a one-line contract, to check the toolchain |

The session (contract address, the demo parties' secrets, encrypted records) is kept in `.demo-data/<network>/`. The folder is git-ignored and holds secrets, so don't share it.

## Without a network

If the devnet or the internet fails during a presentation, the same steps run locally:

```sh
npm run cli -- demo --simulate
npm run serve -- --simulate
```

The simulator runs the same compiled circuits and the same checks, but makes no proofs and submits nothing. The page says so in its notice.

## Repository layout

| Folder | What's in it |
| --- | --- |
| `contract/` | The Compact contract (`src/telesphoros.compact`), its witnesses and its tests |
| `backend/` | Synthetic data, encrypted storage, the demo session, the command-line tool and the page's server |
| `ui/` | The web page |
| `devnet/` | The local devnet's Docker Compose file |
| `doc/` | This documentation |
