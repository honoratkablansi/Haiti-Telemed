import type { Page } from "@playwright/test";

/*
  A role's page shows one view at a time, chosen in its sidebar (doc/comparisons/METIS_DESIGN.md).
  Moving between views must not reload the page: reloading locks the role's vault.
*/

/** Opens `view` of the role's page in `page` from its sidebar, a drawer on a phone. */
export async function toView(page: Page, view: string): Promise<void> {
  const link = page.getByTestId(`view-${view}`);
  if (!(await link.isVisible())) await page.getByTestId("sidebar-toggle").click();
  await link.click();
  await page.waitForURL(new RegExp(`#/\\w+/${view}$`));
}
