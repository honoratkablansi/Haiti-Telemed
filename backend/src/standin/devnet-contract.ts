/**
 * Deploys a fresh Telesphoros contract on the local devnet for the production page's browser
 * tests, and writes its address and the administrator's secret to ui/e2e/.devnet.json, which the
 * tests read (and which is not committed). The devnet's genesis wallet pays.
 *
 * LOCAL DEVNET ONLY: the secret is written to a file in plain text.
 *
 *   npm run devnet:contract --workspace backend
 */
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { pureCircuits } from "@telesphoros/contract";
import { ASSETS } from "../demo/connect.js";
import { MidnightExecutor } from "../demo/midnight-executor.js";
import { GENESIS_SEED, network } from "../midnight/network.js";
import { createWallet, ensureDust } from "../midnight/wallet.js";

if (network.isPublic) throw new Error("devnet:contract is for the local devnet only");

const OUT = join(import.meta.dirname, "..", "..", "..", "ui", "e2e", ".devnet.json");

const started = Date.now();
const adminSecret = new Uint8Array(randomBytes(32));
const ctx = await createWallet(GENESIS_SEED);
try {
  await ensureDust(ctx);
  const executor = new MidnightExecutor(
    network.networkId,
    ctx,
    ASSETS,
    `devnet-contract-${Date.now()}`,
  );
  const address = await executor.deploy(
    { secretKey: adminSecret, visit: null },
    pureCircuits.adminId(adminSecret),
  );
  writeFileSync(
    OUT,
    `${JSON.stringify(
      {
        networkId: network.networkId,
        contractAddress: address,
        adminSecret: Buffer.from(adminSecret).toString("hex"),
        indexer: network.indexer,
        proofServer: network.proofServer,
      },
      null,
      2,
    )}\n`,
  );
  console.log(`Deployed ${address} in ${Math.round((Date.now() - started) / 1000)} s: ${OUT}`);
} finally {
  await ctx.wallet.stop();
}
process.exit(0);
