import { StrictMode } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { createBrowserRouter } from "react-router";
import { App } from "@/app";
import { createRoutes } from "@/app-routes";
import "@/index.css";
import { firstLanguage, speakHere } from "@/lib/language";
import { rememberPages } from "@/lib/pages-behind";

declare global {
  interface Window {
    /** The button clicked before the code was there. */
    early?: HTMLButtonElement | null;
  }
}

const root = document.getElementById("root")!;
function answerEarlyClick() {
  root.onclick = null;
  const button = window.early;
  window.early = null;
  button?.click();
}

const app = (
  <StrictMode>
    <App router={createBrowserRouter(createRoutes())} onReady={answerEarlyClick} />
  </StrictMode>
);

function start() {
  // The landing page is already there for a new visitor: `prerender.ts`.
  if (root.firstChild) hydrateRoot(root, app);
  else createRoot(root).render(app);
  rememberPages();
}

// Without the French, the site still works.
void speakHere(firstLanguage()).then(start, start);
