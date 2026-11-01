/*
  React hooks over the browser vault and the ledger, shared by the party pages.
*/

import type { Ledger } from "@telesphoros/contract/managed/telesphoros/contract/index.js";
import { useCallback, useEffect, useState } from "react";
import { readLedger } from "./chain/indexer";
import { openVault, type Vault } from "./vault";

let opened: Promise<Vault> | null = null;

/** This browser's vault, opened once for the page. */
export const vault = (): Promise<Vault> => {
  opened ??= openVault();
  return opened;
};

/** For tests: forget the opened vault, so the next call opens it again. */
export const forgetVault = () => {
  opened = null;
};

/**
 * One entry of the vault: undefined while it loads, null when there is none. Setting it stores it
 * encrypted; setting null deletes it.
 */
export function useVaultEntry<T>(name: string) {
  const [value, setValue] = useState<T | null | undefined>(undefined);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    let live = true;
    vault()
      .then((v) => v.get<T>(name))
      .then((v) => live && setValue(v ?? null))
      .catch((err) => live && setError(err));
    return () => {
      live = false;
    };
  }, [name]);

  const set = useCallback(
    async (next: T | null) => {
      const v = await vault();
      if (next === null) await v.delete(name);
      else await v.put(name, next);
      setValue(next);
    },
    [name],
  );
  return [value, set, error] as const;
}

/** The contract's public ledger, read from `url`, with a way to read it again. */
export function useLedger(url: string | null, contract: string) {
  const [ledger, setLedger] = useState<Ledger | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [count, setCount] = useState(0);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `count` is how refresh() reads it again.
  useEffect(() => {
    if (!url) return;
    let live = true;
    readLedger(url, contract).then(
      (l) => {
        if (!live) return;
        setLedger(l);
        setError(null);
      },
      (err: unknown) => live && setError(err instanceof Error ? err.message : String(err)),
    );
    return () => {
      live = false;
    };
  }, [url, contract, count]);

  const refresh = useCallback(() => setCount((c) => c + 1), []);
  return { ledger, error, refresh, setLedger };
}
