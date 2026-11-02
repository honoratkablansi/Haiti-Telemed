// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/*
  WCAG AA contrast for the design tokens (src/prod/theme.css), in both themes: 4.5:1 for text on
  every surface it sits on, 3:1 for the edges of form fields and the focus ring.
*/

const css = readFileSync(join(import.meta.dirname, "theme.css"), "utf8");
const tokens = (selector: string) => {
  const start = css.indexOf(selector);
  const block = css.slice(start, css.indexOf("}", start));
  return Object.fromEntries(
    [...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/g)].map((m) => [m[1], m[2]]),
  );
};
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
};
const ratio = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
};

for (const [name, selector] of [
  ["night", ":root {"],
  ["light", ':root[data-theme="light"] {'],
] as const) {
  describe(`contrast in ${name} mode`, () => {
    const t = tokens(selector) as Record<string, string>;
    it("text, muted text and status colours on every surface: at least 4.5:1", () => {
      for (const fg of ["text", "muted", "success", "danger", "progress", "brand"]) {
        for (const bg of ["bg", "surface", "surface-2"]) {
          expect(ratio(t[fg] ?? "", t[bg] ?? ""), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
        }
      }
      expect(ratio(t["primary-fg"] ?? "", t["primary-bg"] ?? "")).toBeGreaterThanOrEqual(4.5);
    });
    it("field edges and the focus ring: at least 3:1", () => {
      for (const ui of ["border-strong", "focus"]) {
        expect(ratio(t[ui] ?? "", t.bg ?? ""), ui).toBeGreaterThanOrEqual(3);
      }
    });
  });
}
