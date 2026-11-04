import { openingOf, type VisitBundle } from "@telesphoros/backend/storage/bundle";
import { pureCircuits } from "@telesphoros/contract/managed/telesphoros/contract/index.js";
import { useEffect, useState, useSyncExternalStore } from "react";
import { parseRequestCode } from "../../lib/requestCode";
import { type ActionRequest, useAction } from "../action";
import { stepsOf } from "../actionSteps";
import { activityOf } from "../activity";
import { answeredVisit } from "../answers";
import { readUrlOf } from "../chain/read";
import ActionStatus from "../components/ActionStatus";
import QrScanner from "../components/QrScanner";
import { useHistory } from "../history";
import { useProdT } from "../i18n";
import { inspectorItems } from "../inspectorItems";
import { defaultPayer, payersFor } from "../PayerChoice";
import { defaultProver } from "../ProverChoice";
import { downloadText } from "../proofFile";
import type { Payer, Prover, Settings } from "../settings";
import { useLedger, useVaultEntry } from "../store";
import { studyNameOf } from "../studies";
import ActivityList from "../ui/ActivityList";
import Inspector from "../ui/Inspector";
import PrimaryButton from "../ui/PrimaryButton";
import QrTile from "../ui/QrTile";
import Segmented from "../ui/Segmented";
import StatusPill from "../ui/StatusPill";
import Stepper from "../ui/Stepper";
import ValidationFooter from "../ui/ValidationFooter";
import { fromHex, toHex } from "../vault";
import { commitmentHex, decodeCopy } from "../visitCopy";
import WalletPanel from "../WalletPanel";
import { currentConnection, subscribeConnection } from "../wallet";

type Received = "added" | "known" | "other patient" | "not a copy";

/**
 * The patient's page, which needs no wallet: their card, their visits, their consents, and
 * answering a researcher. Their secret and visit copies stay in this browser, encrypted. On a
 * phone, what happened slides up from the bottom while an action runs, so its stages stay in view,
 * and folds down to one line when it is done: the action's section then says how it went.
 */
export default function PatientPage({ settings }: { settings: Settings }) {
  const { t } = useProdT();
  const connection = useSyncExternalStore(subscribeConnection, currentConnection);
  const readUrl = readUrlOf(settings, connection);
  const { ledger, error: readError, refresh } = useLedger(readUrl, settings.contractAddress);
  const [secret, setSecret] = useVaultEntry<Uint8Array>("patient/secret");
  const [visits, setVisits] = useVaultEntry<VisitBundle[]>("patient/visits");
  const [prover, setProver] = useState<Prover>(defaultProver(settings.provers));
  const consentPayers = payersFor(settings.payers, false);
  const answerPayers = payersFor(settings.payers, true);
  const [consentPayer, setConsentPayer] = useState<Payer>(defaultPayer(consentPayers));
  const [answerPayer, setAnswerPayer] = useState<Payer>(defaultPayer(answerPayers));
  const consent = useAction("patient");
  const answer = useAction("patient");
  const history = useHistory("patient");
  const [last, setLast] = useState<"consent" | "answer" | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  const [scanning, setScanning] = useState<"clinic" | "visit" | "request" | null>(null);
  const [cardClinic, setCardClinic] = useState("");
  const [received, setReceived] = useState<Received | null>(null);
  const [code, setCode] = useState("");
  const [visitId, setVisitId] = useState<string | null>(null);

  // The patient's secret is made on this device the first time the page opens.
  useEffect(() => {
    if (secret === null) void setSecret(crypto.getRandomValues(new Uint8Array(32)));
  }, [secret, setSecret]);

  // Each clinic sees a different pseudonym: the card shows the one for the clinic entered.
  const clinicIdHex = cardClinic.trim().toLowerCase();
  const clinicValid = /^[0-9a-f]{64}$/.test(clinicIdHex);
  const patientRef =
    secret && clinicValid ? toHex(pureCircuits.patientRef(secret, fromHex(clinicIdHex))) : null;
  const clinicRegistered =
    clinicValid && !!ledger?.registered.member(pureCircuits.registeredTag(fromHex(clinicIdHex)));

  const receive = async (text: string) => {
    setScanning(null);
    const bundle = decodeCopy(text.trim());
    if (!bundle) return setReceived("not a copy");
    // A copy is this patient's if its pseudonym is theirs at the clinic that recorded it.
    const mine = secret && toHex(pureCircuits.patientRef(secret, fromHex(bundle.clinicId)));
    if (bundle.patientRef !== mine) return setReceived("other patient");
    const id = commitmentHex(bundle);
    if ((visits ?? []).some((v) => commitmentHex(v) === id)) return setReceived("known");
    await setVisits([...(visits ?? []), bundle]);
    setReceived("added");
  };

  const openFile = async (file: File | undefined) => {
    if (file) await receive(await file.text());
  };

  const needsWallet = (p: Payer) => (p === "own" || prover === "wallet") && !connection;
  const ctx = (payer: Payer) => (readUrl ? { settings, connection, prover, readUrl, payer } : null);

  const toggleConsent = async (study: Uint8Array, active: boolean) => {
    const c = ctx(consentPayer);
    if (!secret || !c) return;
    const tag = pureCircuits.consentTag(secret, study);
    const request: ActionRequest = {
      circuit: active ? "revokeConsent" : "grantConsent",
      args: [study],
      privateState: { secretKey: secret, visit: null },
      landing: { kind: "consent", tag: toHex(tag), present: !active },
      subject: studyNameOf(study),
    };
    setLast("consent");
    setSheetOpen(true);
    const done = await consent.run(request, c);
    setSheetOpen(false);
    if (done) refresh();
  };

  const request = parseRequestCode(code);
  const askedStudy = request ? fromHex(request.study) : null;
  const asked =
    askedStudy && ledger?.studies.member(askedStudy) ? ledger.studies.lookup(askedStudy) : null;
  const hasConsent = !!(
    secret &&
    askedStudy &&
    ledger?.consents.member(pureCircuits.consentTag(secret, askedStudy))
  );
  const myVisits = visits ?? [];
  // Once the patient answered for the study, every answer for it must use the same visit.
  const pinned =
    secret && askedStudy ? answeredVisit(ledger, secret, askedStudy, myVisits) : undefined;
  const chosen =
    pinned ?? myVisits.find((v) => commitmentHex(v) === visitId) ?? myVisits[myVisits.length - 1];

  const sendAnswer = async () => {
    const c = ctx(answerPayer);
    if (!secret || !request || !askedStudy || !chosen || !c) return;
    const requestSecret = fromHex(request.requestSecret);
    const key = pureCircuits.requestKey(requestSecret, askedStudy);
    setLast("answer");
    setSheetOpen(true);
    const done = await answer.run(
      {
        circuit: "proveEligibility",
        args: [requestSecret, askedStudy],
        privateState: { secretKey: secret, visit: openingOf(chosen) },
        landing: { kind: "answer", key: toHex(key) },
        subject: studyNameOf(askedStudy),
      },
      c,
    );
    setSheetOpen(false);
    if (done?.proofFile) {
      downloadText(JSON.stringify(done.proofFile), `answer-${request.study.slice(0, 8)}.json`);
    }
    if (done) refresh();
  };

  const studies = ledger ? [...ledger.studies] : [];
  const current = last === "consent" ? consent : last === "answer" ? answer : null;
  const steps = current
    ? stepsOf(current, { prover, payer: last === "consent" ? consentPayer : answerPayer }, t)
    : null;
  const busy = consent.busy || answer.busy;

  const payerOptions = (offered: readonly Payer[]) =>
    offered.map((p) => ({ value: p, label: t(`payer.${p}`), hint: t(`payer.${p}.hint`) }));

  return (
    <>
      <h1 className="title">{t("parties.patient")}</h1>
      <p className="lede">{t("patient.lede")}</p>
      {!readUrl && (
        <p className="status status--error" role="alert">
          {t("patient.noReader")}
        </p>
      )}
      {readError && (
        <p className="status status--error" role="alert">
          {t("action.indexer", { detail: readError })}
        </p>
      )}

      <div className="workspace">
        <div className="workspace__compose">
          {secret && (
            <section className="section" aria-labelledby="card-heading">
              <h2 id="card-heading" className="heading">
                {t("patient.card.title")}
              </h2>
              <p className="hint">{t("patient.card.clinicHint")}</p>
              {scanning === "clinic" ? (
                <QrScanner
                  onText={(text) => {
                    setScanning(null);
                    setCardClinic(text.trim());
                  }}
                  onCancel={() => setScanning(null)}
                />
              ) : (
                <>
                  <div className="field">
                    <label htmlFor="card-clinic">{t("patient.card.clinic")}</label>
                    <input
                      id="card-clinic"
                      className="input--wide"
                      autoComplete="off"
                      spellCheck={false}
                      value={cardClinic}
                      onChange={(e) => setCardClinic(e.target.value)}
                    />
                  </div>
                  <button type="button" className="bracketed" onClick={() => setScanning("clinic")}>
                    {t("patient.card.scanClinic")}
                  </button>
                </>
              )}
              {clinicIdHex !== "" && !clinicValid && (
                <p className="status status--error" role="alert">
                  {t("patient.card.clinicInvalid")}
                </p>
              )}
              {clinicValid && ledger && !clinicRegistered && (
                <p className="status status--error" role="alert">
                  {t("patient.card.notRegistered")}
                </p>
              )}
              {patientRef && (
                <QrTile
                  value={patientRef}
                  label={t("patient.card.qrLabel")}
                  caption={t("patient.card.hint")}
                  textTestId="patient-ref"
                />
              )}
            </section>
          )}

          <section className="section" aria-labelledby="receive-heading">
            <h2 id="receive-heading" className="heading">
              {t("patient.receive.title")}
            </h2>
            <p className="hint">{t("patient.receive.hint")}</p>
            {scanning === "visit" ? (
              <QrScanner onText={(text) => void receive(text)} onCancel={() => setScanning(null)} />
            ) : (
              <p className="actions-row">
                <button type="button" className="bracketed" onClick={() => setScanning("visit")}>
                  {t("patient.receive.scan")}
                </button>
                <label className="bracketed">
                  {t("patient.receive.file")}
                  <input
                    type="file"
                    accept="application/json,.json"
                    className="visually-hidden"
                    onChange={(e) => void openFile(e.target.files?.[0])}
                  />
                </label>
              </p>
            )}
            {received && (
              <p
                className={
                  received === "added" || received === "known" ? "status" : "status status--error"
                }
                role={received === "added" || received === "known" ? "status" : "alert"}
                data-testid="received"
              >
                {t(`patient.received.${received}`)}
              </p>
            )}
          </section>

          <section className="section" aria-labelledby="visits-heading">
            <h2 id="visits-heading" className="heading">
              {t("patient.visits.title")}
            </h2>
            {myVisits.length === 0 ? (
              <p className="muted">{t("patient.visits.none")}</p>
            ) : (
              <ul className="activity__list" data-testid="patient-visits">
                {myVisits.map((v) => {
                  const id = commitmentHex(v);
                  const onLedger = ledger?.visits.findPathForLeaf(fromHex(id)) !== undefined;
                  return (
                    <li key={id} className="activity__row activity__row--wide">
                      <StatusPill kind={ledger ? (onLedger ? "success" : "danger") : "neutral"}>
                        {ledger
                          ? onLedger
                            ? t("patient.visits.onLedger")
                            : t("patient.visits.notOnLedger")
                          : "…"}
                      </StatusPill>
                      <span className="activity__label">
                        {t("patient.visits.item", {
                          date: v.visit.visitDate,
                          clinic: v.visit.clinic,
                          glucose: v.visit.labs.glucose,
                        })}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {secret && (
            <section className="section" aria-labelledby="consents-heading">
              <h2 id="consents-heading" className="heading">
                {t("patient.consents.title")}
              </h2>
              <p className="hint">{t("patient.consents.hint")}</p>
              {settings.provers.length > 1 && (
                <Segmented
                  name="patient-prover"
                  label={t("prover.legend")}
                  value={prover}
                  onChange={setProver}
                  options={settings.provers.map((p) => ({
                    value: p,
                    label: t(`prover.${p}`),
                    hint: t(`prover.${p}.hint`),
                    disabled: p === "wallet" && !connection,
                  }))}
                />
              )}
              {consentPayers.length > 1 && (
                <Segmented
                  name="consent-payer"
                  label={t("payer.legend")}
                  value={consentPayer}
                  onChange={setConsentPayer}
                  options={payerOptions(consentPayers)}
                />
              )}
              {consentPayer === "own" && (
                <p className="notice" role="note" data-testid="own-wallet-warning">
                  {t("payer.own.warning")}
                </p>
              )}
              {needsWallet(consentPayer) && <WalletPanel networkId={settings.networkId} />}
              {studies.length === 0 ? (
                <p className="muted">{t("admin.studies.none")}</p>
              ) : (
                <ul className="roles" data-testid="patient-consents">
                  {studies.map(([id, study]) => {
                    const active =
                      ledger?.consents.member(pureCircuits.consentTag(secret, id)) ?? false;
                    return (
                      <li key={toHex(id)} className="role">
                        <strong>{studyNameOf(id)}</strong>{" "}
                        <span className="muted">
                          {t("admin.studies.rule", { threshold: String(study.glucoseThreshold) })}.{" "}
                          {active ? t("patient.consents.given") : t("patient.consents.notGiven")}
                        </span>{" "}
                        <button
                          type="button"
                          className="bracketed"
                          disabled={busy || needsWallet(consentPayer)}
                          onClick={() => void toggleConsent(id, active)}
                        >
                          {active ? t("patient.consents.withdraw") : t("patient.consents.agree")}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
              <ActionStatus {...consent} network={settings.networkId} />
            </section>
          )}

          {secret && (
            <section className="section compose" aria-labelledby="answer-heading">
              <h2 id="answer-heading" className="heading">
                {t("patient.answer.title")}
              </h2>
              <p className="hint">{t("patient.answer.hint")}</p>
              {scanning === "request" ? (
                <QrScanner
                  onText={(text) => {
                    setScanning(null);
                    setCode(text.trim());
                  }}
                  onCancel={() => setScanning(null)}
                />
              ) : (
                <>
                  <div className="field">
                    <label htmlFor="request-code">{t("patient.answer.code")}</label>
                    <input
                      id="request-code"
                      className="input--wide"
                      autoComplete="off"
                      spellCheck={false}
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                    />
                  </div>
                  <button
                    type="button"
                    className="bracketed"
                    onClick={() => setScanning("request")}
                  >
                    {t("patient.answer.scan")}
                  </button>
                </>
              )}
              {code.trim() !== "" && !request && (
                <p className="status status--error" role="alert">
                  {t("patient.answer.notACode")}
                </p>
              )}
              {request && askedStudy && (
                <>
                  <p data-testid="asked">
                    {t("patient.answer.asking", { study: studyNameOf(askedStudy) })}{" "}
                    {asked &&
                      t("admin.studies.rule", { threshold: String(asked.glucoseThreshold) })}
                  </p>
                  <p className="notice" role="note">
                    {t("patient.answer.learns")}
                  </p>
                  {pinned && (
                    <p className="notice" role="note" data-testid="pinned-visit">
                      {t("patient.answer.pinned", {
                        date: pinned.visit.visitDate,
                        clinic: pinned.visit.clinic,
                      })}
                    </p>
                  )}
                  {!pinned && myVisits.length > 1 && (
                    <Segmented
                      name="answer-visit"
                      label={t("patient.answer.whichVisit")}
                      value={commitmentHex(chosen ?? (myVisits[0] as VisitBundle))}
                      onChange={setVisitId}
                      options={myVisits.map((v) => ({
                        value: commitmentHex(v),
                        label: t("patient.answer.visitOn", {
                          date: v.visit.visitDate,
                          clinic: v.visit.clinic,
                        }),
                      }))}
                    />
                  )}
                  {answerPayers.length > 1 && (
                    <Segmented
                      name="answer-payer"
                      label={t("payer.legend")}
                      value={answerPayer}
                      onChange={setAnswerPayer}
                      options={payerOptions(answerPayers)}
                    />
                  )}
                  {answerPayer === "own" && (
                    <p className="notice" role="note" data-testid="own-wallet-warning">
                      {t("payer.own.warning")}
                    </p>
                  )}
                  {answerPayer === "researcher" && (
                    <p className="hint">{t("payer.researcher.how")}</p>
                  )}
                  {needsWallet(answerPayer) && <WalletPanel networkId={settings.networkId} />}
                  <ValidationFooter
                    ok={hasConsent && myVisits.length > 0}
                    text={
                      !hasConsent
                        ? t("patient.answer.needConsent")
                        : myVisits.length === 0
                          ? t("patient.answer.needVisit")
                          : t("patient.answer.ready")
                    }
                  />
                  <PrimaryButton
                    disabled={busy || myVisits.length === 0 || needsWallet(answerPayer)}
                    onPress={() => void sendAnswer()}
                  >
                    {t("patient.answer.send")}
                  </PrimaryButton>
                  {answer.result?.proofFile && (
                    <p>
                      <button
                        type="button"
                        className="bracketed"
                        onClick={() =>
                          answer.result?.proofFile &&
                          downloadText(
                            JSON.stringify(answer.result.proofFile),
                            `answer-${request.study.slice(0, 8)}.json`,
                          )
                        }
                      >
                        {t("patient.answer.downloadAgain")}
                      </button>
                    </p>
                  )}
                </>
              )}
              <ActionStatus {...answer} network={settings.networkId} />
            </section>
          )}
        </div>

        <div
          className={`workspace__result${steps ? " sheet" : ""}${steps && !sheetOpen ? " sheet--closed" : ""}`}
          data-testid="result-panel"
        >
          {steps && (
            <button
              type="button"
              className="sheet__handle"
              aria-expanded={sheetOpen}
              onClick={() => setSheetOpen((o) => !o)}
            >
              {sheetOpen ? t("sheet.hide") : t("sheet.show")}
            </button>
          )}
          {steps && <Stepper steps={steps} label={t("steps.label")} announce={false} />}
          {current?.result && (
            <Inspector
              publicItems={inspectorItems(current.result.disclosure.public, t)}
              privateItems={inspectorItems(current.result.disclosure.private, t)}
              transaction={{
                id: current.result.txId,
                bytes: current.result.bytes,
                hex: current.result.provenHex,
              }}
            />
          )}
          <ActivityList
            title={t("activity.title")}
            empty={t("activity.none")}
            items={history.map((e) =>
              activityOf(e, t, (entry) => {
                const c = ctx(entry.payer ?? "hrdf");
                if (!c) return;
                const runner = entry.circuit === "proveEligibility" ? answer : consent;
                setLast(entry.circuit === "proveEligibility" ? "answer" : "consent");
                setSheetOpen(true);
                void runner.retry(entry, c).then(() => {
                  setSheetOpen(false);
                  refresh();
                });
              }),
            )}
          />
        </div>
      </div>
    </>
  );
}
