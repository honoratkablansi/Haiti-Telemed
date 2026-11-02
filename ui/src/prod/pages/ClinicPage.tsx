import { EntryError, visitFromInput } from "@telesphoros/backend/data/entry";
import { toRecord } from "@telesphoros/backend/data/record";
import { CLINICS } from "@telesphoros/backend/data/synthetic";
import { commitmentOf, newBundle, type VisitBundle } from "@telesphoros/backend/storage/bundle";
import { pureCircuits } from "@telesphoros/contract/managed/telesphoros/contract/index.js";
import { useState, useSyncExternalStore } from "react";
import QrCode from "../../components/QrCode";
import type { VisitInput } from "../../lib/api";
import { checkVisit, emptyVisit, type Problem } from "../../lib/visitForm";
import { useAction } from "../action";
import { readUrlOf } from "../chain/read";
import ActionStatus from "../components/ActionStatus";
import VisitCopyPanel from "../components/VisitCopyPanel";
import { FORM_FIELDS, FORM_LIMITS, VisitFormFields, VisitReview } from "../components/VisitForm";
import { useProdT } from "../i18n";
import ProverChoice, { defaultProver } from "../ProverChoice";
import type { Settings } from "../settings";
import { useLedger, useVaultEntry } from "../store";
import { fromHex, toHex } from "../vault";
import { commitmentHex } from "../visitCopy";
import WalletPanel from "../WalletPanel";
import { currentConnection, subscribeConnection } from "../wallet";

/** The clinic's identity, kept in its browser: its secret and which pilot site it is. */
type Identity = { readonly secret: Uint8Array; readonly site: (typeof CLINICS)[number] };

type Stage = "form" | "review" | "done";

/**
 * A clinic records visits: the full record stays in its browser, encrypted; only a salted
 * commitment goes on-chain. The patient gets a copy of the visit.
 */
export default function ClinicPage({ settings }: { settings: Settings }) {
  const { t } = useProdT();
  const connection = useSyncExternalStore(subscribeConnection, currentConnection);
  const readUrl = readUrlOf(settings, connection);
  const {
    ledger,
    error: readError,
    refresh,
  } = useLedger(connection ? readUrl : null, settings.contractAddress);
  const [identity, setIdentity] = useVaultEntry<Identity>("clinic/identity");
  const [visits, setVisits] = useVaultEntry<VisitBundle[]>("clinic/visits");
  const [prover, setProver] = useState(defaultProver(settings.provers));
  const action = useAction("clinic");

  const [site, setSite] = useState<string>("");
  const [stage, setStage] = useState<Stage>("form");
  const [input, setInput] = useState<VisitInput>(emptyVisit);
  const [patientRef, setPatientRef] = useState("");
  const [problems, setProblems] = useState<Record<string, Problem>>({});
  const [recorded, setRecorded] = useState<VisitBundle | null>(null);
  const [shown, setShown] = useState<VisitBundle | null>(null);

  const createIdentity = async () => {
    const chosen = CLINICS.find((c) => c === site);
    if (!chosen) return;
    await setIdentity({ secret: crypto.getRandomValues(new Uint8Array(32)), site: chosen });
  };

  const clinicId = identity ? pureCircuits.clinicId(identity.secret) : null;
  const registered = !!(clinicId && ledger?.clinics.findPathForLeaf(clinicId));

  const review = () => {
    const found = checkVisit(input, patientRef, FORM_FIELDS, FORM_LIMITS);
    setProblems(found);
    if (Object.keys(found).length === 0) setStage("review");
  };

  const record = async () => {
    if (!identity || !clinicId || !connection || !readUrl) return;
    let visit: ReturnType<typeof visitFromInput>;
    try {
      visit = visitFromInput(input, identity.site);
    } catch (err) {
      if (err instanceof EntryError) {
        setProblems({ [err.field]: err.problem as Problem });
        setStage("form");
        return;
      }
      throw err;
    }
    const patient = fromHex(patientRef.trim().toLowerCase());
    const bundle = newBundle(visit, clinicId, patient, (n) =>
      crypto.getRandomValues(new Uint8Array(n)),
    );
    const leaf = commitmentOf(bundle);
    const done = await action.run(
      {
        circuit: "recordVisit",
        args: [patient, toRecord(visit), fromHex(bundle.salt)],
        privateState: { secretKey: identity.secret, visit: null },
        landing: { kind: "visit", leaf: toHex(leaf) },
        subject: visit.patient.syntheticId,
      },
      { settings, connection, prover, readUrl },
    );
    if (done) {
      await setVisits([...(visits ?? []), bundle]);
      setRecorded(bundle);
      setStage("done");
      refresh();
    }
  };

  const another = () => {
    setInput(emptyVisit());
    setPatientRef("");
    setProblems({});
    setRecorded(null);
    action.reset();
    setStage("form");
  };

  return (
    <>
      <h1 className="title">{t("parties.clinic")}</h1>
      <p className="lede">{t("clinic.lede")}</p>

      <WalletPanel networkId={settings.networkId} />
      {!connection && <p className="notice">{t("clinic.needWallet")}</p>}
      {readError && (
        <p className="status status--error" role="alert">
          {t("action.indexer", { detail: readError })}
        </p>
      )}

      {identity === null && (
        <section className="section" aria-labelledby="identity-heading">
          <h2 id="identity-heading" className="heading">
            {t("clinic.setup.title")}
          </h2>
          <p className="hint">{t("clinic.setup.hint")}</p>
          <div className="field">
            <label htmlFor="clinic-site">{t("clinic.setup.site")}</label>
            <select id="clinic-site" value={site} onChange={(e) => setSite(e.target.value)}>
              <option value="">—</option>
              {CLINICS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            className="bracketed"
            disabled={site === ""}
            onClick={() => void createIdentity()}
          >
            {t("clinic.setup.create")}
          </button>
        </section>
      )}

      {identity && clinicId && (
        <section className="section" aria-labelledby="clinic-id-heading">
          <h2 id="clinic-id-heading" className="heading">
            {identity.site}
          </h2>
          <p>
            {t("clinic.id")}{" "}
            {ledger === null ? null : registered ? (
              <strong data-testid="clinic-registered">{t("clinic.registered")}</strong>
            ) : (
              <strong data-testid="clinic-not-registered">{t("clinic.notRegistered")}</strong>
            )}
          </p>
          <div className="card-box">
            <QrCode value={toHex(clinicId)} label={t("clinic.qrLabel")} />
            <div>
              <p className="hint">{t("clinic.giveId")}</p>
              <code className="block break" data-testid="clinic-id">
                {toHex(clinicId)}
              </code>
            </div>
          </div>
          {!registered && connection && (
            <button type="button" className="bracketed" onClick={refresh}>
              {t("clinic.checkAgain")}
            </button>
          )}
        </section>
      )}

      {identity && registered && connection && stage !== "done" && (
        <section className="section" aria-labelledby="visit-heading">
          <h2 id="visit-heading" className="heading">
            {stage === "form" ? t("clinic.newVisit") : t("clinic.review")}
          </h2>
          <ProverChoice
            offered={settings.provers}
            value={prover}
            onChange={setProver}
            walletConnected
          />
          {stage === "form" ? (
            <form
              className="visit-form"
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                review();
              }}
            >
              <p className="notice" role="note">
                {t("network.synthetic")}
              </p>
              <VisitFormFields
                input={input}
                setInput={setInput}
                patientRef={patientRef}
                setPatientRef={setPatientRef}
                problems={problems}
              />
              {Object.keys(problems).length > 0 && (
                <p className="status status--error" role="alert">
                  {t("clinic.fix", { count: Object.keys(problems).length })}
                </p>
              )}
              <button type="submit" className="bracketed">
                {t("clinic.toReview")}
              </button>
            </form>
          ) : (
            <div className="review">
              <VisitReview input={input} patientRef={patientRef} />
              <p className="notice" role="note">
                {t("clinic.public")}
              </p>
              <p>
                <button
                  type="button"
                  className="bracketed"
                  disabled={action.busy}
                  onClick={() => setStage("form")}
                >
                  {t("clinic.back")}
                </button>{" "}
                <button
                  type="button"
                  className="bracketed"
                  disabled={action.busy}
                  onClick={() => void record()}
                >
                  {t("clinic.record")}
                </button>
              </p>
            </div>
          )}
          <ActionStatus {...action} network={settings.networkId} />
        </section>
      )}

      {stage === "done" && recorded && (
        <>
          <ActionStatus {...action} network={settings.networkId} />
          <VisitCopyPanel bundle={recorded} />
          <p>
            <button type="button" className="bracketed" onClick={another}>
              {t("clinic.another")}
            </button>
          </p>
        </>
      )}

      {identity && (
        <section className="section" aria-labelledby="visits-heading">
          <h2 id="visits-heading" className="heading">
            {t("clinic.visits")}
          </h2>
          <p className="hint">{t("clinic.visitsPrivate")}</p>
          {(visits ?? []).length === 0 ? (
            <p className="muted">{t("clinic.noVisits")}</p>
          ) : (
            <div className="table-wrap">
              <table className="table" data-testid="clinic-visits">
                <thead>
                  <tr>
                    <th scope="col">{t("visit.date")}</th>
                    <th scope="col">{t("visit.localId")}</th>
                    <th scope="col">{t("field.glucose")}</th>
                    <th scope="col">{t("clinic.commitment")}</th>
                    <th scope="col">{t("clinic.copy")}</th>
                  </tr>
                </thead>
                <tbody>
                  {(visits ?? []).map((v) => {
                    const c = commitmentHex(v);
                    return (
                      <tr key={c}>
                        <td>{v.visit.visitDate}</td>
                        <td>{v.visit.patient.syntheticId}</td>
                        <td>{v.visit.labs.glucose} mg/dL</td>
                        <td>
                          <code>{c.slice(0, 12)}…</code>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="bracketed"
                            onClick={() => setShown(shown === v ? null : v)}
                          >
                            {t("clinic.showCopy")}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          {shown && stage !== "done" && <VisitCopyPanel bundle={shown} />}
        </section>
      )}
    </>
  );
}
