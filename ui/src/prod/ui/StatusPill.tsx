export type StatusKind = "success" | "danger" | "progress" | "neutral";

const MARK: Record<StatusKind, string> = { success: "✓", danger: "✕", progress: "…", neutral: "•" };

/** A status as a coloured pill with a mark, so it doesn't rely on colour alone. */
export default function StatusPill({ kind, children }: { kind: StatusKind; children: string }) {
  return (
    <span className={`status-pill status-pill--${kind}`}>
      <span aria-hidden="true">{MARK[kind]}</span> {children}
    </span>
  );
}
