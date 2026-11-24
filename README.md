# Haiti Telemedicine — Blockchain MVP
**Encrypted off-chain storage (Iagon) + on-chain integrity anchors (Cardano / CIP-83).**  
**Key rule:** *No PHI (personally identifiable health data) ever goes on-chain.*

This project integrates with the Midnight Network.

## Midnight Preprod Status

Current status:
- A first Midnight integration exists: a Compact contract and a working **data protection demo** (see below), with synthetic data only.
- It runs end to end on a local Midnight devnet, with real zero-knowledge proofs.
- The Preprod configuration is documented in [doc/PREPROD.md](https://github.com/honoratkablansi/midnight-dapp-dev-planning/blob/main/projects/solutions/telesphoros/doc/PREPROD.md). Preprod is reached through Blockfrost, since Midnight retired its own Preprod endpoints on 9 October 2026.
- The Cardano + Iagon integrity design below is unchanged.
- No `testnet-02` configuration is used in this repository.

Next step:
- Run the demo on Preprod with a funded wallet and a Blockfrost project ID, then record the contract address here.

---

## Data protection demo (Midnight)

A clinic records a synthetic visit; only a salted commitment goes on Midnight. The patient consents to a study. A researcher asks whether the patient qualifies and gets a **yes or no it can verify itself**, without seeing who the patient is or any value in the record. When the patient withdraws consent, the same request fails.

- **How it works, what's public and its limits:** [doc/DATA_FLOW.md](https://github.com/honoratkablansi/midnight-dapp-dev-planning/blob/main/projects/solutions/telesphoros/doc/DATA_FLOW.md)
- **Run it on a local devnet:** [the steps below](#run-the-demo-on-a-local-devnet). More options are in [doc/RUNNING.md](https://github.com/honoratkablansi/midnight-dapp-dev-planning/blob/main/projects/solutions/telesphoros/doc/RUNNING.md)
- **Preprod:** [doc/PREPROD.md](https://github.com/honoratkablansi/midnight-dapp-dev-planning/blob/main/projects/solutions/telesphoros/doc/PREPROD.md)
- **Security review:** [doc/SECURITY_REVIEW.md](https://github.com/honoratkablansi/midnight-dapp-dev-planning/blob/main/projects/solutions/telesphoros/doc/SECURITY_REVIEW.md)
- **The production page on Preprod:** [doc/PREPROD_UI.md](https://github.com/honoratkablansi/midnight-dapp-dev-planning/blob/main/projects/solutions/telesphoros/doc/PREPROD_UI.md), [how to build and test it](#the-production-page-on-preprod), [how to deploy it on Preprod](https://github.com/honoratkablansi/midnight-dapp-dev-planning/blob/main/projects/solutions/telesphoros/doc/PREPROD_DEPLOY.md), [HRDF's service](https://github.com/honoratkablansi/midnight-dapp-dev-planning/blob/main/projects/solutions/telesphoros/doc/HRDF_SERVICE.md), [screenshots](https://github.com/honoratkablansi/midnight-dapp-dev-planning/blob/main/projects/solutions/telesphoros/doc/branches/metis-design/SCREENSHOTS.md), [the user journey](https://github.com/honoratkablansi/midnight-dapp-dev-planning/blob/main/projects/solutions/telesphoros/doc/branches/metis-design/UX_FLOW.md), [its redesign as a web app](https://github.com/honoratkablansi/midnight-dapp-dev-planning/blob/main/projects/solutions/telesphoros/doc/branches/metis-design/PREPROD_WEB_APP_DESIGN.md), and [how to use it where the network is poor](https://github.com/honoratkablansi/midnight-dapp-dev-planning/blob/main/projects/solutions/telesphoros/doc/LOW_CONNECTIVITY.md)
- **Flowcharts of the web page:** [doc/UI_FLOW.md](https://github.com/honoratkablansi/midnight-dapp-dev-planning/blob/main/projects/solutions/telesphoros/doc/UI_FLOW.md) (the demo) and [doc/PREPROD_UI_FLOW.md](https://github.com/honoratkablansi/midnight-dapp-dev-planning/blob/main/projects/solutions/telesphoros/doc/PREPROD_UI_FLOW.md) (the production page on Preprod)
- **English and French:** [doc/LANGUAGES.md](https://github.com/honoratkablansi/midnight-dapp-dev-planning/blob/main/projects/solutions/telesphoros/doc/LANGUAGES.md). The page has an **[ FR ]** / **[ EN ]** switch, and the command line takes `--lang fr`
- **Contract:** [contract/src/telesphoros.compact](contract/src/telesphoros.compact)

**All data in the demo is synthetic.** No real patient data is used.

---

## Run the demo on a local devnet

These steps run the whole demo on your own machine, on a local Midnight network ("devnet", network ID `undeployed`), with real zero-knowledge proofs. Nothing leaves your machine, and no wallet, token or account is needed: the devnet comes with a pre-funded wallet that pays every fee.

Expect about 15 minutes the first time: downloading the Docker images, compiling the proving keys (about 3.5 minutes) and the first run.

### 1. Install the requirements

| Tool | Version | Check with |
| --- | --- | --- |
| Node.js | 22 or later | `node -v` |
| Docker, with Docker Compose | Any recent version | `docker compose version` |
| Compact CLI | 0.5.3 or later | `compact --version` |
| Compact compiler | 0.31.1 | `compact list` |
| Git | Any | `git --version` |

Install the Compact CLI, then the compiler version the demo uses:

```sh
curl --proto '=https' --tlsv1.2 -LsSf https://github.com/midnightntwrk/compact/releases/latest/download/compact-installer.sh | sh
compact update 0.31.1 --no-set-default
```

`--no-set-default` keeps your current default compiler. The demo always calls 0.31.1 explicitly, because it's the newest compiler that works with the stable Midnight SDK (see [doc/TOOLCHAIN.md](https://github.com/honoratkablansi/midnight-dapp-dev-planning/blob/main/projects/solutions/telesphoros/doc/TOOLCHAIN.md)).

Allow at least 4 GB of free memory: at rest the devnet uses about 2.3 GB (measured: node 0.9 GB, proof server 1.3 GB, indexer 0.1 GB), and generating proofs needs more. Ports **9944**, **8088** and **6300** must be free.

### 2. Get the code and install the packages

Clone this repository and open its folder (replace the address with the one of the repository you're reading), then install the packages:

```sh
git clone <repository address> haiti-telemed
cd haiti-telemed
npm install
```

If the demo is on a branch rather than the default one, add `--branch <branch name>` to `git clone`.

### 3. Check that everything builds

```sh
npm run check
```

This lints the code, compiles the contract (without proving keys), type-checks, and runs all the tests. It takes under a minute and needs no network. It should end with three lines `Tests … passed` (44 contract, 23 backend and 4 web page tests).

### 4. Start the local devnet

```sh
npm run devnet:up
```

This starts three Docker containers: a Midnight node (port 9944), an indexer (port 8088) and a proof server (port 6300). It waits until all three are healthy, which takes one to two minutes; the first time, Docker also downloads the images. Check them with:

```sh
npm run devnet:status
```

All three should show `healthy`.

### 5. Compile the contract with its proving keys

```sh
npm run compile:zk
```

This takes about 3.5 minutes and is needed once: later runs reuse the keys as long as the contract doesn't change.

### 6a. Run the demo on the command line

```sh
npm run cli -- demo --fresh
```

The demo deploys a new contract, then walks through each step, waiting for you to press Enter between them:

| Step | What happens | Expected result |
| --- | --- | --- |
| Set up | Deploys the contract, registers two clinics, opens the "FIU diabetes study" (glucose ≥ 126 mg/dL) | About 2 minutes |
| 1. Record a visit | The clinic stores the synthetic visit encrypted; only a commitment goes on-chain | |
| 2. Consent | Patient SYN-0001 consents to the study | |
| 3. Researcher asks | The patient's device proves eligibility | **YES, eligible** |
| 4. Withdraw | The patient withdraws consent | |
| 3 again | The same request | **REFUSED**: no active consent |
| What an attacker sees | The public ledger, next to what the researcher and the clinic know | No name, no value, no secret on the ledger |

Each step with a proof takes 35 to 55 seconds. Run it again with `--patient 2` for the patient below the threshold: the answer is **NO**. Add `--no-pause` to run straight through, and `--lang fr` to run it in French.

### 6b. Or run it in the browser

```sh
npm run build --workspace ui
npm run serve -- --fresh
```

Wait for `Ready on undeployed` in the terminal, then open **http://127.0.0.1:8787**. The **[ FR ]** / **[ EN ]** button at the top right switches the page between English and French.

The home page offers the **guided demo**, which runs every step in order on one page, and **one page per party**: administrator, clinic, patient, researcher and public view, where each party enters its own data. In the guided demo, choose a synthetic patient and press the steps in order, starting with **0. Set up**. For the party pages, see [doc/PARTY_INTERFACES.md](https://github.com/honoratkablansi/midnight-dapp-dev-planning/blob/main/projects/solutions/telesphoros/doc/PARTY_INTERFACES.md#running-the-party-interfaces). Below the steps, "What an attacker sees" shows the contract's full public state, the researcher's answers and the clinic's record side by side. Stop the server with Ctrl+C.

Without `--fresh`, the page and the command line reuse the contract saved in `.demo-data/undeployed/`.

### 7. Check it end to end (optional)

```sh
npm run e2e --workspace backend
```

This runs every step for both patients with real proofs (about 8 minutes) and prints how long each one took. Then it searches every transaction it submitted, and the public state, for every secret, salt and private identifier. It ends with `All steps and privacy checks passed.`

### 8. Stop the devnet

```sh
npm run devnet:down
```

This stops the containers and deletes the devnet's data, so the next `npm run devnet:up` starts a new, empty network. Then delete `.demo-data/` too, since the contracts saved there no longer exist.

### If something goes wrong

| Message or symptom | What to do |
| --- | --- |
| `The proof server is not reachable at 127.0.0.1:6300` (or the node, or the indexer) | Start the devnet (step 4) and wait until `npm run devnet:status` shows all three healthy |
| `npm run devnet:up` fails with "port is already allocated" | Another program uses port 9944, 8088 or 6300. Stop it, or use it if it's already a Midnight devnet with the same images |
| `No proving keys for the contract` | Run step 5 |
| `compact: command not found`, or an error about compiler 0.31.1 | Install the Compact CLI and the compiler (step 1), then open a new terminal |
| `no contract at …` | The devnet was reset since the contract was saved. Add `--fresh` |
| A step is slow | Normal: each proof takes 35 to 55 seconds |
| No network at all during a presentation | `npm run cli -- demo --simulate` or `npm run serve -- --simulate` run the same steps locally, without proofs |

---

## The production page on Preprod

The page that will run on Preprod, in each party's own browser, without the demo's backend. Its design and its 7 steps are in [doc/PREPROD_UI.md](https://github.com/honoratkablansi/midnight-dapp-dev-planning/blob/main/projects/solutions/telesphoros/doc/PREPROD_UI.md), and how to deploy it in [doc/PREPROD_DEPLOY.md](https://github.com/honoratkablansi/midnight-dapp-dev-planning/blob/main/projects/solutions/telesphoros/doc/PREPROD_DEPLOY.md). It checks its settings, connects a wallet through the DApp Connector, keeps secrets encrypted in the browser, and builds and proves the contract's calls on the device, with the wallet, or with a proving service. The administrator's page (`#/admin`) registers clinics and opens studies; the clinic's page (`#/clinic`) records visits and hands the patient their copy as a QR code or a file. The patient's page (`#/patient`) needs no wallet: it receives visits by camera or file, consents, and answers requests, paid by HRDF, by the researcher through a proof file, or by the patient's own wallet. HRDF's service (`CONTRACT_ADDRESS=… npm run hrdf -w backend`, see [doc/HRDF_SERVICE.md](https://github.com/honoratkablansi/midnight-dapp-dev-planning/blob/main/projects/solutions/telesphoros/doc/HRDF_SERVICE.md)) pays patients' fees up to a daily limit and lets a patient without a wallet read the ledger. The researcher's page (`#/researcher`) makes requests, reads the answers through the researcher's wallet, and pays for patients' proof files after checking them.

Every page has the web-app layout ([doc/PREPROD_WEB_APP_DESIGN.md](https://github.com/honoratkablansi/midnight-dapp-dev-planning/blob/main/projects/solutions/telesphoros/doc/branches/metis-design/PREPROD_WEB_APP_DESIGN.md)): what the person fills in on the left, with one main button (Ctrl+Enter, ⌘+Enter on a Mac); on the right, each stage of the action with its time, what went public and what stayed private, and recent activity with Retry for a failed payment. It follows the system's light or night mode, and works with the keyboard alone and on a phone, where the stages slide up from the bottom during a proof. [Screenshots](https://github.com/honoratkablansi/midnight-dapp-dev-planning/blob/main/projects/solutions/telesphoros/doc/branches/metis-design/SCREENSHOTS.md).

Its settings are fixed when it is built. Copy `ui/.env.example` to `ui/.env` and fill it in, or set the variables in the environment:

```sh
cp ui/.env.example ui/.env      # then edit it
npm run ui:prod                 # development server, at http://localhost:5174
npm run build:prod -w ui        # the files to publish, in ui/dist-prod/
```

A page built with a wrong setting stops and names the setting.

**Browser tests.** They run the built page in Chromium, with a stand-in wallet (`backend/src/standin/wallet.ts`) that answers the DApp Connector the way a wallet extension would. It approves everything, so it is for tests on a local devnet only.

```sh
npx playwright install chromium   # once, outside NixOS (nix-shell provides the browsers on NixOS)
npm run test:browser              # without the devnet
npm run test:browser:devnet       # with the devnet running (step 4 above) and the proving keys (step 5):
                                  # deploys a test contract, then runs every test, proofs included,
                                  # and the whole flow end to end with its privacy check and timings
MEASURE=1 DEVNET=1 npm run test:browser -w ui   # also times recording a visit proved on the device (about 10 minutes)
npm run devnet:contract -w backend && SCREENSHOTS=1 DEVNET=1 npm run test:browser -w ui -- e2e/screenshots.spec.ts
                                  # takes doc/screenshots/ again, on a contract of their own (see doc/README.md)
```

The full devnet run takes about 40 minutes, almost all of it real proofs and payments made one after another: why, and how to make it shorter, is in [doc/BROWSER_TESTS_TIMING.md](https://github.com/honoratkablansi/midnight-dapp-dev-planning/blob/main/projects/solutions/telesphoros/doc/BROWSER_TESTS_TIMING.md).

The production page serves the circuits' files and public parameters from `ui/prod/public/zk/` (38 MB), copied there by `npm run zk -w ui` before each build: it needs the proving keys from step 5.

---

## Run the demo on NixOS

NixOS needs a little more setup than other Linux systems: Docker is enabled in the system configuration, and binaries downloaded by npm can't assume the usual Linux file layout. These steps were tested on 2026-10-31 with NixOS 25.11, Nix 2.34.9, rootless Docker 29.9.1 (Compose 5.4.0) and Node.js 22.23.4.

What works as it is on NixOS:

- **The Compact CLI and compiler** are static binaries, so the official installer works without any patching.
- **The native Node.js modules** (the private-state database, the bundler) are loaded by Node itself.

What needs care:

- **Docker** must be enabled in the system configuration.
- **Biome, the linter,** picks a glibc binary that expects `/lib64/ld-linux-x86-64.so.2`, which NixOS doesn't have. The repository's `shell.nix` switches Biome to its static binary instead, or you can enable nix-ld (step 1).

### 1. Enable Docker in the system configuration

Add one of these to `/etc/nixos/configuration.nix`.

**Rootless Docker** (tested; the daemon runs as your user, so you don't need the `docker` group):

```nix
virtualisation.docker.rootless = {
  enable = true;
  setSocketVariable = true; # sets DOCKER_HOST for your user
};
```

**Or the system-wide Docker daemon**, replacing `<your user>` with your user name:

```nix
virtualisation.docker.enable = true;
users.users.<your user>.extraGroups = [ "docker" ];
```

Optionally, also enable nix-ld, so binaries built for other Linux systems run outside `nix-shell` too:

```nix
programs.nix-ld.enable = true;
```

Apply the configuration, then **log out and back in**, so your session picks up `DOCKER_HOST` or the `docker` group:

```sh
sudo nixos-rebuild switch
```

Check that Docker works:

```sh
docker info --format '{{.Name}}: {{.SecurityOptions}}'   # "rootless" appears with rootless Docker
docker compose version
```

With rootless Docker, if `docker info` can't connect, start the daemon with `systemctl --user start docker`.

### 2. Install the Compact CLI and compiler 0.31.1

```sh
curl --proto '=https' --tlsv1.2 -LsSf https://github.com/midnightntwrk/compact/releases/latest/download/compact-installer.sh | sh
~/.local/bin/compact update 0.31.1 --no-set-default
```

The installer puts `compact` in `~/.local/bin`. The development shell below adds that folder to your `PATH`.

### 3. Get the code and enter the development shell

```sh
git clone <repository address> haiti-telemed
cd haiti-telemed
nix-shell
```

`nix-shell` reads the repository's `shell.nix` and gives you Node.js 22, git, curl and the CA certificates npm needs, without changing your system. The first time it downloads them, in about 20 seconds. Run every command below inside this shell. `nix-shell --pure` works too.

### 4. Install the packages and check

```sh
npm install
exit       # leave the shell once and enter it again, so it finds the Biome binary npm just installed
nix-shell
npm run check
```

Until the packages are installed, the shell reminds you of this when you enter it: "After 'npm install', leave this shell and enter it again, so the linter can run on NixOS."

`npm run check` should end with three lines `Tests … passed` (44 contract, 23 backend and 4 web page tests).

### 5. Run the backend and the devnet

```sh
npm run devnet:up          # node, indexer and proof server in Docker; one to two minutes
npm run devnet:status      # all three should show "healthy"
npm run compile:zk         # proving keys; about 3.5 minutes, once
```

Then run the demo on the command line:

```sh
npm run cli -- demo --fresh
```

The steps and expected results are the same as in [Run the demo on a local devnet](#run-the-demo-on-a-local-devnet), step 6a.

### 6. Run the frontend

The web page is built once, then served by the backend:

```sh
npm run build --workspace ui
npm run serve -- --fresh
```

Wait for `Ready on undeployed` in the terminal, then open **http://127.0.0.1:8787** in your browser and press the steps in order, starting with **0. Set up**.

To work on the page itself, run the backend and the Vite development server in two terminals, each inside `nix-shell`:

```sh
npm run serve              # terminal 1: the backend, on port 8787
npm run ui                 # terminal 2: the page, with live reload; open the address Vite prints
```

### 7. Stop

Stop the server with Ctrl+C, then:

```sh
npm run devnet:down        # stops the containers and deletes the devnet's data
rm -rf .demo-data          # its contracts no longer exist
exit                       # leave nix-shell
```

### NixOS problems and fixes

| Symptom | Cause and fix |
| --- | --- |
| `npm run check` fails at the lint step, with an error about the `biome` binary such as `ENOENT` or "No such file or directory" | Biome is running its glibc binary. Run it inside `nix-shell`, after leaving and re-entering it once after `npm install` (step 4), or enable `programs.nix-ld` (step 1) |
| `Cannot connect to the Docker daemon` | Docker isn't enabled, or your session predates the change: check step 1, then log out and back in. With rootless Docker, `systemctl --user start docker` |
| `permission denied` on `/var/run/docker.sock` | With the system-wide daemon, your user isn't in the `docker` group yet: add it (step 1) and log in again |
| `compact: command not found` | `~/.local/bin` isn't on your `PATH`: run the command inside `nix-shell`, or call `~/.local/bin/compact` |
| `npm install` fails with `UNABLE_TO_GET_ISSUER_CERT_LOCALLY`, then "Exit handler never called!" | Node can't find CA certificates. This happens in a `nix-shell --pure` that doesn't provide them: use the repository's `shell.nix`, which includes `pkgs.cacert` |
| `git push` fails with an error about a missing `.gh-wrapped` file under `/nix/store` | Git's credential helper points to a `gh` version a system upgrade removed. Run `gh auth setup-git` again |

---

## Background

Haiti continues to face some of the most severe health disparities in the Western Hemisphere. Rural communities are especially affected due to a combination of systemic challenges: a critical shortage of healthcare professionals (with more than **85% of Haitian medical graduates emigrating**), fragile infrastructure, and limited access to consistent medical services.

The problem is not only medical—it is also infrastructural and social. Persistent poverty, low health literacy, and a deep digital divide constrain access to innovation and care. Current conditions include:
- **60% of Haitians live below $3.65/day** (World Bank, 2023)
- **>40% of youth (15–24) are neither in school, training, nor employment** (UNDP)
- **<2% of schools have functional computer labs** and **rural internet access is <10%** (IHSI)

In response, the **Haitian Resource Development Foundation (HRDF)**—a 501(c)(3) nonprofit established in 1987—launched a telemedicine initiative in **Aquin**, a rural commune in Haiti’s southern peninsula. The pilot began on **May 19, 2025**, and operates across **five healthcare sites**: the Aquin Community Hospital (hub) and four rural satellite clinics. Phase I includes deployment of **Starlink internet**, **solar energy**, and computers, alongside training for frontline staff.

A key differentiator of the initiative is that it is **people-first**, not technology-first. Telemedicine is treated as a tool for dignity and equitable care, and is paired with an intentional sociological research-action approach that studies trust, cultural adaptation, and adoption dynamics.

### Research-driven design

At the center of the initiative is a guiding research question:

> **How do rural populations transition from traditional and empirical medicine to trusting and adopting modern telehealth technologies?**

The project follows an **action research** approach inspired by Kurt Lewin’s iterative cycle (observe → plan → act → evaluate), ensuring the model stays responsive to real community perceptions and barriers as adoption evolves.

### FIU collaboration

**Florida International University (FIU)**—the **fifth-largest university in the United States**—is collaborating on the academic and research components, including support from the **Robert Stempel College of Public Health & Social Work**. The collaboration focuses on sociological research design, ethical alignment (including IRB pathways where applicable), and co-authoring a scientific publication documenting rural health transitions and outcomes. The **State University of Haiti** contributes local academic support in survey design, cultural alignment, and field methodology.

### Why a blockchain MVP here

In low-connectivity environments, maintaining **privacy**, **data integrity**, and **trust** across clinics, institutions, and donors is difficult. This repository focuses on a practical building block: a privacy-preserving pipeline that keeps health data off-chain while still providing tamper-evident verification for audits, research traceability, and institutional accountability.

---

## 1) What this is 

In clinics with spotty internet, staff still need to collect visit data, keep it private, and prove later that nothing was altered.

This MVP lets teams:
- **Work offline** on tablets/phones.
- **Encrypt and store** visit bundles safely in **Iagon**’s decentralized network.
- **Stamp a tiny, private receipt** on the **Cardano** blockchain (an “anchor”) so anyone can verify the data wasn’t tampered with—without seeing private details.

**Why it matters:** Patients keep their privacy. Clinics get an audit trail. Donors and institutions get verifiable integrity.

---

## 2) Who this is for

- **Clinicians & coordinators** – a simple, step-by-step routine (capture → encrypt → upload → anchor).
- **IT/engineers** – scripts, APIs, and wallet tooling to automate the pipeline.
- **Partners & sponsors** – privacy-first architecture with verifiable integrity.

---

## 3) Key principles

- **Privacy first**: PHI stays off-chain. Only anonymous IDs, hashes, sizes, timestamps are anchored.
- **Offline-first**: everything works without internet; syncs when possible.
- **Tamper-evident**: each record’s cryptographic **hash** is anchored on Cardano.
- **Simplicity**: small scripts + a one-page SOP for field use.

---
## 4) How it works (at a glance)

```mermaid
flowchart LR
  A["Tablet capture: JSON, images, audio"] --> B["Encrypt & bundle: ZIP + manifest.json (SHA-256)"]
  B --> C{"Connectivity available?"}
  C -->|No| B
  C -->|Yes| D["Iagon upload: sharded & encrypted"]
  D -->|file_id| E["Cardano anchor: CIP-83 encrypted metadata"]
  E --> F["Audit & verify: hash match + restore drill"]
```
---

## 5) Proposed ecosystem stack

As the Haiti Telemedicine architecture evolves, the broader stack is shaping up around several complementary components:

- **iTERVE** – intended support for palm-based capture of patient vital signs in rural care settings
- **OnDoctor365** – telemedicine interface and clinical workflow expertise layer
- **GameChanger Wallet** – exploratory Cardano-side interaction path for hashing, transaction orchestration, and verifiable integrity workflows
- **Iagon** – decentralized encrypted off-chain storage for medical records and associated files
- **Midnight** – privacy, identity, consent, and access-control layer for sensitive patient data

### Current status
This reflects the proposed target architecture, not a fully implemented production stack.
Some integration details are still being defined, including:
- how iTERVE fits into the broader patient-data workflow
- how records move across capture, hashing, storage, and access-control layers
- how Iagon and Midnight will interoperate within the final privacy-preserving architecture
- how OnDoctor365 interfaces operationally with field and clinical processes

### Next coordination milestone

A cross-team technical alignment meeting is being organized with the following participants and technical roles:
- **OnDoctor365** — telemedicine platform and clinical workflow integration
- **GameChanger** — Cardano-side transaction orchestration, hashing flows, and integrity workflow design
- **Haiti CS data collection and integration team** — field data collection, systems integration, and implementation coordination
- **iTERVE** — palm-based vital-sign capture and device/data integration
- **Iagon** — decentralized encrypted storage architecture, retrieval flows, and data persistence design
- **Midnight** — privacy, identity, consent, and access-control architecture

The goal of this session is to define:
- capture and intake responsibilities
- data handoff points between tools and teams
- integrity and verification workflow requirements
- storage and retrieval responsibilities
- privacy, identity, consent, and access-control requirements

This meeting is intended to inform the next architecture phase, including how the privacy-preserving identity, consent, access-control, and decentralized storage layers should be mapped into the broader system design.

### Design intent

The intended system direction is:

1. **Perform patient triage** and assess the immediate care context.
2. **Capture patient vitals and field data** through appropriate care interfaces and devices.
3. **Generate verifiable integrity artifacts** for auditability and record validation.
4. **Store encrypted records off-chain** using decentralized infrastructure.
5. **Apply privacy, identity, consent, and access control** around sensitive medical information.
6. **Enable telemedicine workflows** that remain practical in low-connectivity environments.

This direction remains aligned with the project’s core rule: **no PHI goes on-chain**.

## 6) Exploratory Cardano-side wallet path: GameChanger Wallet

**Status:** Exploratory / under evaluation

In addition to the current Cardano + Iagon architecture, this project is evaluating **GameChanger Wallet** as a possible **Cardano-side interaction layer** for QR-driven workflows, transaction orchestration, and hash-anchored record verification.

This does **not** change the project’s core privacy model:

- **No PHI goes on-chain**
- Medical records remain **off-chain**
- Cardano is used only for **integrity anchors**, verification, and auditability
- Any QR-based interaction is intended for **workflow access, portability, or verification**, not for exposing private medical data

### Why GameChanger is being evaluated

GameChanger’s public architecture and educational materials suggest a possible fit for this MVP because they emphasize:

- URL/JSON-based dApp and wallet interaction patterns
- QR-mediated user and device flows
- scripting and transaction orchestration
- hash-aware and file-related Cardano workflows

For this repository, that makes GameChanger relevant as a **potential operational layer** for initiating or simplifying Cardano-side integrity actions in low-connectivity healthcare environments.

### Important implementation note

At this stage, this repository does **not** claim:

- a production GameChanger integration
- a turnkey healthcare deployment
- a one-step “medical data hash from just a QR code” implementation

The current position is more conservative: **GameChanger appears to be a feasible component for future Cardano-side workflow design**, pending technical validation, compliance review, and implementation support.

### Reference

- GameChanger education brief: https://gc-education-one-pager.netlify.app/
