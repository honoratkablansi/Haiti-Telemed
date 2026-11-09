/*
  One action, up to the proof (doc/PREPROD_UI_FLOW.md, "One action"): read the contract's state,
  build the call in the page with the party's private state, then prove it. Building runs the
  circuit here first, so a call the contract would refuse fails before anything is sent anywhere.

  No wallet is needed: the contract's circuits never use the caller's coin keys, so a page without
  a wallet passes empty ones.
*/
import {
  createUnprovenCallTxFromInitialStates,
  getPublicStates,
} from "@midnight-ntwrk/midnight-js-contracts";
import { setNetworkId } from "@midnight-ntwrk/midnight-js-network-id";
import { CompiledContract } from "@midnight-ntwrk/midnight-js-protocol/compact-js";
import type { UnprovenTransaction } from "@midnight-ntwrk/midnight-js-protocol/ledger";
import { createProofProvider } from "@midnight-ntwrk/midnight-js-types";
import { Contract } from "@telesphoros/contract/managed/telesphoros/contract/index.js";
import { type PrivateState, witnesses } from "@telesphoros/contract/witnesses";
import { toHex } from "../vault";
import { indexerStates } from "./indexer";
import type { ProverHandle } from "./provers";
import { ZK_BASE, zkFiles } from "./zk";

export const CIRCUITS = [
  "registerClinic",
  "approveResearcher",
  "openRequest",
  "recordVisit",
  "createStudy",
  "grantConsent",
  "revokeConsent",
  "proveEligibility",
] as const;
export type CircuitName = (typeof CIRCUITS)[number];

/** Neither key is used by the contract's circuits, which make no coins. */
export const NO_WALLET = {
  coinPublicKey: "00".repeat(32),
  encryptionPublicKey: "00".repeat(32),
};

const compiled = CompiledContract.make("telesphoros", Contract<PrivateState>).pipe(
  CompiledContract.withWitnesses(witnesses as never),
  CompiledContract.withCompiledFileAssets(ZK_BASE),
);

export type CallRequest = {
  readonly networkId: string;
  /** The indexer's GraphQL address, from the wallet or from HRDF's service. */
  readonly indexer: string;
  readonly contract: string;
  readonly circuit: CircuitName;
  readonly args: readonly unknown[];
  readonly privateState: PrivateState;
  readonly fetchFn?: typeof fetch;
};

/** The circuit refused the call: its own message, such as "not the administrator". */
export class RefusedError extends Error {
  constructor(readonly reason: string) {
    super(reason);
    this.name = "RefusedError";
  }
}

/** The contract's message in an error from running a circuit, or null. */
export function refusalOf(err: unknown): string | null {
  // The runtime wraps the assert's error: look at each error in the chain on its own.
  for (
    let e: unknown = err, depth = 0;
    e && depth < 5;
    e = (e as { cause?: unknown }).cause, depth++
  ) {
    const text = e instanceof Error ? e.message : String(e);
    const m = /failed assert: (.+)/.exec(text);
    if (m?.[1]) return m[1].trim();
    // A witness of this contract throws one of these when the party's data doesn't fit.
    for (const known of WITNESS_ERRORS) if (text.includes(known)) return known;
  }
  return null;
}

const WITNESS_ERRORS = [
  "not a registered clinic",
  "not an approved researcher",
  "no visit on this device",
  "the record does not match a recorded visit",
];

/** Runs the circuit against the contract's current state: the unproven transaction. */
export async function buildCall(r: CallRequest): Promise<UnprovenTransaction> {
  // midnight-js reads the network from a global.
  setNetworkId(r.networkId);
  const states = await getPublicStates(indexerStates(r.indexer, r.fetchFn), r.contract);
  try {
    const data = await createUnprovenCallTxFromInitialStates(
      zkFiles(),
      {
        compiledContract: compiled,
        circuitId: r.circuit,
        contractAddress: r.contract,
        args: r.args,
        coinPublicKey: NO_WALLET.coinPublicKey,
        initialContractState: states.contractState,
        initialZswapChainState: states.zswapChainState,
        ledgerParameters: states.ledgerParameters,
        initialPrivateState: r.privateState,
      } as never,
      NO_WALLET.encryptionPublicKey as never,
    );
    return data.private.unprovenTx;
  } catch (err) {
    const reason = refusalOf(err);
    if (reason) throw new RefusedError(reason);
    throw err;
  }
}

/** Proves the transaction: the proven, unpaid transaction, as hex, for whoever pays. */
export async function proveCall(tx: UnprovenTransaction, prover: ProverHandle): Promise<string> {
  const proven = await createProofProvider(prover.proving as never).proveTx(tx as never);
  return toHex(proven.serialize());
}
