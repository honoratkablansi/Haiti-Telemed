import "@fontsource/anonymous-pro/400.css";
import "@fontsource/anonymous-pro/700.css";
import "../styles.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import ProdApp from "./ProdApp";
import { buildSettings } from "./settings";

const root = document.getElementById("root");
if (!root) throw new Error("no #root element");
createRoot(root).render(
  <StrictMode>
    <ProdApp settings={buildSettings()} />
  </StrictMode>,
);
