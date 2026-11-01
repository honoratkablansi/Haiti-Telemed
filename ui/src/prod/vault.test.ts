// @vitest-environment node
// Node has WebCrypto; fake-indexeddb stands in for the browser's IndexedDB. The real browser is
// checked by the Playwright tests (e2e/).
import { IDBFactory } from "fake-indexeddb";
import { describe, expect, it } from "vitest";
import { fromHex, openVault, toHex, VaultError } from "./vault";

describe("browser vault", () => {
  it("stores bytes, big integers and nested values", async () => {
    const vault = await openVault(new IDBFactory());
    const value = {
      secret: new Uint8Array([0, 1, 254, 255]),
      salt: 2n ** 200n,
      list: [1, "a", null],
    };
    await vault.put("patient/secret", value);
    expect(await vault.get("patient/secret")).toEqual(value);
    expect(await vault.get("patient/none")).toBeUndefined();
  });

  it("keeps only ciphertext in IndexedDB, under a key that can't be exported", async () => {
    const idb = new IDBFactory();
    const vault = await openVault(idb);
    await vault.put("clinic/secret", { note: "PLAINTEXT-MARKER" });

    const db = await new Promise<IDBDatabase>((resolve) => {
      const r = idb.open("telesphoros-vault");
      r.onsuccess = () => resolve(r.result);
    });
    const raw = await new Promise<{ iv: Uint8Array; data: ArrayBuffer }>((resolve) => {
      const r = db.transaction("entries").objectStore("entries").get("clinic/secret");
      r.onsuccess = () => resolve(r.result);
    });
    expect(new TextDecoder().decode(raw.data)).not.toContain("PLAINTEXT-MARKER");
    expect(raw.iv).toHaveLength(12);

    const key = await new Promise<CryptoKey>((resolve) => {
      const r = db.transaction("keys").objectStore("keys").get("main");
      r.onsuccess = () => resolve(r.result);
    });
    expect(key.extractable).toBe(false);
    await expect(crypto.subtle.exportKey("raw", key)).rejects.toThrow();
  });

  it("reopens with the same key", async () => {
    const idb = new IDBFactory();
    await (await openVault(idb)).put("a", 1);
    expect(await (await openVault(idb)).get("a")).toBe(1);
  });

  it("refuses an entry moved under another name", async () => {
    const idb = new IDBFactory();
    const vault = await openVault(idb);
    await vault.put("patient/secret", "one");
    const db = await new Promise<IDBDatabase>((resolve) => {
      const r = idb.open("telesphoros-vault");
      r.onsuccess = () => resolve(r.result);
    });
    await new Promise<void>((resolve) => {
      const tx = db.transaction("entries", "readwrite");
      const store = tx.objectStore("entries");
      store.get("patient/secret").onsuccess = (e) => {
        store.put((e.target as IDBRequest).result, "clinic/secret");
      };
      tx.oncomplete = () => resolve();
    });
    await expect(vault.get("clinic/secret")).rejects.toEqual(
      new VaultError("unreadable", "clinic/secret"),
    );
  });

  it("lists, deletes and destroys", async () => {
    const vault = await openVault(new IDBFactory());
    await vault.put("patient/visit/2", 2);
    await vault.put("patient/visit/1", 1);
    await vault.put("clinic/secret", 3);
    expect(await vault.names("patient/")).toEqual(["patient/visit/1", "patient/visit/2"]);
    await vault.delete("patient/visit/1");
    expect(await vault.names()).toEqual(["clinic/secret", "patient/visit/2"]);
    await vault.destroy();
    expect(await vault.names()).toEqual([]);
    await vault.put("after", true);
    expect(await vault.get("after")).toBe(true);
  });

  it("says when the browser has no storage", async () => {
    await expect(openVault(undefined as never)).rejects.toMatchObject({ problem: "unavailable" });
  });

  it("converts hexadecimal both ways", () => {
    expect(toHex(fromHex("00ff10"))).toBe("00ff10");
    expect(() => fromHex("abc")).toThrow();
  });
});
