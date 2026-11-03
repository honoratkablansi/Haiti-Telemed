import { EntryError, visitFromInput } from "@telesphoros/backend/data/entry";
import { toRecord } from "@telesphoros/backend/data/record";
import { CLINICS } from "@telesphoros/backend/data/synthetic";
import { commitmentOf, newBundle, type VisitBundle } from "@telesphoros/backend/storage/bundle";
import { pureCircuits } from "@telesphoros/contract/managed/telesphoros/contract/index.js";
import { type ReactNode, useState, useSyncExternalStore } from "react";
import type { VisitInput } from "../../lib/api";
import { checkVisit, emptyVisit, type Problem } from "../../lib/visitForm";
import { useAction } from "../action";
import { stepsOf } from "../actionSteps";
import { activityOf } from "../activity";
import { readUrlOf } from "../chain/read";
import ActionStatus from "../components/ActionStatus";
import VisitCopyPanel from "../components/VisitCopyPanel";
import {
  FORM_FIELDS,
  FORM_LIMITS,
  type FormGroup,
  sectionState,
  VisitFormFields,
  VisitReview,
} from "../components/VisitForm";
import { useHistory } from "../history";
import { useProdT } from "../i18n";
import { inspectorItems } from "../inspectorItems";
import { defaultProver } from "../ProverChoice";
import type { Prover, Settings } from "../settings";
import { shortAddress } from "../shell/WalletChip";
import { useLedger, useVaultEntry } from "../store";
import ActivityList from "../ui/ActivityList";
import FieldRows from "../ui/FieldRows";
import Inspector from "../ui/Inspector";
import PrimaryButton from "../ui/PrimaryButton";
import QrTile from "../ui/QrTile";
import Segmented from "../ui/Segmented";
import StatusPill from "../ui/StatusPill";
import Stepper from "../ui/Stepper";
import { fromHex, toHex } from "../vault";
import { commitmentHex } from "../visitCopy";
import WalletPanel from "../WalletPanel";
import { currentConnection, subscribeConnection } from "../wallet";

/** The clinic's identity, kept in its browser: its secret and which pilot site it is. */
type Identity = { readonly secret: Uint8Array; readonly site: (typeof CLINICS)[number] };

type Stage = "form" | "review" | "done";

/** A section of the form that can be folded, with whether it is done or has fields to correct. */
function FormSection({
  title,
  pill,
  children,
}: {
  title: string;
  pill: ReactNode;
  children: ReactNode;
}) {
  return (
    <details className="form-section" open>
      <summary className="form-section__summary">
        <span className="form-section__title">{title}</span>
        {pill}
      </summary>
      <div className="form-section__body">{children}</div>
    </details>
  );
}

/**
 * A clinic records visits: the full record stays in its browser, encrypted; only a salted
 * commitment goes on-chain. The patient gets a copy of the visit. The form is on the left, in the
 * order of the consultation; the review, the stages and the copy stay in view on the right.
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
  const [prover, setProver] = useState<Prover>(defaultProver(settings.provers));
  const action = useAction("clinic");
  const history = useHistory("clinic");

  const [site, setSite] = useState<string>("");
  const [stage, setStage] = useState<Stage>("form");
  const [input, setInputState] = useState<VisitInput>(emptyVisit);
  const [patientRef, setPatientRefState] = useState("");
  const [problems, setProblems] = useState<Record<string, Problem>>({});
  const [checked, setChecked] = useState(false);
  const [recorded, setRecorded] = useState<VisitBundle | null>(null);
  const [shown, setShown] = useState<VisitBundle | null>(null);

  // A change to the form after the check goes back to the form: the review must show what is recorded.
  const setInput = (f: (v: VisitInput) => VisitInput) => {
    setInputState(f);
    if (stage === "review") setStage("form");
  };
  const setPatientRef = (v: string) => {
    setPatientRefState(v);
    if (stage === "review") setStage("form");
  };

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
    setChecked(true);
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
    setInputState(emptyVisit());
    setPatientRefState("");
    setProblems({});
    setChecked(false);
    setRecorded(null);
    action.reset();
    setStage("form");
  };

  const pillOf = (group: FormGroup) => {
    const state = sectionState(group, input, patientRef, checked ? problems : {});
    if (typeof state === "number") {
      return (
        <StatusPill kind="danger">{t("clinic.section.toCorrect", { count: state })}</StatusPill>
      );
    }
    return state === "done" ? (
      <StatusPill kind="success">{t("clinic.section.done")}</StatusPill>
    ) : (
      <StatusPill kind="neutral">{t("clinic.section.toFill")}</StatusPill>
    );
  };

  const steps = stepsOf(action, { prover, payer: "own" }, t);
  const canRecord = identity && registered && connection;

  return (
    <>
      <h1 className="title">{t("parties.clinic")}</h1>
      <p className="lede">{t("clinic.lede")}</p>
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
              <p className="notice">{t("clinic.needWallet")}</p>
            </>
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
              {connection && (
                <FieldRows
                  label={identity.site}
                  rows={[
                    {
                      label: t("wallet.title"),
                      value: shortAddress(connection.addresses.unshielded),
                      mono: true,
                    },
                    {
                      label: t("clinic.status"),
                      value:
                        ledger === null ? (
                          "…"
                        ) : registered ? (
                          <span data-testid="clinic-registered">
                            <StatusPill kind="success">{t("clinic.pill.registered")}</StatusPill>
                          </span>
                        ) : (
                          <span data-testid="clinic-not-registered">
                            <StatusPill kind="neutral">{t("clinic.pill.notRegistered")}</StatusPill>
                          </span>
                        ),
                    },
                  ]}
                />
              )}
              <QrTile
                value={toHex(clinicId)}
                label={t("clinic.qrLabel")}
                caption={t("clinic.giveId")}
                textTestId="clinic-id"
              />
              {!registered && connection && (
                <button type="button" className="bracketed" onClick={refresh}>
                  {t("clinic.checkAgain")}
                </button>
              )}
            </section>
          )}

          {canRecord && stage !== "done" && (
            <section className="section compose" aria-labelledby="visit-heading">
              <h2 id="visit-heading" className="heading">
                {t("clinic.newVisit")}
              </h2>
              <p className="notice" role="note">
                {t("network.synthetic")}
              </p>
              <form
                className="visit-form"
                noValidate
                onSubmit={(e) => {
                  e.preventDefault();
                  review();
                }}
              >
                {(["patient", "triage", "labs", "doctor"] as const).map((group) => (
                  <FormSection key={group} title={t(`visit.group.${group}`)} pill={pillOf(group)}>
                    <VisitFormFields
                      only={group}
                      input={input}
                      setInput={setInput}
                      patientRef={patientRef}
                      setPatientRef={setPatientRef}
                      problems={problems}
                    />
                  </FormSection>
                ))}
                {Object.keys(problems).length > 0 && (
                  <p className="status status--error" role="alert">
                    {t("clinic.fix", { count: Object.keys(problems).length })}
                  </p>
                )}
                <Segmented
                  name="clinic-prover"
                  label={t("prover.legend")}
                  value={prover}
                  onChange={setProver}
                  options={settings.provers.map((p) => ({
                    value: p,
                    label: t(`prover.${p}`),
                    hint: t(`prover.${p}.hint`),
                  }))}
                />
                {stage === "form" && (
                  <PrimaryButton onPress={review}>{t("clinic.toReview")}</PrimaryButton>
                )}
              </form>
            </section>
          )}
        </div>

        <div className="workspace__result">
          {canRecord && stage === "review" && (
            <section className="section compose" aria-labelledby="review-heading">
              <h2 id="review-heading" className="heading">
                {t("clinic.review")}
              </h2>
              <div className="review">
                <VisitReview input={input} patientRef={patientRef} />
              </div>
              <p className="notice" role="note">
                {t("clinic.public")}
              </p>
              <div className="actions-row">
                <button
                  type="button"
                  className="bracketed"
                  disabled={action.busy}
                  onClick={() => setStage("form")}
                >
                  {t("clinic.back")}
                </button>
              </div>
              <PrimaryButton disabled={action.busy} onPress={() => void record()}>
                {t("clinic.record")}
              </PrimaryButton>
            </section>
          )}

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

          {stage === "done" && recorded && (
            <>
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
                        <th scope="col">{t("clinic.copy")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(visits ?? []).map((v) => (
                        <tr key={commitmentHex(v)}>
                          <td>{v.visit.visitDate}</td>
                          <td>{v.visit.patient.syntheticId}</td>
                          <td>{v.visit.labs.glucose} mg/dL</td>
                          <td>
                            <button
                              type="button"
                              className="link-button"
                              onClick={() => setShown(shown === v ? null : v)}
                            >
                              {t("clinic.showCopy")}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {shown && stage !== "done" && <VisitCopyPanel bundle={shown} />}
            </section>
          )}

          <ActivityList
            title={t("activity.title")}
            empty={t("activity.none")}
            items={history.map((e) =>
              activityOf(e, t, (entry) => {
                if (connection && readUrl) {
                  void action.retry(entry, { settings, connection, prover, readUrl }).then(refresh);
                }
              }),
            )}
          />
        </div>
      </div>
    </>
  );
}
