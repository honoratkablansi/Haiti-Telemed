# Implementing Telesphoros in Rust

Could the whole solution be written in Rust instead of TypeScript? This page sets out what Rust can and can't do on Midnight today, and the steps a move would take.

**Short answer: not entirely.** Most of the code can move to Rust. Two parts can't:

- **The contract stays in Compact.** Compact is the only language that compiles to Midnight's circuits.
- **Some JavaScript still runs.** The Compact compiler outputs the circuit files (ZKIR) and a generated `contract/index.js`. It has no Rust output. That generated JavaScript is the only code that runs a circuit and its witnesses to build what the prover needs (the "proof preimage"). The Rust ledger crates can check and prove a preimage, but they can't produce one. Midnight's own Rust toolkit in `midnight-node` has the same limit: for user contracts, it starts Node to run `toolkit-js`.

So a realistic target is **a Rust application with a small JavaScript core**, not zero JavaScript.

## What exists in Rust today

Checked against the source code on GitHub and the crates.io API on 2026-11-21.

| Need | In Rust? | Where |
| --- | --- | --- |
| Building transactions, zswap, on-chain runtime | Yes, on crates.io (Apache-2.0) | `midnight-ledger-v9` 1.0.2, `midnight-zswap` 9.0.1, `midnight-onchain-runtime` 4.0.1 |
| Proving inside your own process | Yes | `midnight-transient-crypto` (`ProvingProvider`). The proof server is a thin wrapper around it |
| Reading ZKIR | Yes | `midnight-zkir` 3.2.1 |
| Wallet (HD keys, shielded, unshielded, dust) | Only inside `midnight-node`, in a crate named `helpers/unsafe` | Not published. It would be a git dependency, and it isn't meant as a public API |
| Indexer client | No published client | One would be generated from the indexer's GraphQL schema |
| Node RPC | Possible with `subxt` | The node's metadata crate isn't published |
| Running a compiled contract off-chain | **No** | Only the generated JavaScript does this |

**Version catch:** the published crates are for **ledger v9**. The demo runs on **ledger v8** (proof server 8.1.0, node 1.0.0, Midnight.js 4.1.1), and v9 is still a release candidate (see [TOOLCHAIN.md](../TOOLCHAIN.md)). Moving to Rust therefore also means moving the whole line to v9 at once.

## Steps

1. **Upgrade to v9 first, still in TypeScript.** Move the compiler, `compact-runtime`, Midnight.js 5 and the devnet images together, as [TOOLCHAIN.md](../TOOLCHAIN.md#upgrading) describes. This gives a working baseline on the same ledger as the Rust crates.
2. **Record reference outputs.** Use the contract and backend tests and the transactions saved in `backend/src/hrdf/fixtures/*.hex` as known-good examples. Each Rust step must reproduce them byte for byte.
3. **Decide how the contract's JavaScript will run.**
   - **Option A (recommended):** embed a JavaScript engine such as `deno_core` and run `contract/index.js` with `compact-runtime` inside the Rust process. The witnesses are written in Rust and exposed to the JavaScript. This always stays in step with the compiler.
   - **Option B:** run the JavaScript as a small Node sidecar, the way Midnight's toolkit does. Simpler, but it's a second process.
   - **Option C:** rewrite each circuit's logic by hand in Rust so it produces the preimage directly. This is pure Rust, but it's fragile: any change to the contract or the compiler can silently break it. Its feasibility hasn't been checked.
4. **Rust core crate.** Use `midnight-ledger-v9` for building, balancing and serializing transactions, and `ProvingProvider` for proving in-process (so the proof server becomes optional). Load the proving keys from `contract/managed/.../keys`.
5. **Wallet.** Either depend on the unpublished wallet code in `midnight-node` through git (pinned to a commit), or write key derivation with the `bip39` crate on top of the ledger crates. This is the riskiest step: coin sync and dust registration are where differences from the official SDK will show up.
6. **Chain access.** Write a typed GraphQL client for the indexer (with `cynic` or `graphql_client`) and use `subxt` to submit transactions to the node.
7. **Backend services.** Move the HTTP API (`backend/src/http`), the HRDF service, the encrypted storage (`backend/src/storage`) and the CLI to Rust: `axum` for HTTP, RustCrypto crates matching the ciphers used from `@noble/*` today, and `clap` for the CLI.
8. **Browser (optional and hardest).** The UI could be rewritten in Leptos or Dioxus compiled to wasm. But the Lace wallet connector (`window.midnight`) is a JavaScript API, so it would still be called through `wasm-bindgen`. Proving in the browser has only demo code, which its own README calls "not production code", and no pure-Rust browser example was found. Keeping the React UI and pointing it at the Rust backend is the safer choice.
9. **Prove it works.** Run the same end-to-end demo on a v9 devnet and then on Preprod, and compare the results with step 2.

## Recommendation

Option A, keep the React UI, and move the backend and services to Rust. That puts nearly all the code in Rust and relies on the official generated JavaScript for the one job nothing else can do. Before committing to the full move, do a short trial: one circuit (for example `grantConsent`) run from Rust through `deno_core` and proved on a v9 devnet.

## Limits of this page

- The Compact source checked is the current `main` branch (toolchain 0.36.x), not compiler 0.31.1.
- Options A and C are inferred from the code. Neither has been built or tested.
- Source commits read: `LFDT-Minokawa/compact@5184e63`, `midnightntwrk/midnight-ledger@fc48053`, `midnightntwrk/midnight-node@989ee21`, `midnightntwrk/midnight-indexer@feff9a8`.
