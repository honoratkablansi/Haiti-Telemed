import type { VisitBundle } from "@telesphoros/backend/storage/bundle";
import { useState } from "react";
import QrCode from "../../components/QrCode";
import { useProdT } from "../i18n";
import { encodeCopy } from "../visitCopy";

type Way = "qr" | "file" | "iagon";

/**
 * How the clinic hands the patient their copy of the visit (doc/PREPROD_UI.md): a QR code by
 * default, a file, or Iagon, which isn't available yet.
 */
export default function VisitCopyPanel({ bundle }: { bundle: VisitBundle }) {
  const { t } = useProdT();
  const [way, setWay] = useState<Way>("qr");
  const text = encodeCopy(bundle);
  const fileName =
    `visit-${bundle.visit.visitDate}-${bundle.visit.patient.syntheticId}.json`.replace(
      /[^\w.-]/g,
      "_",
    );

  const download = () => {
    const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <section className="section" aria-labelledby="copy-heading">
      <h2 id="copy-heading" className="heading">
        {t("copy.title")}
      </h2>
      <p className="hint">{t("copy.hint")}</p>
      <fieldset className="choices">
        <legend className="label">{t("copy.how")}</legend>
        {(["qr", "file", "iagon"] as const).map((w) => (
          <label key={w} className="choice">
            <input
              type="radio"
              name="copy-way"
              value={w}
              checked={way === w}
              disabled={w === "iagon"}
              onChange={() => setWay(w)}
            />{" "}
            {t(`copy.way.${w}`)}
          </label>
        ))}
      </fieldset>

      {way === "qr" && (
        <div className="card-box" data-testid="copy-qr">
          <QrCode value={text} label={t("copy.qrLabel")} />
          <p className="notice" role="note">
            {t("copy.qrWarning")}
          </p>
        </div>
      )}
      {way === "file" && (
        <>
          <p className="notice" role="note">
            {t("copy.fileWarning")}
          </p>
          <button type="button" className="bracketed" onClick={download}>
            {t("copy.download")}
          </button>
        </>
      )}
    </section>
  );
}
