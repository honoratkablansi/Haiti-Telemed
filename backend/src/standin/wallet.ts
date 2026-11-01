/**
 * A stand-in wallet for automated browser tests: it answers the DApp Connector calls
 * (@midnight-ntwrk/dapp-connector-api 4) the way a wallet extension such as Lace would, from a
 * wallet run here with the wallet SDK. The browser tests put it in the page as `window.midnight`
 * (ui/e2e/standin.ts), so the production page is tested against a real wallet without an
 * extension.
 *
 * LOCAL DEVNET AND TESTS ONLY. It approves every request without asking anyone, so it must never
 * hold a funded wallet on a public network.
 *
 * Offline, it only derives its keys and addresses: enough to test connecting. Live, it also syncs
 * with the devnet, so it can report balances and balance, pay and submit transactions.
 */
import { Buffer } from "node:buffer";
import * as ledger from "@midnight-ntwrk/midnight-js-protocol/ledger";
import {
  createKeystore,
  DustAddress,
  MidnightBech32m,
  Roles,
  ShieldedAddress,
  ShieldedCoinPublicKey,
  ShieldedEncryptionPublicKey,
} from "@midnight-ntwrk/wallet-sdk";
import * as Rx from "rxjs";
import { network } from "../midnight/network.js";
import { createWallet, deriveKeys, ensureDust, type WalletContext } from "../midnight/wallet.js";

/** The DApp Connector's error, as the page receives it. */
export type ApiError = {
  code: "InternalError" | "Rejected" | "InvalidRequest" | "PermissionRejected" | "Disconnected";
  reason: string;
};

/** Each answer is a value or an error, never a thrown exception: the page rebuilds the error. */
export type Answer = { ok: true; value: unknown } | { ok: false; error: ApiError };

/** Big integers cross to the page tagged, since the binding carries JSON. */
const tag = (value: unknown): unknown =>
  JSON.parse(
    JSON.stringify(value, (_k, v) => (typeof v === "bigint" ? { $bigint: v.toString() } : v)),
  );

export type StandinOptions = {
  /** Hex seed. Defaults to the devnet's genesis wallet, funded on the devnet only. */
  readonly seed: string;
  /** Sync with the devnet, to report balances and pay for transactions. */
  readonly live?: boolean;
  /** The network the wallet says it is on. Defaults to the backend's (MIDNIGHT_NETWORK). */
  readonly networkId?: string;
};

export class StandinWallet {
  /** Set by a test: the next `connect` is declined, as if the person said no. */
  declineNext = false;
  /** Every call the page made, in order, for tests to check. */
  readonly calls: string[] = [];
  private connected = false;

  private constructor(
    readonly networkId: string,
    private readonly addresses: {
      shieldedAddress: string;
      shieldedCoinPublicKey: string;
      shieldedEncryptionPublicKey: string;
      unshieldedAddress: string;
      dustAddress: string;
    },
    private readonly live: WalletContext | null,
  ) {}

  static async create(options: StandinOptions): Promise<StandinWallet> {
    const networkId = options.networkId ?? network.networkId;
    const keys = deriveKeys(options.seed);
    const zswap = ledger.ZswapSecretKeys.fromSeed(keys[Roles.Zswap]);
    const dust = ledger.DustSecretKey.fromSeed(keys[Roles.Dust]);
    const shielded = new ShieldedAddress(
      new ShieldedCoinPublicKey(Buffer.from(zswap.coinPublicKey, "hex")),
      new ShieldedEncryptionPublicKey(Buffer.from(zswap.encryptionPublicKey, "hex")),
    );
    const addresses = {
      shieldedAddress: MidnightBech32m.encode(networkId, shielded).asString(),
      shieldedCoinPublicKey: zswap.coinPublicKey,
      shieldedEncryptionPublicKey: zswap.encryptionPublicKey,
      unshieldedAddress: createKeystore(keys[Roles.NightExternal], networkId)
        .getBech32Address()
        .asString(),
      dustAddress: DustAddress.encodePublicKey(networkId, dust.publicKey),
    };
    let live: WalletContext | null = null;
    if (options.live) {
      live = await createWallet(options.seed);
      await ensureDust(live);
    }
    return new StandinWallet(networkId, addresses, live);
  }

  async stop(): Promise<void> {
    await this.live?.wallet.stop();
  }

  /** Answers one DApp Connector call from the page. */
  async handle(method: string, args: unknown[]): Promise<Answer> {
    this.calls.push(method);
    try {
      return { ok: true, value: tag(await this.answer(method, args)) };
    } catch (err) {
      if (err && typeof err === "object" && "code" in err && "reason" in err) {
        return { ok: false, error: err as ApiError };
      }
      return {
        ok: false,
        error: { code: "InternalError", reason: err instanceof Error ? err.message : String(err) },
      };
    }
  }

  private needLive(): WalletContext {
    if (!this.live)
      throw { code: "InternalError", reason: "the stand-in wallet is offline" } satisfies ApiError;
    return this.live;
  }

  private synced() {
    return Rx.firstValueFrom(
      this.needLive()
        .wallet.state()
        .pipe(Rx.filter((s) => s.isSynced)),
    );
  }

  private async answer(method: string, args: unknown[]): Promise<unknown> {
    if (method === "connect") {
      if (this.declineNext) {
        this.declineNext = false;
        throw { code: "Rejected", reason: "The user declined the connection" } satisfies ApiError;
      }
      this.connected = true;
      return null;
    }
    if (!this.connected) throw { code: "Disconnected", reason: "not connected" } satisfies ApiError;

    switch (method) {
      case "hintUsage":
        return null;
      case "getConnectionStatus":
        return { status: "connected", networkId: this.networkId };
      case "getConfiguration":
        return {
          indexerUri: network.indexer,
          indexerWsUri: network.indexerWS,
          substrateNodeUri: network.node,
          proverServerUri: network.proofServer,
          networkId: this.networkId,
        };
      case "getShieldedAddresses":
        return {
          shieldedAddress: this.addresses.shieldedAddress,
          shieldedCoinPublicKey: this.addresses.shieldedCoinPublicKey,
          shieldedEncryptionPublicKey: this.addresses.shieldedEncryptionPublicKey,
        };
      case "getUnshieldedAddress":
        return { unshieldedAddress: this.addresses.unshieldedAddress };
      case "getDustAddress":
        return { dustAddress: this.addresses.dustAddress };
      case "getShieldedBalances":
        return (await this.synced()).shielded.balances;
      case "getUnshieldedBalances":
        return (await this.synced()).unshielded.balances;
      case "getDustBalance": {
        const balance = (await this.synced()).dust.balance(new Date());
        return { cap: balance, balance };
      }
      case "balanceUnsealedTransaction": {
        const ctx = this.needLive();
        const tx = ledger.Transaction.deserialize<
          ledger.SignatureEnabled,
          ledger.Proof,
          ledger.PreBinding
        >("signature", "proof", "pre-binding", Buffer.from(String(args[0]), "hex"));
        const recipe = await ctx.wallet.balanceUnboundTransaction(
          tx,
          { shieldedSecretKeys: ctx.shieldedSecretKeys, dustSecretKey: ctx.dustSecretKey },
          { ttl: new Date(Date.now() + 30 * 60_000) },
        );
        const done = await ctx.wallet.finalizeRecipe(recipe);
        return { tx: Buffer.from(done.serialize()).toString("hex") };
      }
      case "submitTransaction": {
        const ctx = this.needLive();
        const tx = ledger.Transaction.deserialize<
          ledger.SignatureEnabled,
          ledger.Proof,
          ledger.Binding
        >("signature", "proof", "binding", Buffer.from(String(args[0]), "hex"));
        await ctx.wallet.submitTransaction(tx);
        return null;
      }
      default:
        throw {
          code: "InvalidRequest",
          reason: `the stand-in wallet doesn't support ${method}`,
        } satisfies ApiError;
    }
  }
}

/**
 * The script the browser tests run in the page before it loads: it puts the stand-in in
 * `window.midnight`, forwarding each call to `bindingName`, and rebuilds the connector's errors and
 * big integers on the way back.
 */
export const standinPageScript = (bindingName: string, apiVersion = "4.0.1") => `(() => {
  const revive = (_k, v) =>
    v && typeof v === "object" && Object.keys(v).length === 1 && typeof v.$bigint === "string"
      ? BigInt(v.$bigint)
      : v;
  const call = async (method, args) => {
    const answer = await window[${JSON.stringify(bindingName)}](method, args);
    if (answer.ok) return JSON.parse(JSON.stringify(answer.value ?? null), revive);
    const e = new Error(answer.error.reason);
    e.type = "DAppConnectorAPIError";
    e.code = answer.error.code;
    e.reason = answer.error.reason;
    throw e;
  };
  const methods = [
    "getShieldedBalances", "getUnshieldedBalances", "getDustBalance", "getShieldedAddresses",
    "getUnshieldedAddress", "getDustAddress", "getTxHistory", "balanceUnsealedTransaction",
    "balanceSealedTransaction", "makeTransfer", "makeIntent", "signData", "submitTransaction",
    "getConfiguration", "getConnectionStatus", "hintUsage",
  ];
  const api = Object.fromEntries(methods.map((m) => [m, (...args) => call(m, args)]));
  window.midnight = window.midnight || {};
  window.midnight.standin = Object.freeze({
    rdns: "test.telesphoros.standin",
    name: "Stand-in wallet",
    icon: "data:,",
    apiVersion: ${JSON.stringify(apiVersion)},
    connect: async (networkId) => {
      await call("connect", [networkId]);
      return api;
    },
  });
})();`;
