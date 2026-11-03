import { useProdT } from "../i18n";
import { hrefOf } from "../router";
import type { Settings } from "../settings";
import VaultStatus from "../VaultStatus";
import WalletPanel from "../WalletPanel";

const PARTIES = ["admin", "clinic", "patient", "researcher"] as const;

/** The network, this browser's storage and wallet, and a link to each party's page. */
export default function HomePage({ settings }: { settings: Settings }) {
  const { t } = useProdT();
  return (
    <>
      <h1 className="title">{t("home.title")}</h1>
      <section className="section" aria-labelledby="network-heading">
        <p id="network-heading" className="lede">
          {t("network.label")} <strong>{t(`network.${settings.networkId}`)}</strong>
        </p>
        <p className="notice" role="note">
          {t("network.synthetic")}
        </p>
        <p className="muted">
          {t("network.contract")} <code className="break">{settings.contractAddress}</code>
        </p>
      </section>

      <section className="section" aria-labelledby="parties-heading">
        <h2 id="parties-heading" className="heading">
          {t("parties.title")}
        </h2>
        <p className="hint">{t("home.lede")}</p>
        <ul className="roles">
          {PARTIES.map((p) => (
            <li key={p} className="role">
              <a href={hrefOf(p)} className="bracketed">
                {t(`parties.${p}`)}
              </a>
              <p className="role__text">{t(`home.${p}`)}</p>
            </li>
          ))}
        </ul>
      </section>

      <WalletPanel networkId={settings.networkId} />
      <VaultStatus />
    </>
  );
}
