import "./assets/fonts/google-sans-flex-latin.css";
import "./assets/fonts/google-sans-telugu-latin.css";
import { createRoot } from "react-dom/client";

import { RootRoutes } from "./app";
import { DeferredToast } from "./app/deferred-toast";
import ErrorBoundary from "./shared/ui/error-boundary";

import "./index.css";

if (typeof history !== "undefined" && "scrollRestoration" in history) {
  history.scrollRestoration = "manual";
}

const rootElement = document.querySelector("#root");

if (!rootElement) {
  throw new Error("Root element #root not found");
}

createRoot(rootElement).render(
  <>
    <DeferredToast />
    <ErrorBoundary>
      <RootRoutes />
    </ErrorBoundary>
  </>
);
