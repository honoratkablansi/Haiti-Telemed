# Why the browser tests take 40 minutes

`npm run test:browser:devnet` runs every browser test of the production page on a freshly deployed devnet contract. It takes about 40 minutes, or about 57 with the screenshots (`SCREENSHOTS=1`). Almost all of that is real proofs and real payments on the devnet, run one after another. The measurements below are from the run of 3 November 2026 (#38), on this laptop.

## Table of contents

- [Where the time goes](#where-the-time-goes)
- [Why each transaction is slow](#why-each-transaction-is-slow)
- [Why the tests run one at a time](#why-the-tests-run-one-at-a-time)
- [How to make it shorter](#how-to-make-it-shorter)

## Where the time goes

| Tests | Time | What they do |
| --- | --- | --- |
| Before the tests start | About 3–4 min | Deploying a fresh contract, building the page, starting HRDF's service |
| 25 fast checks (`accessibility`, `foundations`) | Under 2 min in total | Pages only, no transactions |
| `researcher` | 14.7 min (5.7 min run again, see #39) | Several answers, each proved and paid |
| `screenshots` | 9.8 min | The whole flow with two patients; only with `SCREENSHOTS=1` |
| `end-to-end` | 8.4 min | Every party, the whole flow, with the privacy check and timings |
| `proving` | 7.9 min | One call proved on the device, with the wallet and with the service |
| `patient` | 6.1 min | Consent, three answers with each payer, withdrawing, on a phone |
| `parties` | 5.1 min | A clinic registered with a proof made on the device, a study, a visit |
| `reports` | 1.4 min | What the logic reports, and a failed payment retried |

## Why each transaction is slow

The tests make about 40 real transactions. Each one goes through three stages:

| Stage | With HRDF's proving service | On the device or the wallet |
| --- | --- | --- |
| Making the proof | About 8–30 s | **About 150 s** |
| Paying | **About 23–24 s, every time** | The same |
| Reaching the ledger | About 2 s | The same |

From the run's own timings:
- `registerClinic` on the device: proof 155 s, payment 24.1 s, ledger 2.3 s.
- `recordVisit` with the service: proof 29.4 s, payment 23.3 s, ledger 2.3 s.
- `proving.spec.ts`, the same call proved three ways:
  - on the device, 148 s;
  - with the wallet, 156 s;
  - with the service, 7.6 s.
  - Each payment took 23–24 s.

So 40 transactions at 30–60 s each, plus three proofs made on the device at about 2.5 minutes each, add up to about 35 minutes.

The proofs made on the device are slow on purpose: those tests show that proving in the browser works ([PREPROD_UI.md](PREPROD_UI.md), "Who proves").

The payment takes about the same 23 s whoever pays: the stand-in wallet or HRDF's service. That suggests the devnet waiting for a block plus the wallet syncing again. **This hasn't been measured.**

## Why the tests run one at a time

The Playwright configuration has `workers: 1` (`ui/playwright.config.ts`). All the tests pay with the same two funded devnet wallets:
- the stand-in wallet, for the administrator, the clinic and the researcher;
- HRDF's sponsor wallet.

Run in parallel, two transactions could try to spend the same coins.

## How to make it shorter

1. **Run only what a change needs.** `npm run test:browser`, without the devnet, takes about 3 minutes. One spec on the devnet takes 6–8 minutes, for example:

   ```sh
   DEVNET=1 npm run test:browser -w ui -- e2e/patient.spec.ts
   ```

   The full run is needed only before merging.
2. **Leave out the screenshots** unless they're being taken again: that saves about 10 minutes.
3. **Prove on the device only in `proving.spec.ts`.** `parties.spec.ts` also proves its clinic registration on the device. Moving it to HRDF's service would save about 2 minutes, but that test would then no longer check the built page's proving worker.
4. **Find out where the payment's 23 seconds go.** If most of it is the wallet syncing rather than waiting for a block, cutting it would speed up every transaction. That could save 10 minutes or more across the run.
5. **Give each spec its own funded wallets, and run the specs in parallel.** This is the biggest saving, perhaps down to 15–20 minutes. It needs more devnet wallets, funded at the start of each run.

Options 1 and 2 cost nothing. Option 4 is the one most worth looking into next.
