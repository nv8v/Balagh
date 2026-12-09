import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { i18nReady } from "./i18n";
import "./styles/app.css";
import { App } from "./app/App";
import { initErrorTracking } from "./observability/errorTracking";

void initErrorTracking();

void i18nReady.finally(() => {
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});
