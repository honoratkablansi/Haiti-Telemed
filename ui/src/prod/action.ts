/*
  One action that writes to the ledger (doc/PREPROD_UI_FLOW.md, "One action"): build the call in
  the page, prove it with the person's choice, pay and submit, then wait until the ledger shows it.
  The page shows each stage, since a proof can take minutes.
*/

import type { Ledger } from "@telesphoros/contract/managed/telesphoros/contract/index.js";
import type { PrivateState } from "@telesphoros/contract/witnesses";
import { useState } from "react";
import { buildCall, type CircuitName, proveCall, RefusedError } from "./chain/call";
import { payWithHrdf, ServiceError } from "./chain/hrdf";
import { IndexerError } from "./chain/indexer";
import { payWithWallet } from "./chain/pay";
import { openProver } from "./chain/provers";
import { waitForLedger } from "./chain/read";
import { makeProofFile, type ProofFile } from "./proofFile";
import type { Payer, Prover, Settings } from "./settings";
import { type Connection, toWalletError, WalletError } from "./wallet";

export type Stage = "building" | "proving" | "paying" | "confirming";

export type ActionRequest = {
  readonly circuit: CircuitName;
  readonly args: readonly unknown[];
  readonly privateState: PrivateState;
  /** True once the action shows on the ledger. */
  readonly landed: (ledger: Ledger) => boolean;
};

export type ActionContext = {
  readonly settings: Settings;
  readonly connection: Connection | null;
  readonly prover: Prover;
  /** Where to read the ledger (chain/read.ts). */
  readonly readUrl: string;
  /** Who pays: the person's own wallet unless said otherwise. */
  readonly payer?: Payer;
};

export type ActionResult = {
  /** Null when the researcher pays: the action is then a proof file, not yet on the ledger. */
  readonly txId: string | null;
  readonly ledger: Ledger | null;
  readonly proofFile: ProofFile | null;
  /** How long each stage took, in milliseconds. */
  readonly ms: Readonly<Record<Stage, number>>;
};

/** Why an action failed, in a form the page can translate. */
export type ActionFailure =
  | { readonly kind: "refused"; readonly reason: string }
  | { readonly kind: "wallet"; readonly error: WalletError }
  | { readonly kind: "indexer"; readonly detail: string }
  | { readonly kind: "service"; readonly detail: string }
  /** HRDF has paid for all it can today: the patient can try tomorrow or choose another payer. */
  | { readonly kind: "limit" }
  | { readonly kind: "failed"; readonly detail: string };

export function failureOf(err: unknown): ActionFailure {
  if (err instanceof RefusedError) return { kind: "refused", reason: err.reason };
  if (err instanceof WalletError) return { kind: "wallet", error: err };
  if (err instanceof IndexerError) return { kind: "indexer", detail: err.message };
  if (err instanceof ServiceError) {
    return err.status === 429 ? { kind: "limit" } : { kind: "service", detail: err.message };
  }
  const e = err as { type?: unknown } | null;
  if (e?.type === "DAppConnectorAPIError") return { kind: "wallet", error: toWalletError(err) };
  return { kind: "failed", detail: err instanceof Error ? err.message : String(err) };
}

/** Runs an action, paid by whoever `ctx.payer` names. */
export async function runAction(
  request: ActionRequest,
  ctx: ActionContext,
  onStage: (stage: Stage) => void,
): Promise<ActionResult> {
  const payer = ctx.payer ?? "own";
  if (payer === "own" && !ctx.connection) throw new WalletError("none");
  if (payer === "hrdf" && !ctx.settings.hrdfService)
    throw new ServiceError(0, "no HRDF service in this build");
  const ms: Record<Stage, number> = { building: 0, proving: 0, paying: 0, confirming: 0 };
  let t = performance.now();
  const lap = (stage: Stage) => {
    const now = performance.now();
    ms[stage] = now - t;
    t = now;
  };

  onStage("building");
  const unproven = await buildCall({
    networkId: ctx.settings.networkId,
    indexer: ctx.readUrl,
    contract: ctx.settings.contractAddress,
    circuit: request.circuit,
    args: request.args,
    privateState: request.privateState,
  });
  lap("building");

  onStage("proving");
  const prover = await openProver(ctx.prover, {
    connection: ctx.connection,
    service: ctx.settings.hrdfService,
  });
  let proven: string;
  try {
    proven = await proveCall(unproven, prover);
  } finally {
    prover.stop();
  }
  lap("proving");

  if (payer === "researcher") {
    const proofFile = makeProofFile(ctx.settings.networkId, ctx.settings.contractAddress, proven);
    return { txId: null, ledger: null, proofFile, ms };
  }

  onStage("paying");
  const txId =
    payer === "hrdf"
      ? await payWithHrdf(ctx.settings.hrdfService as string, proven)
      : await payWithWallet(ctx.connection as Connection, proven);
  lap("paying");

  onStage("confirming");
  const ledger = await waitForLedger(ctx.readUrl, ctx.settings.contractAddress, request.landed);
  lap("confirming");
  return { txId, ledger, proofFile: null, ms };
}

/** An action's state for a page: the stage while it runs, then its result or failure. */
export function useAction() {
  const [stage, setStage] = useState<Stage | null>(null);
  const [failure, setFailure] = useState<ActionFailure | null>(null);
  const [result, setResult] = useState<ActionResult | null>(null);

  const run = async (request: ActionRequest, ctx: ActionContext): Promise<ActionResult | null> => {
    setFailure(null);
    setResult(null);
    try {
      const r = await runAction(request, ctx, setStage);
      setResult(r);
      return r;
    } catch (err) {
      setFailure(failureOf(err));
      return null;
    } finally {
      setStage(null);
    }
  };
  const reset = () => {
    setFailure(null);
    setResult(null);
  };
  return { stage, failure, result, run, reset, busy: stage !== null };
}
