import { renderToString } from "react-dom/server";
import { createMemoryRouter } from "react-router";
import { App } from "@/app";
import { createRoutes } from "@/app-routes";
import { FRENCH } from "@choosy/shared/fr/french";
import { speak, type Language } from "@choosy/shared/i18n";

export { TOKEN_KEY } from "@/lib/device";
export { LANGUAGE_KEY } from "@/lib/language";

/** The landing page as a new visitor first sees it. Only runs during the build: see `prerender.ts`. */
export function landing(language: Language) {
  speak(language, FRENCH);
  return (
    renderToString(<App router={createMemoryRouter(createRoutes())} />)
      // Meant for the head, which has its own; the pictures follow at once, so nothing is gained by preloading them.
      .replace(/^(<link[^>]*>)*<title>[^<]*<\/title>/, "")
  );
}
