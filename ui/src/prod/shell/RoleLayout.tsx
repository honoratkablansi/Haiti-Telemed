import type { ReactNode } from "react";

/** A role's page: its sidebar of views, then the view (doc/comparisons/METIS_DESIGN.md). */
export default function RoleLayout({
  sidebar,
  children,
}: {
  sidebar: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="role-layout">
      {sidebar}
      <div className="role-layout__content">{children}</div>
    </div>
  );
}
