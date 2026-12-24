import { renderToString } from "react-dom/server";
import { createMemoryRouter } from "react-router";
import { App } from "@/app";
import { createRoutes } from "@/app-routes";

export { TOKEN_KEY } from "@/lib/device";

/** The landing page as a new visitor first sees it. Only runs during the build: see `prerender.ts`. */
export const landing = () =>
  renderToString(<App router={createMemoryRouter(createRoutes())} />)
    // Meant for the head, which has its own; the pictures follow at once, so nothing is gained by preloading them.
    .replace(/^(<link[^>]*>)*<title>[^<]*<\/title>/, "");
