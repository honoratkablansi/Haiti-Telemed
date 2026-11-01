import { useState, useSyncExternalStore } from "react";
import { useProdT } from "./i18n";
import {
  connectWallet,
  currentConnection,
  setConnection,
  subscribeConnection,
  subscribeWallets,
  toWalletError,
  type WalletError,
  wallets,
  walletsSnapshot,
} from "./wallet";

/** The wallet in this browser: connect it on the page's network, see its addresses, or forget it. */
export default function WalletPanel({ networkId }: { networkId: string }) {
  const { t } = useProdT();
  useSyncExternalStore(subscribeWallets, walletsSnapshot);
  const connection = useSyncExternalStore(subscribeConnection, currentConnection);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<WalletError | null>(null);
  const found = wallets();

  const connect = async (key: string) => {
    setBusy(true);
    setError(null);
    try {
      setConnection(await connectWallet(key, networkId));
    } catch (err) {
      setError(toWalletError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="section" aria-labelledby="wallet-heading">
      <h2 id="wallet-heading" className="heading">
        {t("wallet.title")}
      </h2>

      {connection ? (
        <>
          <p>
            {t("wallet.connected")} <strong>{connection.wallet.name}</strong>{" "}
            <button type="button" className="bracketed" onClick={() => setConnection(null)}>
              {t("wallet.forget")}
            </button>
          </p>
          <p className="hint">{t("wallet.forgetHint")}</p>
          <dl className="kv kv--grid">
            <div>
              <dt>{t("wallet.unshielded")}</dt>
              <dd>
                <code className="break" data-testid="wallet-unshielded">
                  {connection.addresses.unshielded}
                </code>
              </dd>
            </div>
            <div>
              <dt>{t("wallet.shielded")}</dt>
              <dd>
                <code className="break">{connection.addresses.shielded}</code>
              </dd>
            </div>
            <div>
              <dt>{t("wallet.dust")}</dt>
              <dd>
                <code className="break">{connection.addresses.dust}</code>
              </dd>
            </div>
            <div>
              <dt>{t("wallet.indexer")}</dt>
              <dd>
                <code className="break">{connection.config.indexerUri}</code>
              </dd>
            </div>
          </dl>
        </>
      ) : found.length === 0 ? (
        <p className="muted">{t("wallet.none")}</p>
      ) : (
        <ul className="roles">
          {found.map((w) => (
            <li key={w.key} className="role">
              {t("wallet.choose")} <strong>{w.name}</strong>{" "}
              <button
                type="button"
                className="bracketed"
                disabled={busy}
                onClick={() => void connect(w.key)}
              >
                {busy ? t("wallet.connecting") : t("wallet.connect")}
              </button>
            </li>
          ))}
        </ul>
      )}

      {error && (
        <p className="status status--error" role="alert">
          {t(`wallet.problem.${error.problem}`, { detail: error.detail, network: networkId })}
        </p>
      )}
    </section>
  );
}
