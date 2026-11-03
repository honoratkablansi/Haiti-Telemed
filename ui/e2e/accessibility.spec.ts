import { expect, type Page, test } from "@playwright/test";
import { installStandin } from "./standin";

/*
  Step 7 of doc/PREPROD_WEB_APP_DESIGN.md: every page, on a phone and on a computer, in both
  themes, used with the keyboard alone, and still for people who ask for less motion. Contrast is
  checked on the design tokens in src/prod/theme.test.ts; the components' keyboard use and their
  roles in src/prod/ui/ui.test.tsx.
*/

const PAGES = ["/", "/#/admin", "/#/clinic", "/#/patient", "/#/researcher"];
const SIZES = {
  phone: { width: 390, height: 844 },
  computer: { width: 1280, height: 900 },
};

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (localStorage.getItem("lang") === null) localStorage.setItem("lang", "en");
  });
  await installStandin(page);
});

for (const [size, viewport] of Object.entries(SIZES)) {
  for (const scheme of ["dark", "light"] as const) {
    test(`every page on a ${size}, ${scheme}: one title, nothing wider than the screen`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.emulateMedia({ colorScheme: scheme });
      for (const path of PAGES) {
        await page.goto(path);
        await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
        await expect(page.getByRole("main")).toBeVisible();
        const width = await page.evaluate(() => document.documentElement.scrollWidth);
        expect(width, path).toBeLessThanOrEqual(viewport.width);
      }
      // The theme follows the system's setting.
      const bg = await page.evaluate(
        () => getComputedStyle(document.documentElement).backgroundColor,
      );
      expect(bg).toBe(scheme === "dark" ? "rgb(11, 11, 12)" : "rgb(255, 255, 255)");
    });
  }
}

/** What has the keyboard's focus: whether it shows a focus ring, and what it is. */
const focused = (page: Page) =>
  page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el || el === document.body) return null;
    // A control drawn by its label (a segmented choice, a button opening a file) shows the ring
    // on the label.
    const drawn =
      getComputedStyle(el).opacity === "0" || el.classList.contains("visually-hidden")
        ? (el.closest("label") ?? el)
        : el;
    const style = getComputedStyle(drawn);
    const ring = style.outlineStyle !== "none" || style.boxShadow !== "none";
    const box = drawn.getBoundingClientRect();
    return {
      what: `${el.tagName.toLowerCase()} ${el.getAttribute("name") ?? ""} ${(el.textContent ?? "").trim().slice(0, 30)}`,
      ring,
      seen: box.width > 0 && box.height > 0,
    };
  });

for (const path of PAGES) {
  test(`with the keyboard alone, ${path}: each control in turn, with a visible focus`, async ({
    page,
  }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const seen = new Set<string>();
    for (let i = 0; i < 30; i++) {
      await page.keyboard.press("Tab");
      const f = await focused(page);
      if (!f) break;
      expect(f.ring, f.what).toBe(true);
      expect(f.seen, f.what).toBe(true);
      seen.add(f.what);
    }
    // At least the parties' tabs, the language, the theme and the wallet.
    expect(seen.size).toBeGreaterThan(6);
  });
}

test("the parties' tabs are links, with the current page marked", async ({ page }) => {
  await page.goto("/#/clinic");
  const nav = page.getByRole("navigation", { name: "Pages" });
  await expect(nav.getByRole("link", { name: "Clinic" })).toHaveAttribute("aria-current", "page");
  await expect(nav.locator("[aria-current]")).toHaveCount(1);
  await nav.getByRole("link", { name: "Patient" }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#\/patient$/);
  await expect(nav.getByRole("link", { name: "Patient" })).toHaveAttribute("aria-current", "page");
});

test("for less motion, nothing moves", async ({ page }) => {
  // In milliseconds: the browser may give the token back as ".16s".
  const motion = () =>
    page.evaluate(() => {
      const v = getComputedStyle(document.documentElement).getPropertyValue("--motion").trim();
      return v.endsWith("ms") ? Number.parseFloat(v) : Number.parseFloat(v) * 1000;
    });
  await page.goto("/");
  expect(await motion()).toBe(160);
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await motion()).toBe(0);
});
