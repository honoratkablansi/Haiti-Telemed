import { setLang, useT } from "../lib/i18n";

/**
 * The English / French switch: a bracketed button like the light / night switch, showing the
 * language it switches to. Its label is written in that language, so a reader who doesn't know the
 * current one can still find it.
 */
export default function LangToggle() {
  const { lang, t } = useT();
  const other = lang === "en" ? "fr" : "en";
  return (
    <button
      type="button"
      lang={other}
      aria-label={t("lang.switch")}
      title={t("lang.switch")}
      className="bracketed lang-toggle"
      onClick={() => setLang(other)}
    >
      {t("lang.code")}
    </button>
  );
}
