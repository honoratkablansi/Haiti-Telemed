import { openingOf, type VisitBundle } from "@telesphoros/backend/storage/bundle";
import { pureCircuits } from "@telesphoros/contract/managed/telesphoros/contract/index.js";
import { useEffect, useState, useSyncExternalStore } from "react";
import QrCode from "../../components/QrCode";
import { parseRequestCode } from "../../lib/requestCode";
import { type ActionRequest, useAction } from "../action";
import { readUrlOf } from "../chain/read";
import ActionStatus from "../components/ActionStatus";
import QrScanner from "../components/QrScanner";
import { useProdT } from "../i18n";
import PayerChoice, { defaultPayer, payersFor } from "../PayerChoice";
import ProverChoice, { defaultProver } from "../ProverChoice";
import { downloadText } from "../proofFile";
import type { Payer, Settings } from "../settings";
import { useLedger, useVaultEntry } from "../store";
import { studyNameOf } from "../studies";
import { fromHex, toHex } from "../vault";
import { commitmentHex, decodeCopy } from "../visitCopy";
import WalletPanel from "../WalletPanel";
import { currentConnection, subscribeConnection } from "../wallet";

type Received = "added" | "known" | "other patient" | "not a copy";

/**
 * The patient's page, which needs no wallet: their card, their visits, their consents, and
 * answering a researcher. Their secret and visit copies stay in this browser, encrypted.
 */
export default function PatientPage({ settings }: { settings: Settings }) {
  const { t } = useProdT();
  const connection = useSyncExternalStore(subscribeConnection, currentConnection);
  const readUrl = readUrlOf(settings, connection);
  const { ledger, error: readError, refresh } = useLedger(readUrl, settings.contractAddress);
  const [secret, setSecret] = useVaultEntry<Uint8Array>("patient/secret");
  const [visits, setVisits] = useVaultEntry<VisitBundle[]>("patient/visits");
  const [prover, setProver] = useState(defaultProver(settings.provers));
  const consentPayers = payersFor(settings.payers, false);
  const answerPayers = payersFor(settings.payers, true);
  const [consentPayer, setConsentPayer] = useState<Payer>(defaultPayer(consentPayers));
  const [answerPayer, setAnswerPayer] = useState<Payer>(defaultPayer(answerPayers));
  const consent = useAction("patient");
  const answer = useAction("patient");

  const [scanning, setScanning] = useState<"visit" | "request" | null>(null);
  const [received, setReceived] = useState<Received | null>(null);
  const [code, setCode] = useState("");
  const [visitId, setVisitId] = useState<string | null>(null);

  // The patient's secret is made on this device the first time the page opens.
  useEffect(() => {
    if (secret === null) void setSecret(crypto.getRandomValues(new Uint8Array(32)));
  }, [secret, setSecret]);

  const patientRef = secret ? toHex(pureCircuits.patientRef(secret)) : null;

  const receive = async (text: string) => {
    setScanning(null);
    const bundle = decodeCopy(text.trim());
    if (!bundle) return setReceived("not a copy");
    if (bundle.patientRef !== patientRef) return setReceived("other patient");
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
    if (await consent.run(request, c)) refresh();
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
  const chosen =
    myVisits.find((v) => commitmentHex(v) === visitId) ?? myVisits[myVisits.length - 1];

  const sendAnswer = async () => {
    const c = ctx(answerPayer);
    if (!secret || !request || !askedStudy || !chosen || !c) return;
    const requestSecret = fromHex(request.requestSecret);
    const key = pureCircuits.requestKey(requestSecret);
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
    if (done?.proofFile) {
      downloadText(JSON.stringify(done.proofFile), `answer-${request.study.slice(0, 8)}.json`);
    }
    if (done) refresh();
  };

  const studies = ledger ? [...ledger.studies] : [];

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

      {patientRef && (
        <section className="section" aria-labelledby="card-heading">
          <h2 id="card-heading" className="heading">
            {t("patient.card.title")}
          </h2>
          <div className="card-box">
            <QrCode value={patientRef} label={t("patient.card.qrLabel")} />
            <div>
              <p className="hint">{t("patient.card.hint")}</p>
              <code className="block break" data-testid="patient-ref">
                {patientRef}
              </code>
            </div>
          </div>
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
          <p>
            <button type="button" className="bracketed" onClick={() => setScanning("visit")}>
              {t("patient.receive.scan")}
            </button>{" "}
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
          <ul data-testid="patient-visits">
            {myVisits.map((v) => {
              const id = commitmentHex(v);
              const onLedger = ledger?.visits.findPathForLeaf(fromHex(id)) !== undefined;
              return (
                <li key={id}>
                  {t("patient.visits.item", {
                    date: v.visit.visitDate,
                    clinic: v.visit.clinic,
                    glucose: v.visit.labs.glucose,
                  })}{" "}
                  <span className="muted">
                    {ledger
                      ? onLedger
                        ? t("patient.visits.onLedger")
                        : t("patient.visits.notOnLedger")
                      : ""}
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
          <ProverChoice
            offered={settings.provers}
            value={prover}
            onChange={setProver}
            walletConnected={!!connection}
          />
          <PayerChoice
            offered={consentPayers}
            value={consentPayer}
            onChange={setConsentPayer}
            name="consent-payer"
          />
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
                      disabled={consent.busy || needsWallet(consentPayer)}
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
        <section className="section" aria-labelledby="answer-heading">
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
              <button type="button" className="bracketed" onClick={() => setScanning("request")}>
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
                {asked && t("admin.studies.rule", { threshold: String(asked.glucoseThreshold) })}
              </p>
              <p className="notice" role="note">
                {t("patient.answer.learns")}
              </p>
              {!hasConsent && <p className="status">{t("patient.answer.needConsent")}</p>}
              {myVisits.length === 0 && <p className="status">{t("patient.answer.needVisit")}</p>}
              {myVisits.length > 1 && (
                <fieldset className="choices">
                  <legend className="label">{t("patient.answer.whichVisit")}</legend>
                  {myVisits.map((v) => {
                    const id = commitmentHex(v);
                    return (
                      <label key={id} className="choice">
                        <input
                          type="radio"
                          name="answer-visit"
                          value={id}
                          checked={chosen === v}
                          onChange={() => setVisitId(id)}
                        />{" "}
                        {t("patient.answer.visitOn", {
                          date: v.visit.visitDate,
                          clinic: v.visit.clinic,
                        })}
                      </label>
                    );
                  })}
                </fieldset>
              )}
              <PayerChoice
                offered={answerPayers}
                value={answerPayer}
                onChange={setAnswerPayer}
                name="answer-payer"
              />
              {answerPayer === "researcher" && <p className="hint">{t("payer.researcher.how")}</p>}
              {needsWallet(answerPayer) && <WalletPanel networkId={settings.networkId} />}
              <button
                type="button"
                className="bracketed"
                disabled={answer.busy || myVisits.length === 0 || needsWallet(answerPayer)}
                onClick={() => void sendAnswer()}
              >
                {t("patient.answer.send")}
              </button>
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
    </>
  );
}
