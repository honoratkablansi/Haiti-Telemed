/*
  The production page's addresses: the part after # chooses the party's page, so the back and
  forward buttons and direct links work, as in the demo.
*/
import { useSyncExternalStore } from "react";

export const ROUTES = ["home", "admin", "clinic", "patient", "researcher"] as const;
export type Route = (typeof ROUTES)[number] | "notfound";

export function routeOf(hash: string): Route {
  const name = hash.replace(/^#\/?/, "").split(/[/?]/)[0] ?? "";
  if (name === "") return "home";
  return (ROUTES as readonly string[]).includes(name) ? (name as Route) : "notfound";
}

export const hrefOf = (route: (typeof ROUTES)[number]) => (route === "home" ? "#/" : `#/${route}`);

const subscribe = (f: () => void) => {
  window.addEventListener("hashchange", f);
  return () => window.removeEventListener("hashchange", f);
};

export const useRoute = (): Route =>
  useSyncExternalStore(subscribe, () => routeOf(window.location.hash));
