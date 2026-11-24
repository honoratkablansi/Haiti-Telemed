import LangToggle from "../components/LangToggle";
import ThemeToggle from "../components/ThemeToggle";
import RoleGate from "./components/RoleGate";
import { type ProdKey, useProdT } from "./i18n";
import AdminPage from "./pages/AdminPage";
import ClinicPage from "./pages/ClinicPage";
import HomePage from "./pages/HomePage";
import PatientPage from "./pages/PatientPage";
import ResearcherPage from "./pages/ResearcherPage";
import { hrefOf, type Route, useRoute } from "./router";
import type { Settings, SettingsResult } from "./settings";
import NetworkPill from "./shell/NetworkPill";
import RoleChip from "./shell/RoleChip";
import SetToggle from "./shell/SetToggle";
import WalletChip from "./shell/WalletChip";
import { useConnectedRole } from "./store";

/** The page's subtitle in the header. */
const SUBTITLE: Record<Route, ProdKey> = {
  home: "brand.second",
  admin: "parties.admin",
  clinic: "parties.clinic",
  patient: "parties.patient",
  researcher: "parties.researcher",
  notfound: "notfound.title",
};

function NotFound() {
  const { t } = useProdT();
  return (
    <section className="section">
      <h1 className="title">{t("notfound.title")}</h1>
      <a href={hrefOf("home")} className="bracketed">
        {t("notfound.home")}
      </a>
    </section>
  );
}

const PAGES = {
  admin: AdminPage,
  clinic: ClinicPage,
  patient: PatientPage,
  researcher: ResearcherPage,
} as const;

function Page({ route, settings }: { route: Route; settings: Settings }) {
  const { t } = useProdT();
  const connected = useConnectedRole();
  if (route === "home") return <HomePage settings={settings} />;
  if (route === "notfound") return <NotFound />;
  // Connected as one role, any other role's page is the connect screen: a party reaches only its
  // own page (doc/PREPROD_WEB_APP_DESIGN.md, "Role access").
  if (connected && connected !== route) {
    return <HomePage settings={settings} elsewhere={route} />;
  }
  const RolePage = PAGES[route];
  // Each party's page is behind its own vault, which connects the tab as that role.
  return (
    <RoleGate role={route} title={t(`parties.${route}`)}>
      <RolePage settings={settings} />
    </RoleGate>
  );
}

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

/**
 * The production web app (doc/PREPROD_WEB_APP_DESIGN.md): the shell around each party's page, run
 * in their own browser. The header keeps the network, the wallet and the switches in view.
 */
export default function ProdApp({ settings }: { settings: SettingsResult }) {
  const { t } = useProdT();
  const route = useRoute();
  return (
    <div className="app">
      <header className="app__header">
        <a href={hrefOf("home")} className="brand">
          <span className="brand__mark" aria-hidden="true">
            T
          </span>
          <span className="brand__text">
            <span className="brand__name">Telesphoros</span>
            <span className="brand__subtitle" data-testid="page-subtitle">
              {t(SUBTITLE[route])}
            </span>
          </span>
        </a>
        <div className="app__tools">
          {settings.ok && <NetworkPill networkId={settings.settings.networkId} />}
          {settings.ok && <WalletChip networkId={settings.settings.networkId} />}
          {settings.ok && <RoleChip />}
          <LangToggle />
          <ThemeToggle />
          <SetToggle />
        </div>
      </header>

      <main className="app__main">
        {settings.ok ? (
          <Page route={route} settings={settings.settings} />
        ) : (
          <SettingsErrors result={settings} />
        )}
      </main>

      <footer className="app__footer">{t("footer")}</footer>
    </div>
  );
}
