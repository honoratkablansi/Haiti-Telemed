import LangToggle from "../components/LangToggle";
import ThemeToggle from "../components/ThemeToggle";
import { useProdT } from "./i18n";
import type { Settings, SettingsResult } from "./settings";
import VaultStatus from "./VaultStatus";
import WalletPanel from "./WalletPanel";

const PARTIES = ["admin", "clinic", "patient", "researcher", "public"] as const;

/** The settings are wrong: say which, and go no further. */
function SettingsErrors({ result }: { result: Extract<SettingsResult, { ok: false }> }) {
  const { t } = useProdT();
  return (
    <section className="section" aria-labelledby="settings-heading">
      <h1 id="settings-heading" className="title">
        {t("settings.title")}
      </h1>
      <p className="lede">{t("settings.intro")}</p>
      <ul role="alert">
        {result.errors.map((e) => (
          <li key={e.name}>
            <code>{e.name}</code>: {t(`settings.problem.${e.problem}`)}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Home({ settings }: { settings: Settings }) {
  const { t } = useProdT();
  return (
    <>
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

      <WalletPanel networkId={settings.networkId} />
      <VaultStatus />

      <section className="section" aria-labelledby="parties-heading">
        <h2 id="parties-heading" className="heading">
          {t("parties.title")}
        </h2>
        <ul className="roles">
          {PARTIES.map((p) => (
            <li key={p} className="role">
              <strong>{t(`parties.${p}`)}</strong>{" "}
              <span className="muted">{t("parties.building")}</span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

/** The production page: each party's page, run in their own browser (doc/PREPROD_UI.md). */
export default function ProdApp({ settings }: { settings: SettingsResult }) {
  const { t } = useProdT();
  return (
    <div className="page page--wide">
      <header className="page__top">
        <span className="wordmark page__home">
          Telesphoros <span className="wordmark__second">{t("brand.second")}</span>
        </span>
        <span className="page__switches">
          <LangToggle />
          <ThemeToggle />
        </span>
      </header>

      <main className="page__main">
        {settings.ok ? <Home settings={settings.settings} /> : <SettingsErrors result={settings} />}
      </main>

      <footer className="page__footer">
        <span className="muted">{t("footer")}</span>
      </footer>
    </div>
  );
}
