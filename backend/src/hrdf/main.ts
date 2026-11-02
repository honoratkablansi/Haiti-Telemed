/**
 * Starts HRDF's service for the production page (service.ts).
 *
 *   CONTRACT_ADDRESS=… npm run hrdf --workspace backend
 *
 * HRDF_PORT          port to listen on (default 8790), on 127.0.0.1 unless HRDF_HOST is set
 * HRDF_ORIGINS       the page's origins allowed to call it, comma separated (required off the devnet)
 * CONTRACT_ADDRESS   the contract it serves
 * MIDNIGHT_NETWORK   as for the demo (default: the local devnet)
 * HRDF_DAILY_LIMIT   how many patients' transactions it pays for per day, UTC (default 200)
 * HRDF_LIMIT_FILE    where to keep today's count, so a restart doesn't start the day over
 *                    (default: hrdf-limit.json in the working directory)
 * WALLET_PHRASE or WALLET_SEED
 *                    HRDF's funded wallet, which pays patients' fees. On the local devnet it
 *                    defaults to the devnet's second pre-funded wallet, so it never spends the same
 *                    DUST as the genesis wallet the tests' stand-in uses.
 */
import { WebSocket } from "ws";
import { network, walletSeed } from "../midnight/network.js";
import { createWallet, ensureDust } from "../midnight/wallet.js";
import { DailyLimit, fileStore } from "./limit.js";
import { createFeeService } from "./service.js";

// The wallet SDK syncs over WebSockets and expects the browser global.
Object.assign(globalThis, { WebSocket });

/** LOCAL DEVNET ONLY: the `dev` preset's second pre-funded wallet. */
const DEVNET_HRDF_SEED = "0000000000000000000000000000000000000000000000000000000000000002";

const contract = process.env.CONTRACT_ADDRESS?.trim().toLowerCase() ?? "";
if (!/^[0-9a-f]{64}$/.test(contract)) throw new Error("set CONTRACT_ADDRESS to the contract");
const port = Number(process.env.HRDF_PORT ?? 8790);
const host = process.env.HRDF_HOST ?? "127.0.0.1";
const originList = (process.env.HRDF_ORIGINS ?? "")
  .split(",")
  .map((s) => s.trim())
  .filter((s) => s !== "");
if (network.isPublic && originList.length === 0) {
  throw new Error(`On ${network.networkId}, set HRDF_ORIGINS to the page's origin`);
}
const origins = originList.length > 0 ? originList : "*";

const perDay = Number(process.env.HRDF_DAILY_LIMIT ?? 200);
const limit = new DailyLimit(
  perDay,
  () => new Date(),
  fileStore(process.env.HRDF_LIMIT_FILE ?? "hrdf-limit.json"),
);

const seed =
  network.isPublic || process.env.WALLET_PHRASE || process.env.WALLET_SEED
    ? walletSeed()
    : DEVNET_HRDF_SEED;
console.log(`HRDF service on ${network.networkId}, for ${contract}. Syncing HRDF's wallet…`);
const ctx = await createWallet(seed);
await ensureDust(ctx);

/** DUST is projected ahead of block time: retry a fee shortfall while the next block lands. */
async function retryOnDust<T>(step: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await step();
    } catch (err) {
      const text = `${err} ${(err as { cause?: unknown }).cause ?? ""}`;
      if (
        !/Not enough Dust|Insufficient Funds|could not balance dust/.test(text) ||
        attempt >= 12
      ) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 5000));
    }
  }
}

const server = createFeeService({
  networkId: network.networkId,
  contract,
  indexer: network.indexer,
  proofServer: network.proofServer,
  origins,
  limit,
  log: (line) => console.log(`${new Date().toISOString()} ${line}`),
  pay: (tx) =>
    retryOnDust(async () => {
      const recipe = await ctx.wallet.balanceUnboundTransaction(
        tx,
        { shieldedSecretKeys: ctx.shieldedSecretKeys, dustSecretKey: ctx.dustSecretKey },
        { ttl: new Date(Date.now() + 30 * 60_000) },
      );
      const finalized = await ctx.wallet.finalizeRecipe(recipe);
      await ctx.wallet.submitTransaction(finalized);
      return finalized.identifiers()[0] ?? "";
    }),
});
server.listen(port, host, () =>
  console.log(
    `HRDF service ready on http://${host}:${port}: pays up to ${perDay} transactions a day, ${limit.remaining()} left today`,
  ),
);

const stop = () => {
  server.close();
  void ctx.wallet.stop().finally(() => process.exit(0));
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
