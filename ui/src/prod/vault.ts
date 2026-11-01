/*
  The browser vault: each party's secret and records, kept in this browser's IndexedDB and never
  sent anywhere (doc/PREPROD_UI.md, "Each party's setup").

  Every entry is encrypted with AES-GCM under one key made in this browser by WebCrypto. The key is
  non-extractable: the page can use it, but no script, not even this one, can read its bytes, so a
  copy of the database without the browser's key store is unreadable. The entry's name is bound to
  its ciphertext (as additional data), so entries can't be swapped for one another.

  This protects the data at rest, not from a script running in the page: the page itself must not
  load code from anywhere else.
*/

const DB_NAME = "telesphoros-vault";
const DB_VERSION = 1;
const KEYS = "keys";
const ENTRIES = "entries";
const MAIN_KEY = "main";

export type VaultProblem = "unavailable" | "unreadable";

/** Why the vault can't be used: no IndexedDB or WebCrypto here, or an entry that won't decrypt. */
export class VaultError extends Error {
  constructor(
    readonly problem: VaultProblem,
    readonly detail = "",
  ) {
    super(detail ? `${problem}: ${detail}` : problem);
    this.name = "VaultError";
  }
}

export type Vault = {
  /** The value stored under `name`, or undefined. */
  get<T>(name: string): Promise<T | undefined>;
  put(name: string, value: unknown): Promise<void>;
  delete(name: string): Promise<void>;
  /** The names of the entries starting with `prefix`, sorted. */
  names(prefix?: string): Promise<string[]>;
  /** Deletes every entry and the key: what was stored can't be recovered. */
  destroy(): Promise<void>;
};

type Sealed = { readonly iv: Uint8Array; readonly data: ArrayBuffer };

/*
  Values are stored as JSON, with byte arrays and big integers kept as such: secrets are bytes and
  the contract's numbers are bigints.
*/
const replacer = (_key: string, value: unknown) => {
  if (value instanceof Uint8Array) return { $bytes: toHex(value) };
  if (typeof value === "bigint") return { $bigint: value.toString() };
  return value;
};
const reviver = (_key: string, value: unknown) => {
  if (value && typeof value === "object") {
    const v = value as Record<string, unknown>;
    const keys = Object.keys(v);
    if (keys.length === 1 && typeof v.$bytes === "string") return fromHex(v.$bytes);
    if (keys.length === 1 && typeof v.$bigint === "string") return BigInt(v.$bigint);
  }
  return value;
};

export const toHex = (bytes: Uint8Array) =>
  Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
export function fromHex(hex: string): Uint8Array {
  if (!/^(?:[0-9a-f]{2})*$/i.test(hex)) throw new Error("not hexadecimal");
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = Number.parseInt(hex.slice(2 * i, 2 * i + 2), 16);
  return out;
}

const encoder = new TextEncoder();

const request = <T>(r: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });

const done = (tx: IDBTransaction) =>
  new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error("transaction aborted"));
  });

function open(idb: IDBFactory): Promise<IDBDatabase> {
  const r = idb.open(DB_NAME, DB_VERSION);
  r.onupgradeneeded = () => {
    const db = r.result;
    if (!db.objectStoreNames.contains(KEYS)) db.createObjectStore(KEYS);
    if (!db.objectStoreNames.contains(ENTRIES)) db.createObjectStore(ENTRIES);
  };
  return request(r);
}

/**
 * The vault's key: the one already stored, or a new one. Two tabs opening the vault at once agree
 * on one key, because the check and the write happen in a single transaction.
 */
async function mainKey(db: IDBDatabase, subtle: SubtleCrypto): Promise<CryptoKey> {
  const existing = await request(db.transaction(KEYS).objectStore(KEYS).get(MAIN_KEY));
  if (existing instanceof CryptoKey) return existing;
  const fresh = await subtle.generateKey({ name: "AES-GCM", length: 256 }, false, [
    "encrypt",
    "decrypt",
  ]);
  const tx = db.transaction(KEYS, "readwrite");
  const store = tx.objectStore(KEYS);
  let chosen: CryptoKey = fresh;
  store.get(MAIN_KEY).onsuccess = (e) => {
    const found = (e.target as IDBRequest).result;
    if (found instanceof CryptoKey) chosen = found;
    else store.put(fresh, MAIN_KEY);
  };
  await done(tx);
  return chosen;
}

/** Opens this browser's vault, making its key the first time. */
export async function openVault(
  idb: IDBFactory | undefined = globalThis.indexedDB,
  subtle: SubtleCrypto | undefined = globalThis.crypto?.subtle,
): Promise<Vault> {
  if (!idb) throw new VaultError("unavailable", "no IndexedDB in this browser");
  if (!subtle)
    throw new VaultError("unavailable", "no WebCrypto (the page must be served over HTTPS)");
  let db: IDBDatabase;
  try {
    db = await open(idb);
  } catch (err) {
    throw new VaultError("unavailable", String(err));
  }
  let key = await mainKey(db, subtle);

  const store = (mode: IDBTransactionMode = "readonly") =>
    db.transaction(ENTRIES, mode).objectStore(ENTRIES);

  return {
    async get<T>(name: string) {
      const sealed = (await request(store().get(name))) as Sealed | undefined;
      if (sealed === undefined) return undefined;
      let plain: ArrayBuffer;
      try {
        plain = await subtle.decrypt(
          { name: "AES-GCM", iv: sealed.iv as BufferSource, additionalData: encoder.encode(name) },
          key,
          sealed.data,
        );
      } catch {
        throw new VaultError("unreadable", name);
      }
      return JSON.parse(new TextDecoder().decode(plain), reviver) as T;
    },

    async put(name, value) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const data = await subtle.encrypt(
        { name: "AES-GCM", iv, additionalData: encoder.encode(name) },
        key,
        encoder.encode(JSON.stringify(value, replacer)),
      );
      const s = store("readwrite");
      s.put({ iv, data } satisfies Sealed, name);
      await done(s.transaction);
    },

    async delete(name) {
      const s = store("readwrite");
      s.delete(name);
      await done(s.transaction);
    },

    async names(prefix = "") {
      const all = (await request(store().getAllKeys())) as IDBValidKey[];
      return all.filter((k): k is string => typeof k === "string" && k.startsWith(prefix)).sort();
    },

    async destroy() {
      const tx = db.transaction([KEYS, ENTRIES], "readwrite");
      tx.objectStore(ENTRIES).clear();
      tx.objectStore(KEYS).clear();
      await done(tx);
      key = await mainKey(db, subtle);
    },
  };
}
