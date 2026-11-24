/*
  A history entry (history.ts) as a row of recent activity (ui/ActivityList.tsx): its status pill,
  what it was, when, how long, and Retry for a payment that failed.
*/
import type { HistoryEntry } from "./history";
import type { ProdKey } from "./i18n";
import type { Activity } from "./ui/ActivityList";
import type { StatusKind } from "./ui/StatusPill";

type T = (key: ProdKey, values?: Record<string, string | number>) => string;

const KIND: Record<HistoryEntry["status"], StatusKind> = {
  landed: "success",
  file: "progress",
  refused: "neutral",
  failed: "danger",
};

/** "14:32", in the browser's time zone. */
export const timeOf = (iso: string) => {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

/** "12 Nov", in the reader's language. */
export const dayOf = (iso: string, lang: string) =>
  new Intl.DateTimeFormat(lang, { day: "numeric", month: "short" }).format(new Date(iso));

export function activityOf(
  entry: HistoryEntry,
  t: T,
  onRetry?: (e: HistoryEntry) => void,
): Activity {
  const total = Object.values(entry.ms).reduce((a, b) => a + (b ?? 0), 0);
  const what = t(`activity.circuit.${entry.circuit}`);
  return {
    id: entry.id,
    status: KIND[entry.status],
    statusText: t(`activity.status.${entry.status}`),
    label: entry.subject ? `${what} · ${entry.subject}` : what,
    time: timeOf(entry.at),
    ...(total > 0 ? { ms: total } : {}),
    ...(entry.status === "failed" && entry.retry && onRetry
      ? { onRetry: () => onRetry(entry) }
      : {}),
  };
}
