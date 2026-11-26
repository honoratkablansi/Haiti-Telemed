import { Buffer } from "node:buffer";
import * as ledger from "@midnight-ntwrk/midnight-js-protocol/v9";
import {
  createKeystore,
  DustWallet,
  NoOpTransactionHistoryStorage,
  PublicKey,
  ShieldedWallet,
  UnshieldedWallet,
  WalletFacade,
  WalletSeeds,
  WalletTransaction,
} from "@midnightntwrk/wallet-sdk";
import * as Rx from "rxjs";
import { network } from "./network.js";

/**
 * Everything a wallet starts from, derived from one master seed (hex): the three per-wallet seeds
 * the wallet SDK starts from, and the keys the DApp needs to name the wallet and sign for it.
 * Deriving them starts nothing, so it also serves the offline stand-in wallet.
 */
export function deriveKeys(seed: string, networkId: string = network.networkId) {
  const seeds = WalletSeeds.fromMasterSeed(Buffer.from(seed, "hex"));
  return {
    seeds,
    shieldedSecretKeys: ledger.ZswapSecretKeys.fromSeed(seeds.shielded),
    dustSecretKey: ledger.DustSecretKey.fromSeed(seeds.dust),
    unshieldedKeystore: createKeystore({ kind: "schnorr", secret: seeds.unshielded }, networkId),
  };
}

export type WalletContext = Awaited<ReturnType<typeof createWallet>>;

/** Builds and starts a wallet on the chosen network. Call `waitForSyncedState()` before using it. */
export async function createWallet(seed: string) {
  const keys = deriveKeys(seed);
  const { seeds, unshieldedKeystore } = keys;

  const wallet = await WalletFacade.init({
    configuration: {
      networkId: network.networkId,
      indexerClientConnection: {
        indexerHttpUrl: network.indexer,
        indexerWsUrl: network.indexerWS,
      },
      provingServerUrl: new URL(network.proofServer),
      relayURL: new URL(network.node),
      txHistoryStorage: new NoOpTransactionHistoryStorage(),
      costParameters: { additionalFeeOverhead: 300_000_000_000_000n, feeBlocksMargin: 5 },
    },
    shielded: async (config) => ShieldedWallet(config).startWithSeed(seeds.shielded),
    unshielded: async (config) =>
      UnshieldedWallet(config).startWithPublicKey(PublicKey.fromKeyStore(unshieldedKeystore)),
    dust: async (config) => DustWallet(config).startWithSeed(seeds.dust),
  });
  await wallet.start(seeds);
  return { wallet, ...keys };
}

/** A proven transaction that still needs a wallet to pay its fee, as the proof provider returns it. */
export type ProvenTransaction = ledger.Transaction<
  ledger.SignatureEnabled,
  ledger.Proof,
  ledger.PreBinding
>;

/** The protocol version the wallet is on: the SDK stamps every transaction it takes with one. */
async function protocolVersion(ctx: WalletContext) {
  return (await Rx.firstValueFrom(ctx.wallet.state())).activeProtocolVersion;
}

/**
 * Pays the fee of a proven transaction from the wallet's DUST, signs it and binds it: the result
 * (as bytes) is ready to submit. The wallet SDK takes and returns handles that carry the protocol
 * version they were built for, so the transaction is sealed in one on the way in.
 */
export async function balanceProven(
  ctx: WalletContext,
  tx: ProvenTransaction,
  ttl: Date,
): Promise<Uint8Array> {
  const handle = WalletTransaction.adopt("Unbound", tx, await protocolVersion(ctx));
  const recipe = await ctx.wallet.balanceUnboundTransaction(handle, { ttl });
  const signed = await ctx.wallet.signRecipe(recipe, (data) =>
    ctx.unshieldedKeystore.signDataAsync(data),
  );
  return (await ctx.wallet.finalizeRecipe(signed)).serialize();
}

/** Submits a transaction `balanceProven` returned; returns its ID. */
export async function submitBalanced(ctx: WalletContext, bytes: Uint8Array): Promise<string> {
  const tx = ledger.Transaction.deserialize<ledger.SignatureEnabled, ledger.Proof, ledger.Binding>(
    "signature",
    "proof",
    "binding",
    bytes,
  );
  return ctx.wallet.submitTransaction(
    WalletTransaction.adopt("Finalized", tx, await protocolVersion(ctx)),
  );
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
      (payload) => ctx.unshieldedKeystore.signDataAsync(payload),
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
