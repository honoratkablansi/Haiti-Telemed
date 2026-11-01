import { Buffer } from "node:buffer";
import { getNetworkId, setNetworkId } from "@midnight-ntwrk/midnight-js-network-id";
import * as ledger from "@midnight-ntwrk/midnight-js-protocol/ledger";
import {
  createKeystore,
  DustWallet,
  HDWallet,
  NoOpTransactionHistoryStorage,
  PublicKey,
  Roles,
  ShieldedWallet,
  UnshieldedWallet,
  WalletFacade,
} from "@midnight-ntwrk/wallet-sdk";
import * as Rx from "rxjs";
import { network } from "./network.js";

export function deriveKeys(seed: string) {
  const hd = HDWallet.fromSeed(Buffer.from(seed, "hex"));
  if (hd.type !== "seedOk") throw new Error("Invalid seed");
  const result = hd.hdWallet
    .selectAccount(0)
    .selectRoles([Roles.Zswap, Roles.NightExternal, Roles.Dust])
    .deriveKeysAt(0);
  if (result.type !== "keysDerived") throw new Error("Key derivation failed");
  hd.hdWallet.clear();
  return result.keys;
}

export type WalletContext = Awaited<ReturnType<typeof createWallet>>;

/** Builds and starts a wallet on the chosen network. Call `waitForSyncedState()` before using it. */
export async function createWallet(seed: string) {
  setNetworkId(network.networkId);
  const keys = deriveKeys(seed);
  const networkId = getNetworkId();
  const shieldedSecretKeys = ledger.ZswapSecretKeys.fromSeed(keys[Roles.Zswap]);
  const dustSecretKey = ledger.DustSecretKey.fromSeed(keys[Roles.Dust]);
  const unshieldedKeystore = createKeystore(keys[Roles.NightExternal], networkId);

  const wallet = await WalletFacade.init({
    configuration: {
      networkId,
      indexerClientConnection: {
        indexerHttpUrl: network.indexer,
        indexerWsUrl: network.indexerWS,
      },
      provingServerUrl: new URL(network.proofServer),
      relayURL: new URL(network.node),
      txHistoryStorage: new NoOpTransactionHistoryStorage(),
      costParameters: { additionalFeeOverhead: 300_000_000_000_000n, feeBlocksMargin: 5 },
    },
    shielded: async (config) => ShieldedWallet(config).startWithSecretKeys(shieldedSecretKeys),
    unshielded: async (config) =>
      UnshieldedWallet(config).startWithPublicKey(PublicKey.fromKeyStore(unshieldedKeystore)),
    dust: async (config) =>
      DustWallet(config).startWithSecretKey(
        dustSecretKey,
        ledger.LedgerParameters.initialParameters().dust,
      ),
  });
  await wallet.start(shieldedSecretKeys, dustSecretKey);
  return { wallet, shieldedSecretKeys, dustSecretKey, unshieldedKeystore };
}

/** Registers the wallet's NIGHT for DUST generation (DUST pays fees) and waits for DUST. */
export async function ensureDust(
  ctx: WalletContext,
  // DUST accrues over time from registered NIGHT; on a public network the first fee can take longer.
  timeoutMs = (network.isPublic ? 30 : 5) * 60_000,
): Promise<void> {
  const synced = () => Rx.firstValueFrom(ctx.wallet.state().pipe(Rx.filter((s) => s.isSynced)));
  const state = await synced();
  const unregistered = state.unshielded.availableCoins.filter(
    (c) => !c.meta?.registeredForDustGeneration,
  );
  if (unregistered.length > 0) {
    // The signing callback already signs every input; signing the recipe again is rejected.
    const recipe = await ctx.wallet.registerNightUtxosForDustGeneration(
      unregistered,
      ctx.unshieldedKeystore.getPublicKey(),
      (payload) => ctx.unshieldedKeystore.signData(payload),
    );
    await ctx.wallet.submitTransaction(await ctx.wallet.finalizeRecipe(recipe));
  }
  if (state.dust.balance(new Date()) === 0n) {
    await Rx.firstValueFrom(
      ctx.wallet.state().pipe(
        Rx.filter((s) => s.isSynced && s.dust.balance(new Date()) > 0n),
        Rx.timeout({ first: timeoutMs }),
      ),
    );
  }
}

/** Logs how far each part of the wallet has synced, every `everyMs`, until unsubscribed. */
export function logSyncProgress(ctx: WalletContext, everyMs = 30_000): Rx.Subscription {
  return ctx.wallet
    .state()
    .pipe(Rx.throttleTime(everyMs))
    .subscribe((s) => {
      const z = s.shielded.progress;
      const d = s.dust.progress;
      const u = s.unshielded.progress;
      console.log(
        `  sync: shielded ${z.appliedIndex}/${z.highestIndex}, dust ${d.appliedIndex}/${d.highestIndex}, ` +
          `unshielded ${u.appliedId}/${u.highestTransactionId}${z.isConnected ? "" : " (disconnected)"}`,
      );
    });
}
