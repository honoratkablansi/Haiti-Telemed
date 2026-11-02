import { pureCircuits } from "@telesphoros/contract/managed/telesphoros/contract/index.js";
import { useState, useSyncExternalStore } from "react";
import { useAction } from "../action";
import { readUrlOf } from "../chain/read";
import ActionStatus from "../components/ActionStatus";
import { useProdT } from "../i18n";
import ProverChoice, { defaultProver } from "../ProverChoice";
import type { Settings } from "../settings";
import { useLedger, useVaultEntry } from "../store";
import { studyIdOf, studyNameOf } from "../studies";
import { fromHex, toHex } from "../vault";
import WalletPanel from "../WalletPanel";
import { currentConnection, subscribeConnection } from "../wallet";

/** A clinic this administrator registered, as kept in its vault: the name is never on-chain. */
type RegisteredClinic = { readonly id: string; readonly name: string; readonly at: string };

const sameBytes = (a: Uint8Array, b: Uint8Array) =>
  a.length === b.length && a.every((x, i) => x === b[i]);

/** HRDF: registers clinics by their ID and opens studies, paid by its own wallet. */
export default function AdminPage({ settings }: { settings: Settings }) {
  const { t } = useProdT();
  const connection = useSyncExternalStore(subscribeConnection, currentConnection);
  const readUrl = readUrlOf(settings, connection);
  const {
    ledger,
    error: readError,
    refresh,
  } = useLedger(connection ? readUrl : null, settings.contractAddress);
  const [secret, setSecret] = useVaultEntry<Uint8Array>("admin/secret");
  const [clinics, setClinics] = useVaultEntry<RegisteredClinic[]>("admin/clinics");
  const [prover, setProver] = useState(defaultProver(settings.provers));
  const action = useAction("admin");

  const [secretText, setSecretText] = useState("");
  const [secretProblem, setSecretProblem] = useState<string | null>(null);
  const [clinicName, setClinicName] = useState("");
  const [clinicId, setClinicId] = useState("");
  const [studyName, setStudyName] = useState("");
  const [threshold, setThreshold] = useState("");
  const [formProblem, setFormProblem] = useState<string | null>(null);

  const importSecret = async () => {
    const text = secretText.trim().toLowerCase();
    if (!/^[0-9a-f]{64}$/.test(text)) return setSecretProblem(t("admin.secret.invalid"));
    if (!ledger) return setSecretProblem(t("admin.secret.noLedger"));
    const sk = fromHex(text);
    if (!sameBytes(pureCircuits.adminId(sk), ledger.admin)) {
      return setSecretProblem(t("admin.secret.wrong"));
    }
    setSecretProblem(null);
    setSecretText("");
    await setSecret(sk);
  };

  const ctx = () => (connection && readUrl ? { settings, connection, prover, readUrl } : null);

  const registerClinic = async () => {
    setFormProblem(null);
    const id = clinicId.trim().toLowerCase();
    const name = clinicName.trim();
    if (name === "" || name.length > 60) return setFormProblem(t("admin.clinic.nameInvalid"));
    if (!/^[0-9a-f]{64}$/.test(id)) return setFormProblem(t("admin.clinic.idInvalid"));
    const bytes = fromHex(id);
    if (ledger?.clinics.findPathForLeaf(bytes)) return setFormProblem(t("admin.clinic.already"));
    const c = ctx();
    if (!c || !secret) return;
    const done = await action.run(
      {
        circuit: "registerClinic",
        args: [bytes],
        privateState: { secretKey: secret, visit: null },
        landing: { kind: "clinic", id },
        subject: name,
      },
      c,
    );
    if (done) {
      await setClinics([...(clinics ?? []), { id, name, at: new Date().toISOString() }]);
      setClinicId("");
      setClinicName("");
      refresh();
    }
  };

  const openStudy = async () => {
    setFormProblem(null);
    const id = studyIdOf(studyName);
    if (!id) return setFormProblem(t("admin.study.nameInvalid"));
    const value = Number(threshold.trim());
    if (!/^\d+$/.test(threshold.trim()) || value < 1 || value > 65535) {
      return setFormProblem(t("admin.study.thresholdInvalid"));
    }
    if (ledger?.studies.member(id)) return setFormProblem(t("admin.study.already"));
    const c = ctx();
    if (!c || !secret) return;
    const done = await action.run(
      {
        circuit: "createStudy",
        args: [id, BigInt(value)],
        privateState: { secretKey: secret, visit: null },
        landing: { kind: "study", id: toHex(id) },
        subject: studyName.trim(),
      },
      c,
    );
    if (done) {
      setStudyName("");
      setThreshold("");
      refresh();
    }
  };

  const studies = ledger ? [...ledger.studies] : [];

  return (
    <>
      <h1 className="title">{t("parties.admin")}</h1>
      <p className="lede">{t("admin.lede")}</p>

      <WalletPanel networkId={settings.networkId} />
      {!connection && <p className="notice">{t("admin.needWallet")}</p>}
      {readError && (
        <p className="status status--error" role="alert">
          {t("action.indexer", { detail: readError })}
        </p>
      )}

      {connection && secret === null && (
        <section className="section" aria-labelledby="secret-heading">
          <h2 id="secret-heading" className="heading">
            {t("admin.secret.title")}
          </h2>
          <p className="hint">{t("admin.secret.hint")}</p>
          <div className="field">
            <label htmlFor="admin-secret">{t("admin.secret.label")}</label>
            <input
              id="admin-secret"
              className="input--wide"
              type="password"
              autoComplete="off"
              spellCheck={false}
              value={secretText}
              onChange={(e) => setSecretText(e.target.value)}
            />
          </div>
          <button type="button" className="bracketed" onClick={() => void importSecret()}>
            {t("admin.secret.import")}
          </button>
          {secretProblem && (
            <p className="status status--error" role="alert">
              {secretProblem}
            </p>
          )}
        </section>
      )}

      {connection && secret && (
        <>
          <p className="status" data-testid="admin-ready">
            {t("admin.secret.kept")}{" "}
            <button type="button" className="bracketed" onClick={() => void setSecret(null)}>
              {t("admin.secret.forget")}
            </button>
          </p>
          <ProverChoice
            offered={settings.provers}
            value={prover}
            onChange={setProver}
            walletConnected
          />

          <section className="section" aria-labelledby="register-heading">
            <h2 id="register-heading" className="heading">
              {t("admin.clinic.title")}
            </h2>
            <p className="hint">{t("admin.clinic.hint")}</p>
            <div className="field-grid">
              <div className="field">
                <label htmlFor="clinic-name">{t("admin.clinic.name")}</label>
                <input
                  id="clinic-name"
                  autoComplete="off"
                  value={clinicName}
                  onChange={(e) => setClinicName(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="clinic-id">{t("admin.clinic.id")}</label>
                <input
                  id="clinic-id"
                  className="input--wide"
                  autoComplete="off"
                  spellCheck={false}
                  value={clinicId}
                  onChange={(e) => setClinicId(e.target.value)}
                />
              </div>
            </div>
            <button
              type="button"
              className="bracketed"
              disabled={action.busy}
              onClick={() => void registerClinic()}
            >
              {t("admin.clinic.register")}
            </button>
          </section>

          <section className="section" aria-labelledby="study-heading">
            <h2 id="study-heading" className="heading">
              {t("admin.study.title")}
            </h2>
            <p className="hint">{t("admin.study.hint")}</p>
            <div className="field-grid">
              <div className="field">
                <label htmlFor="study-name">{t("admin.study.name")}</label>
                <input
                  id="study-name"
                  autoComplete="off"
                  value={studyName}
                  onChange={(e) => setStudyName(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="study-threshold">
                  {t("admin.study.threshold")} <span className="muted">(mg/dL)</span>
                </label>
                <input
                  id="study-threshold"
                  inputMode="numeric"
                  autoComplete="off"
                  value={threshold}
                  onChange={(e) => setThreshold(e.target.value)}
                />
              </div>
            </div>
            <button
              type="button"
              className="bracketed"
              disabled={action.busy}
              onClick={() => void openStudy()}
            >
              {t("admin.study.open")}
            </button>
          </section>

          {formProblem && (
            <p className="status status--error" role="alert">
              {formProblem}
            </p>
          )}
          <ActionStatus {...action} network={settings.networkId} />

          <section className="section" aria-labelledby="clinics-heading">
            <h2 id="clinics-heading" className="heading">
              {t("admin.clinics.title")}
            </h2>
            {(clinics ?? []).length === 0 ? (
              <p className="muted">{t("admin.clinics.none")}</p>
            ) : (
              <div className="table-wrap">
                <table className="table" data-testid="admin-clinics">
                  <thead>
                    <tr>
                      <th scope="col">{t("admin.clinic.name")}</th>
                      <th scope="col">{t("admin.clinic.id")}</th>
                      <th scope="col">{t("admin.onLedger")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(clinics ?? []).map((c) => (
                      <tr key={c.id}>
                        <td>{c.name}</td>
                        <td>
                          <code>{c.id.slice(0, 16)}…</code>
                        </td>
                        <td>
                          {ledger?.clinics.findPathForLeaf(fromHex(c.id))
                            ? t("common.yes")
                            : t("common.no")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="hint">{t("admin.clinics.private")}</p>
          </section>

          <section className="section" aria-labelledby="studies-heading">
            <h2 id="studies-heading" className="heading">
              {t("admin.studies.title")}
            </h2>
            {studies.length === 0 ? (
              <p className="muted">{t("admin.studies.none")}</p>
            ) : (
              <ul data-testid="admin-studies">
                {studies.map(([id, study]) => (
                  <li key={toHex(id)}>
                    <strong>{studyNameOf(id)}</strong>:{" "}
                    {t("admin.studies.rule", { threshold: String(study.glucoseThreshold) })}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </>
  );
}
