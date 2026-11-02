import { useProdT } from "../i18n";
import { hrefOf, ROUTES, type Route } from "../router";

const PARTIES = ROUTES.filter((r) => r !== "home");

/** The parties as segmented tabs: a page each, so they are links, with the current one marked. */
export default function PartyTabs({ route }: { route: Route }) {
  const { t } = useProdT();
  return (
    <nav aria-label={t("nav.label")}>
      <ul className="tabs">
        {PARTIES.map((p) => (
          <li key={p}>
            <a href={hrefOf(p)} aria-current={route === p ? "page" : undefined}>
              {t(`parties.${p}`)}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
