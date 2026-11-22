# Toolchain versions

The demo is built on the **stable Midnight line**: the versions today's networks run. Every version below was checked with `npm view` and by compiling, testing and deploying to a local devnet on 2026-10-31.

| Part | Version | Why |
| --- | --- | --- |
| Node.js | 22 or later | Required by Midnight.js |
| Compact CLI | 0.5.3 | Installs and selects compilers |
| Compact compiler | 0.31.1 (language 0.23) | Newest compiler whose output runs on `compact-runtime` 0.16.0 |
| `@midnight-ntwrk/compact-runtime` | 0.16.0 | The runtime Midnight.js 4.1.1 depends on |
| `@midnight-ntwrk/onchain-runtime-v3` | 3.0.0, forced with an npm `overrides` entry | Midnight.js pins 3.0.0, while `compact-runtime` accepts `^3.0.0` and would otherwise pull a newer copy. Two copies make ledger values fail `instanceof` checks |
| Midnight.js (`@midnight-ntwrk/midnight-js-*`) | 4.1.1 | Latest stable SDK |
| `@midnight-ntwrk/wallet-sdk` | 1.2.0 | Newest stable release. npm's `latest` tag still points at 1.1.0, but 1.2.0 was released after it and isn't deprecated |
| Devnet node | `midnightntwrk/midnight-node:1.0.0` | Stable node image |
| Devnet indexer | `midnightntwrk/indexer-standalone:4.3.3` | Stable indexer image |
| Proof server | `midnightntwrk/proof-server:8.1.0` | Matches ledger v8, which Midnight.js 4.1.1 uses |

## Why not the newest compiler

`compact check` reports 0.35.0 as the newest compiler. Each compiler emits code for one exact runtime version:

| Compiler | Language | Runtime it needs | Ledger line |
| --- | --- | --- | --- |
| **0.31.1** | **0.23** | **0.16.0** | **v8 (stable)** |
| 0.34.0 | 0.26 | 0.19.0 | v9 (release candidate) |
| 0.35.0 | 0.27 | 0.20.0 | v9 (release candidate) |

Runtime 0.19 and later run on ledger v9. Only the release candidates of Midnight.js 5 support them, and there are no stable devnet images for that line yet. The compile script (`contract/scripts/compile.mjs`) pins the compiler with `compact compile +0.31.1`, so every run uses the same one.

## Upgrading

When Midnight.js 5 and ledger v9 become stable, move the whole line together: the compiler in `contract/scripts/compile.mjs`, `compact-runtime`, the Midnight.js packages, the wallet SDK and the devnet images. Check every version with `npm view`, then compile, test and run the end-to-end demo. Don't upgrade one part alone.

For what moving the solution to Rust would involve, see [comparisons/RUST_IMPLEMENTATION.md](comparisons/RUST_IMPLEMENTATION.md).
