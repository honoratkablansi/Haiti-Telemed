/*
  Where the page reads the ledger: through the indexer the person's wallet is connected to, or,
  for a patient without a wallet, through HRDF's service, which passes the page's one query on to
  the indexer (on Preprod the indexer needs an access key that can't be put in a public page).
*/
import type { Ledger } from "@telesphoros/contract/managed/telesphoros/contract/index.js";
import type { Settings } from "../settings";
import type { Connection } from "../wallet";
import { readLedger } from "./indexer";

/** The indexer address to read from, or null when there is none: no wallet and no HRDF service. */
export const readUrlOf = (settings: Settings, connection: Connection | null): string | null =>
  connection?.config.indexerUri ??
  (settings.hrdfService ? `${settings.hrdfService}/v1/indexer` : null);

/** Reads the ledger until `ok` holds: an action has landed. Throws after `timeoutMs`. */
export async function waitForLedger(
  url: string,
  contract: string,
  ok: (ledger: Ledger) => boolean,
  { timeoutMs = 180_000, everyMs = 2_000 } = {},
): Promise<Ledger> {
  const until = Date.now() + timeoutMs;
  for (;;) {
    const ledger = await readLedger(url, contract);
    if (ok(ledger)) return ledger;
    if (Date.now() > until) throw new Error("not on the ledger yet: check again later");
    await new Promise((r) => setTimeout(r, everyMs));
  }
}
