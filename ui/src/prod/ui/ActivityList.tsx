import { useProdT } from "../i18n";
import StatusPill, { type StatusKind } from "./StatusPill";
import { seconds } from "./Stepper";

export type Activity = {
  readonly id: string;
  readonly status: StatusKind;
  /** The pill's text: "on the ledger", "refused", "failed", "file". */
  readonly statusText: string;
  readonly label: string;
  /** When, as shown: "14:32". */
  readonly time: string;
  /** How long it took, in milliseconds. */
  readonly ms?: number;
  /** For a failed payment: pays the same proof again. */
  readonly onRetry?: () => void;
};

/** Recent activity, like the reference's recent deliveries: newest first, failures counted. */
export default function ActivityList({
  title,
  items,
  empty,
}: {
  title: string;
  items: readonly Activity[];
  empty: string;
}) {
  const { t } = useProdT();
  const failed = items.filter((i) => i.status === "danger").length;
  return (
    <section className="activity" aria-label={title}>
      <header className="activity__header">
        <h3 className="activity__title">{title}</h3>
        {failed > 0 && (
          <span className="activity__count">{t("ui.failedCount", { count: failed })}</span>
        )}
      </header>
      {items.length === 0 ? (
        <p className="muted">{empty}</p>
      ) : (
        <ul className="activity__list">
          {items.map((i) => (
            <li key={i.id} className="activity__row" data-testid="activity-row">
              <StatusPill kind={i.status}>{i.statusText}</StatusPill>
              <span className="activity__label">{i.label}</span>
              <span className="activity__time mono">{i.time}</span>
              <span className="activity__ms mono">
                {i.onRetry ? (
                  <button type="button" className="link-button" onClick={i.onRetry}>
                    ↻ {t("ui.retry")}
                  </button>
                ) : i.ms !== undefined ? (
                  seconds(i.ms)
                ) : (
                  ""
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
