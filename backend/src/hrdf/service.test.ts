import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it, vi } from "vitest";
import { parseProven } from "./refuse.js";
import { createFeeService, type FeeServiceOptions, INDEXER_QUERY } from "./service.js";

const CONTRACT = "ab".repeat(32);
let close: (() => void) | null = null;

async function start(overrides: Partial<FeeServiceOptions> = {}) {
  const upstream = vi.fn(
    async (_url: string | URL | Request, _init?: RequestInit) =>
      new Response(JSON.stringify({ data: { contractAction: null } }), { status: 200 }),
  );
  const server = createFeeService({
    networkId: "undeployed",
    contract: CONTRACT,
    indexer: "http://indexer.test/graphql",
    proofServer: "http://prover.test",
    pay: null,
    origins: ["http://localhost:4174"],
    fetchFn: upstream as unknown as typeof fetch,
    ...overrides,
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  close = () => server.close();
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return { base, upstream };
}

const post = (url: string, body: unknown, origin = "http://localhost:4174") =>
  fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", origin },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

afterEach(() => {
  close?.();
  close = null;
});

describe("HRDF's service", () => {
  it("says what it serves", async () => {
    const { base } = await start();
    const res = await fetch(`${base}/v1/status`);
    expect(await res.json()).toEqual({ network: "undeployed", contract: CONTRACT, pays: false });
  });

  it("passes on the page's one query for this contract, and nothing else", async () => {
    const { base, upstream } = await start();
    const ok = await post(`${base}/v1/indexer`, {
      query: INDEXER_QUERY,
      variables: { address: CONTRACT },
    });
    expect(ok.status).toBe(200);
    expect(ok.headers.get("access-control-allow-origin")).toBe("http://localhost:4174");
    expect(upstream).toHaveBeenCalledTimes(1);
    expect(upstream.mock.calls[0]?.[0]).toBe("http://indexer.test/graphql");

    const other = await post(`${base}/v1/indexer`, {
      query: INDEXER_QUERY,
      variables: { address: "cd".repeat(32) },
    });
    expect(other.status).toBe(403);
    const anyQuery = await post(`${base}/v1/indexer`, {
      query: "{ block { height } }",
      variables: { address: CONTRACT },
    });
    expect(anyQuery.status).toBe(403);
    expect(upstream).toHaveBeenCalledTimes(1);
  });

  it("answers only the page's origins", async () => {
    const { base } = await start();
    const res = await post(
      `${base}/v1/indexer`,
      { query: INDEXER_QUERY, variables: { address: CONTRACT } },
      "https://evil.example",
    );
    expect(res.headers.get("access-control-allow-origin")).toBeNull();
  });

  it("passes proving requests on to its proof server", async () => {
    const { base, upstream } = await start();
    const res = await fetch(`${base}/prove`, { method: "POST", body: new Uint8Array([1, 2, 3]) });
    expect(res.status).toBe(200);
    expect(upstream.mock.calls[0]?.[0]).toBe("http://prover.test/prove");
  });

  it("refuses to pay when it has no wallet, or for anything that isn't a transaction", async () => {
    const off = await start();
    expect((await post(`${off.base}/v1/pay`, { tx: "00" })).status).toBe(503);
    close?.();
    const pay = vi.fn(async () => "id");
    const on = await start({ pay });
    const notHex = await post(`${on.base}/v1/pay`, { tx: "zz" });
    expect(notHex.status).toBe(400);
    expect(await notHex.json()).toEqual({ error: "not a proven transaction" });
    expect((await post(`${on.base}/v1/pay`, "not json")).status).toBe(400);
    expect((await post(`${on.base}/v1/pay`, { tx: "00ff00ff" })).status).toBe(400);
    expect(pay).not.toHaveBeenCalled();
  });

  it("reads no transaction from garbage", () => {
    expect(parseProven("")).toBeNull();
    expect(parseProven("0")).toBeNull();
    expect(parseProven("deadbeef")).toBeNull();
  });
});
