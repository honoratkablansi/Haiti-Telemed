import LedgerPanel from "../components/LedgerPanel";
import { useProdT } from "../i18n";
import { hrefOf, type Route } from "../router";
import type { Settings } from "../settings";
import { lockRole, useConnectedRole } from "../store";
import VaultStatus from "../VaultStatus";
import WalletPanel from "../WalletPanel";

const PARTIES = ["admin", "clinic", "patient", "researcher"] as const;

/**
 * The home page and connect screen: a large headline (the name, one line, one sentence, two pill
 * buttons) beside the public ledger at a glance, then the roles to connect as, then what this browser holds:
 * the network, the wallet and the storage. Connected, it says as whom, and that only that role's
 * page opens until the person disconnects. `elsewhere` is another role's page that was asked for.
 */
export default function HomePage({
  settings,
  elsewhere,
}: {
  settings: Settings;
  elsewhere?: Route;
}) {
  const { t } = useProdT();
  const connected = useConnectedRole();
  // The second button goes to the parties, and takes the keyboard's focus there too.
  const toParties = () => {
    const heading = document.getElementById("parties-heading");
    if (!heading) return;
    const still = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? true;
    heading.scrollIntoView?.({ behavior: still ? "auto" : "smooth" });
    heading.focus({ preventScroll: true });
  };
  return (
    <>
      <div className="home-top">
        <section className="hero" aria-labelledby="home-title">
          <h1 id="home-title" className="hero__title">
            <span className="hero__word">Telesphoros</span>
            <span className="hero__line">{t("home.title")}</span>
          </h1>
          <p className="hero__lede">{t("home.hero")}</p>
          <div className="pill-pair">
            <a href={hrefOf("patient")} className="pill-pair__first">
              {t("home.cta.patient")} <span aria-hidden="true">→</span>
            </a>
            <button type="button" className="pill-pair__second" onClick={toParties}>
              {t("home.cta.parties")}
            </button>
          </div>
          <p className="hero__note" role="note">
            {t("network.synthetic")}
          </p>
        </section>
        <LedgerPanel settings={settings} />
      </div>

      <section className="home-section" aria-labelledby="parties-heading">
        <h2 id="parties-heading" className="heading" tabIndex={-1}>
          {t("parties.title")}
        </h2>
        {elsewhere && connected && (
          <p className="notice" role="alert" data-testid="other-role">
            {t("connect.other", { role: t(`parties.${connected}`) })}
          </p>
        )}
        {connected ? (
          <div className="connected" data-testid="connected">
            <p>{t("connect.connected", { role: t(`parties.${connected}`) })}</p>
            <p className="hint">{t("connect.only")}</p>
            <a href={hrefOf(connected)} className="bracketed">
              {t("connect.toPage")}
            </a>{" "}
            <button type="button" className="bracketed" onClick={() => lockRole()}>
              {t("connect.disconnect")}
            </button>
          </div>
        ) : (
          <>
            <p className="hint">{t("home.lede")}</p>
            <ul className="roles roles--outline">
              {PARTIES.map((p) => (
                <li key={p} className="role">
                  <a href={hrefOf(p)} className="bracketed">
                    {t("connect.as", { role: t(`parties.${p}`) })}
                  </a>
                  <p className="role__text">{t(`home.${p}`)}</p>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <section className="home-section" aria-labelledby="browser-heading">
        <h2 id="browser-heading" className="heading">
          {t("home.browser")}
        </h2>
        <p className="muted">
          {t("network.label")} <strong>{t(`network.${settings.networkId}`)}</strong>.{" "}
          {t("network.contract")} <code className="break">{settings.contractAddress}</code>
        </p>
        <div className="home-grid">
          <WalletPanel networkId={settings.networkId} />
          <VaultStatus />
        </div>
      </section>
    </>
  );
}
