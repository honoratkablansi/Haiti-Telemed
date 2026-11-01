import { useProdT } from "./i18n";
import type { Payer } from "./settings";

/** The payers for an action: the researcher pays only for answers, since a consent has no researcher. */
export const payersFor = (offered: readonly Payer[], answer: boolean): Payer[] =>
  offered.filter((p) => answer || p !== "researcher");

/** The suggestion: HRDF when offered, since one sponsor wallet links no patient's actions. */
export const defaultPayer = (offered: readonly Payer[]): Payer =>
  offered.includes("hrdf") ? "hrdf" : (offered[0] ?? "own");

/**
 * Who pays a patient's fee (doc/PREPROD_UI.md, "Who pays the patient's fees"), among the options
 * this build offers. Paying with their own wallet comes with the warning that it links their
 * pseudonyms across studies.
 */
export default function PayerChoice({
  offered,
  value,
  onChange,
  name,
}: {
  offered: readonly Payer[];
  value: Payer;
  onChange: (p: Payer) => void;
  name: string;
}) {
  const { t } = useProdT();
  return (
    <>
      {offered.length > 1 && (
        <fieldset className="choices">
          <legend className="label">{t("payer.legend")}</legend>
          {offered.map((p) => (
            <label key={p} className="choice">
              <input
                type="radio"
                name={name}
                value={p}
                checked={value === p}
                onChange={() => onChange(p)}
              />{" "}
              <span>
                <strong>{t(`payer.${p}`)}</strong>{" "}
                <span className="muted">{t(`payer.${p}.hint`)}</span>
              </span>
            </label>
          ))}
        </fieldset>
      )}
      {value === "own" && (
        <p className="notice" role="note" data-testid="own-wallet-warning">
          {t("payer.own.warning")}
        </p>
      )}
    </>
  );
}
