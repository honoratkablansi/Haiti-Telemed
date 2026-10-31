import type { MerkleTreePath, WitnessContext } from "@midnight-ntwrk/compact-runtime";
import type { Ledger } from "./managed/telesphoros/contract/index.js";

/**
 * What one party keeps on their own device: the administrator, a clinic or a patient. It never
 * goes on-chain; the witnesses below hand parts of it to the proof.
 */
export type PrivateState = {
  /** The party's secret. Its hashes identify the party; the secret itself is never disclosed. */
  readonly secretKey: Uint8Array;
};

type Ctx = WitnessContext<Ledger, PrivateState>;

export const hex = (bytes: Uint8Array) => Buffer.from(bytes).toString("hex");

export const witnesses = {
  secretKey: ({ privateState }: Ctx): [PrivateState, Uint8Array] => [
    privateState,
    privateState.secretKey,
  ],

  clinicPath: (
    { ledger, privateState }: Ctx,
    clinic: Uint8Array,
  ): [PrivateState, MerkleTreePath<Uint8Array>] => {
    const path = ledger.clinics.findPathForLeaf(clinic);
    if (!path) throw new Error("not a registered clinic");
    return [privateState, path];
  },
};

/** A fresh private state with a new random secret. */
export function newPrivateState(random: (n: number) => Uint8Array): PrivateState {
  return { secretKey: random(32) };
}
