/*
  Reading the contract from the indexer: one GraphQL query, by plain fetch, so the page needs no
  GraphQL client or WebSocket. It returns the contract's state, the zswap state and the ledger
  parameters, which is what building a call needs, and the contract's public ledger.
*/
import { ContractState } from "@midnight-ntwrk/compact-runtime";
import { LedgerParameters, ZswapChainState } from "@midnight-ntwrk/midnight-js-protocol/ledger";
import type { PublicDataProvider } from "@midnight-ntwrk/midnight-js-types";
import { type Ledger, ledger } from "@telesphoros/contract/managed/telesphoros/contract/index.js";
import { fromHex } from "../vault";

const QUERY = `query ($address: HexEncoded!) {
  contractAction(address: $address) { state zswapState transaction { block { ledgerParameters } } }
}`;

type Row = {
  state: string;
  zswapState: string;
  transaction?: { block?: { ledgerParameters?: string } };
};

/** The indexer couldn't be reached, or has no such contract. */
export class IndexerError extends Error {
  constructor(
    readonly problem: "unreachable" | "no contract",
    detail = "",
  ) {
    super(detail ? `${problem}: ${detail}` : problem);
    this.name = "IndexerError";
  }
}

async function latest(url: string, address: string, fetchFn: typeof fetch): Promise<Row> {
  let res: Response;
  try {
    res = await fetchFn(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ query: QUERY, variables: { address } }),
    });
  } catch (err) {
    throw new IndexerError("unreachable", String(err));
  }
  if (!res.ok) throw new IndexerError("unreachable", `HTTP ${res.status}`);
  const body = (await res.json()) as { data?: { contractAction: Row | null }; errors?: unknown };
  const row = body.data?.contractAction;
  if (!row) throw new IndexerError("no contract", address);
  return row;
}

/** Enough of a PublicDataProvider to build a call: the states at the contract's latest action. */
export function indexerStates(url: string, fetchFn: typeof fetch = fetch): PublicDataProvider {
  return {
    async queryZSwapAndContractState(address: string) {
      const row = await latest(url, address, fetchFn);
      const params = row.transaction?.block?.ledgerParameters;
      if (!params) throw new IndexerError("unreachable", "no ledger parameters");
      return [
        ZswapChainState.deserialize(fromHex(row.zswapState)),
        ContractState.deserialize(fromHex(row.state)),
        LedgerParameters.deserialize(fromHex(params)),
      ];
    },
  } as unknown as PublicDataProvider;
}

/** The contract's public ledger, as anyone can read it. */
export async function readLedger(
  url: string,
  address: string,
  fetchFn: typeof fetch = fetch,
): Promise<Ledger> {
  const row = await latest(url, address, fetchFn);
  return ledger(ContractState.deserialize(fromHex(row.state)).data);
}
