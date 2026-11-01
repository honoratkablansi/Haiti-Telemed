import LangToggle from "../components/LangToggle";
import ThemeToggle from "../components/ThemeToggle";
import { useProdT } from "./i18n";
import type { Settings, SettingsResult } from "./settings";

const MENU = ROUTES.filter((r) => r !== "home");

/** A party's page that isn't built yet. */
function Building({ route }: { route: Route }) {
  const { t } = useProdT();
  return (
    <>
      <h1 className="title">{t(`parties.${route as "patient"}`)}</h1>
      <p className="lede">{t("page.building")}</p>
    </>
  );
}

function NotFound() {
  const { t } = useProdT();
  return (
    <>
      <h1 className="title">{t("notfound.title")}</h1>
      <a href={hrefOf("home")} className="bracketed">
        {t("notfound.home")}
      </a>
    </>
  );
}

function Page({ route, settings }: { route: Route; settings: Settings }) {
  if (route === "home") return <HomePage settings={settings} />;
  if (route === "admin") return <AdminPage settings={settings} />;
  if (route === "clinic") return <ClinicPage settings={settings} />;
  if (route === "patient") return <PatientPage settings={settings} />;
  if (route === "notfound") return <NotFound />;
  return <Building route={route} />;
}

import AdminPage from "./pages/AdminPage";
import ClinicPage from "./pages/ClinicPage";
import HomePage from "./pages/HomePage";
import PatientPage from "./pages/PatientPage";
import { hrefOf, ROUTES, type Route, useRoute } from "./router";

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

/** The production page: each party's page, run in their own browser (doc/PREPROD_UI.md). */
export default function ProdApp({ settings }: { settings: SettingsResult }) {
  const { t } = useProdT();
  const route = useRoute();
  return (
    <div className="page page--wide">
      <header className="page__top">
        <a href={hrefOf("home")} className="wordmark page__home">
          Telesphoros <span className="wordmark__second">{t("brand.second")}</span>
        </a>
        {settings.ok && (
          <nav className="page__nav" aria-label={t("nav.label")}>
            <ul>
              {MENU.map((item) => (
                <li key={item}>
                  <a
                    href={hrefOf(item)}
                    className="bracketed"
                    aria-current={route === item ? "page" : undefined}
                  >
                    {t(`parties.${item}`)}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        )}
        <span className="page__switches">
          <LangToggle />
          <ThemeToggle />
        </span>
      </header>

      <main className="page__main">
        {settings.ok ? (
          <Page route={route} settings={settings.settings} />
        ) : (
          <SettingsErrors result={settings} />
        )}
      </main>

      <footer className="page__footer">
        <span className="muted">{t("footer")}</span>
      </footer>
    </div>
  );
}
