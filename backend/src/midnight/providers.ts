import { httpClientProofProvider } from "@midnight-ntwrk/midnight-js-http-client-proof-provider";
import { indexerPublicDataProvider } from "@midnight-ntwrk/midnight-js-indexer-public-data-provider";
import { levelPrivateStateProvider } from "@midnight-ntwrk/midnight-js-level-private-state-provider";
import { NodeZkConfigProvider } from "@midnight-ntwrk/midnight-js-node-zk-config-provider";
import { network } from "./network.js";
import type { WalletContext } from "./wallet.js";

/**
 * The password of the local private-state store. It holds the contract's maintenance key until the
 * authority is renounced, so a public network needs a real one. The SDK requires at least 16
 * characters with 3 of: upper, lower, digit, symbol.
 */
function privateStatePassword(): string {
  const password = process.env.PRIVATE_STATE_PASSWORD;
  if (password) return password;
  if (network.isPublic) throw new Error(`On ${network.networkId}, set PRIVATE_STATE_PASSWORD`);
  return "Local-Devnet-Only-Password-1";
}

/** Midnight.js providers for a contract whose compiled output is in `zkConfigPath`. */
export function createProviders(ctx: WalletContext, zkConfigPath: string, storeName: string) {
  const walletProvider = {
    getCoinPublicKey: () => ctx.shieldedSecretKeys.coinPublicKey,
    getEncryptionPublicKey: () => ctx.shieldedSecretKeys.encryptionPublicKey,
    async balanceTx(tx: Parameters<typeof ctx.wallet.balanceUnboundTransaction>[0], ttl?: Date) {
      const recipe = await ctx.wallet.balanceUnboundTransaction(
        tx,
        { shieldedSecretKeys: ctx.shieldedSecretKeys, dustSecretKey: ctx.dustSecretKey },
        { ttl: ttl ?? new Date(Date.now() + 30 * 60_000) },
      );
      return ctx.wallet.finalizeRecipe(recipe);
    },
    submitTx: (tx: Parameters<typeof ctx.wallet.submitTransaction>[0]) =>
      ctx.wallet.submitTransaction(tx),
  };
  const zkConfigProvider = new NodeZkConfigProvider(zkConfigPath);
  return {
    privateStateProvider: levelPrivateStateProvider({
      privateStateStoreName: storeName,
      accountId: ctx.unshieldedKeystore.getBech32Address().toString(),
      privateStoragePasswordProvider: privateStatePassword,
    }),
    publicDataProvider: indexerPublicDataProvider(network.indexer, network.indexerWS),
    zkConfigProvider,
    proofProvider: httpClientProofProvider(network.proofServer, zkConfigProvider),
    walletProvider,
    midnightProvider: walletProvider,
  };
}
