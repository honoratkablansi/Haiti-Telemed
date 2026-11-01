/*
  The circuits' files, served with the page under /zk/ (scripts/zk-assets.mjs): each circuit's
  prover key, verifier key and compiled circuit, and the public parameters. The device and the
  wallet prove from them; HRDF's proving service receives them with each request.
*/
import { FetchZkConfigProvider } from "@midnight-ntwrk/midnight-js-fetch-zk-config-provider";

import { ZK_BASE } from "./zk-base";

export { ZK_BASE };

/**
 * The circuits' files, fetched from this server. The provider keeps `fetch` as a property and
 * calls it as a method, which browsers refuse ("Illegal invocation"), so it gets a function that
 * calls the global one.
 */
export const zkFiles = (): FetchZkConfigProvider<string> =>
  new FetchZkConfigProvider<string>(`${globalThis.location.origin}${ZK_BASE}`, (input, init) =>
    fetch(input, init),
  );

/**
 * The files for a wallet's prover, as a plain object with its own functions: a wallet that copies
 * the object into its extension sees only own properties, and the provider's methods are on its
 * class.
 */
export const keyMaterial = (zk: FetchZkConfigProvider<string>) => ({
  getZKIR: (location: string) => zk.getZKIR(location),
  getProverKey: (location: string) => zk.getProverKey(location),
  getVerifierKey: (location: string) => zk.getVerifierKey(location),
});

/**
 * Checks that the circuit's files are on this server. One that lacks them may answer with its
 * HTML page instead of a 404, which provers then fail on far from the cause.
 */
export async function requireZkFiles(circuit: string): Promise<void> {
  const res = await fetch(`${ZK_BASE}/zkir/${circuit}.bzkir`, { method: "HEAD" });
  if (!res.ok || (res.headers.get("content-type") ?? "").includes("text/html")) {
    throw new Error(`the circuit's files are missing from ${ZK_BASE}/ on this server`);
  }
}
