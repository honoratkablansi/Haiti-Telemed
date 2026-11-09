import { pureCircuits } from "@telesphoros/contract/managed/telesphoros/contract/index.js";
import { useState, useSyncExternalStore } from "react";
import { useAction } from "../action";
import { stepsOf } from "../actionSteps";
import { activityOf } from "../activity";
import { readUrlOf } from "../chain/read";
import ActionStatus from "../components/ActionStatus";
import { useHistory } from "../history";
import { useProdT } from "../i18n";
import { inspectorItems } from "../inspectorItems";
import { defaultProver } from "../ProverChoice";
import type { Prover, Settings } from "../settings";
import { shortAddress } from "../shell/WalletChip";
import { useLedger, useVaultEntry } from "../store";
import { studyIdOf, studyNameOf } from "../studies";
import ActivityList from "../ui/ActivityList";
import FieldRows from "../ui/FieldRows";
import Inspector from "../ui/Inspector";
import PrimaryButton from "../ui/PrimaryButton";
import SecretField from "../ui/SecretField";
import Segmented from "../ui/Segmented";
import Stepper from "../ui/Stepper";
import ValidationFooter from "../ui/ValidationFooter";
import { fromHex, toHex } from "../vault";
import WalletPanel from "../WalletPanel";
import { currentConnection, subscribeConnection } from "../wallet";

/**
 * A clinic this administrator registered, or a researcher it approved, as kept in its vault: the
 * name is never on-chain.
 */
type RegisteredClinic = { readonly id: string; readonly name: string; readonly at: string };
type ApprovedResearcher = RegisteredClinic;

type Task = "clinic" | "researcher" | "study";

const sameBytes = (a: Uint8Array, b: Uint8Array) =>
  a.length === b.length && a.every((x, i) => x === b[i]);

/**
 * HRDF: registers clinics and approves researchers by their ID, and opens studies, paid by its own wallet. On the left, what
 * the administrator does; on the right, what happened (doc/PREPROD_WEB_APP_DESIGN.md).
 */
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
  const [researchers, setResearchers] = useVaultEntry<ApprovedResearcher[]>("admin/researchers");
  const [prover, setProver] = useState<Prover>(defaultProver(settings.provers));
  const [task, setTask] = useState<Task>("clinic");
  const action = useAction("admin");
  const history = useHistory("admin");

  const [secretText, setSecretText] = useState("");
  const [secretProblem, setSecretProblem] = useState<string | null>(null);
  const [clinicName, setClinicName] = useState("");
  const [clinicId, setClinicId] = useState("");
  const [researcherName, setResearcherName] = useState("");
  const [researcherId, setResearcherId] = useState("");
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

  // What the form says as it is typed (the reference's "✓ Valid JSON").
  const id = clinicId.trim().toLowerCase();
  const name = clinicName.trim();
  const clinicCheck: { ok: boolean | null; text: string } =
    name === "" && id === ""
      ? { ok: null, text: t("admin.check.clinicEmpty") }
      : name === "" || name.length > 60
        ? { ok: false, text: t("admin.clinic.nameInvalid") }
        : !/^[0-9a-f]{64}$/.test(id)
          ? { ok: false, text: t("admin.clinic.idInvalid") }
          : ledger?.registered.member(pureCircuits.registeredTag(fromHex(id)))
            ? { ok: false, text: t("admin.clinic.already") }
            : { ok: true, text: t("admin.check.clinicReady", { name }) };
  const rid = researcherId.trim().toLowerCase();
  const rname = researcherName.trim();
  const researcherCheck: { ok: boolean | null; text: string } =
    rname === "" && rid === ""
      ? { ok: null, text: t("admin.check.researcherEmpty") }
      : rname === "" || rname.length > 60
        ? { ok: false, text: t("admin.researcher.nameInvalid") }
        : !/^[0-9a-f]{64}$/.test(rid)
          ? { ok: false, text: t("admin.researcher.idInvalid") }
          : ledger?.approved.member(pureCircuits.approvedTag(fromHex(rid)))
            ? { ok: false, text: t("admin.researcher.already") }
            : { ok: true, text: t("admin.check.researcherReady", { name: rname }) };
  const studyId = studyIdOf(studyName);
  const value = Number(threshold.trim());
  const studyCheck: { ok: boolean | null; text: string } =
    studyName.trim() === "" && threshold.trim() === ""
      ? { ok: null, text: t("admin.check.studyEmpty") }
      : !studyId
        ? { ok: false, text: t("admin.study.nameInvalid") }
        : !/^\d+$/.test(threshold.trim()) || value < 1 || value > 65535
          ? { ok: false, text: t("admin.study.thresholdInvalid") }
          : ledger?.studies.member(studyId)
            ? { ok: false, text: t("admin.study.already") }
            : {
                ok: true,
                text: t("admin.check.studyReady", { name: studyName.trim(), threshold: value }),
              };

  const registerClinic = async () => {
    setFormProblem(null);
    if (!clinicCheck.ok) return setFormProblem(clinicCheck.text);
    const c = ctx();
    if (!c || !secret) return;
    const done = await action.run(
      {
        circuit: "registerClinic",
        args: [fromHex(id)],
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

  const approveResearcher = async () => {
    setFormProblem(null);
    if (!researcherCheck.ok) return setFormProblem(researcherCheck.text);
    const c = ctx();
    if (!c || !secret) return;
    const done = await action.run(
      {
        circuit: "approveResearcher",
        args: [fromHex(rid)],
        privateState: { secretKey: secret, visit: null },
        landing: { kind: "researcher", id: rid },
        subject: rname,
      },
      c,
    );
    if (done) {
      await setResearchers([
        ...(researchers ?? []),
        { id: rid, name: rname, at: new Date().toISOString() },
      ]);
      setResearcherId("");
      setResearcherName("");
      refresh();
    }
  };

  const openStudy = async () => {
    setFormProblem(null);
    if (!studyCheck.ok || !studyId) return setFormProblem(studyCheck.text);
    const c = ctx();
    if (!c || !secret) return;
    const done = await action.run(
      {
        circuit: "createStudy",
        args: [studyId, BigInt(value)],
        privateState: { secretKey: secret, visit: null },
        landing: { kind: "study", id: toHex(studyId) },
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
  const steps = stepsOf(action, { prover, payer: "own" }, t);
  const ready = connection && secret;

  return (
    <>
      <h1 className="title">{t("parties.admin")}</h1>
      <p className="lede">{t("admin.lede")}</p>
      {readError && (
        <p className="status status--error" role="alert">
          {t("action.indexer", { detail: readError })}
        </p>
      )}

      <div className="workspace">
        <div className="workspace__compose">
          {!connection && (
            <>
              <WalletPanel networkId={settings.networkId} />
              <p className="notice">{t("admin.needWallet")}</p>
            </>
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

          {ready && (
            <>
              <FieldRows
                label={t("admin.standing")}
                rows={[
                  {
                    label: t("wallet.title"),
                    value: shortAddress(connection.addresses.unshielded),
                    mono: true,
                  },
                  {
                    label: t("admin.secret.short"),
                    value: <SecretField value={toHex(secret)} label={t("admin.secret.short")} />,
                    testId: "admin-ready",
                    action: (
                      <button
                        type="button"
                        className="link-button"
                        onClick={() => void setSecret(null)}
                      >
                        {t("admin.secret.forget")}
                      </button>
                    ),
                  },
                ]}
              />

              <section className="section compose" aria-labelledby="task-heading">
                <h2 id="task-heading" className="visually-hidden">
                  {t("admin.task")}
                </h2>
                <Segmented
                  name="admin-task"
                  label={t("admin.task")}
                  value={task}
                  onChange={(v) => {
                    setTask(v);
                    setFormProblem(null);
                  }}
                  options={[
                    { value: "clinic", label: t("admin.clinic.title") },
                    { value: "researcher", label: t("admin.researcher.title") },
                    { value: "study", label: t("admin.study.title") },
                  ]}
                />
                {task === "clinic" ? (
                  <>
                    <p className="hint">{t("admin.clinic.hint")}</p>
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
                    <ValidationFooter ok={clinicCheck.ok} text={clinicCheck.text} />
                  </>
                ) : task === "researcher" ? (
                  <>
                    <p className="hint">{t("admin.researcher.hint")}</p>
                    <div className="field">
                      <label htmlFor="researcher-name">{t("admin.researcher.name")}</label>
                      <input
                        id="researcher-name"
                        autoComplete="off"
                        value={researcherName}
                        onChange={(e) => setResearcherName(e.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="researcher-id">{t("admin.researcher.id")}</label>
                      <input
                        id="researcher-id"
                        className="input--wide"
                        autoComplete="off"
                        spellCheck={false}
                        value={researcherId}
                        onChange={(e) => setResearcherId(e.target.value)}
                      />
                    </div>
                    <ValidationFooter ok={researcherCheck.ok} text={researcherCheck.text} />
                  </>
                ) : (
                  <>
                    <p className="hint">{t("admin.study.hint")}</p>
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
                    <ValidationFooter ok={studyCheck.ok} text={studyCheck.text} />
                  </>
                )}
                <Segmented
                  name="admin-prover"
                  label={t("prover.legend")}
                  value={prover}
                  onChange={setProver}
                  options={settings.provers.map((p) => ({
                    value: p,
                    label: t(`prover.${p}`),
                    hint: t(`prover.${p}.hint`),
                  }))}
                />
                {formProblem && (
                  <p className="status status--error" role="alert">
                    {formProblem}
                  </p>
                )}
                <PrimaryButton
                  disabled={action.busy}
                  onPress={() =>
                    void (task === "clinic"
                      ? registerClinic()
                      : task === "researcher"
                        ? approveResearcher()
                        : openStudy())
                  }
                >
                  {task === "clinic"
                    ? t("admin.clinic.register")
                    : task === "researcher"
                      ? t("admin.researcher.approve")
                      : t("admin.study.open")}
                </PrimaryButton>
              </section>
            </>
          )}
        </div>

        <div className="workspace__result">
          {steps && <Stepper steps={steps} label={t("steps.label")} announce={false} />}
          <ActionStatus {...action} network={settings.networkId} />
          {action.result && (
            <Inspector
              publicItems={inspectorItems(action.result.disclosure.public, t)}
              privateItems={inspectorItems(action.result.disclosure.private, t)}
              transaction={{
                id: action.result.txId,
                bytes: action.result.bytes,
                hex: action.result.provenHex,
              }}
            />
          )}
          <ActivityList
            title={t("activity.title")}
            empty={t("activity.none")}
            items={history.map((e) =>
              activityOf(e, t, (entry) => {
                const c = ctx();
                if (c) void action.retry(entry, c).then(refresh);
              }),
            )}
          />

          {ready && (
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
          )}

          {ready && (
            <section className="section" aria-labelledby="researchers-heading">
              <h2 id="researchers-heading" className="heading">
                {t("admin.researchers.title")}
              </h2>
              {(researchers ?? []).length === 0 ? (
                <p className="muted">{t("admin.researchers.none")}</p>
              ) : (
                <div className="table-wrap">
                  <table className="table" data-testid="admin-researchers">
                    <thead>
                      <tr>
                        <th scope="col">{t("admin.researcher.name")}</th>
                        <th scope="col">{t("admin.researcher.id")}</th>
                        <th scope="col">{t("admin.onLedger")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(researchers ?? []).map((r) => (
                        <tr key={r.id}>
                          <td>{r.name}</td>
                          <td>
                            <code>{r.id.slice(0, 16)}…</code>
                          </td>
                          <td>
                            {ledger?.researchers.findPathForLeaf(fromHex(r.id))
                              ? t("common.yes")
                              : t("common.no")}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <p className="hint">{t("admin.researchers.private")}</p>
            </section>
          )}

          {ready && (
            <section className="section" aria-labelledby="studies-heading">
              <h2 id="studies-heading" className="heading">
                {t("admin.studies.title")}
              </h2>
              {studies.length === 0 ? (
                <p className="muted">{t("admin.studies.none")}</p>
              ) : (
                <ul data-testid="admin-studies">
                  {studies.map(([sid, study]) => (
                    <li key={toHex(sid)}>
                      <strong>{studyNameOf(sid)}</strong>:{" "}
                      {t("admin.studies.rule", { threshold: String(study.glucoseThreshold) })}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>
      </div>
    </>
  );
}
