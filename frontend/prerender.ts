import { createServer, type Plugin } from "vite";

/**
 * Draws the landing page into `index.html` at build time: a new visitor sees it as soon as that file arrives, instead of
 * after all the code. React then takes it over (`src/main.tsx`). It waits in a `<template>`, where the browser does not
 * load its pictures: the same file serves the signed-in pages, which leave it there.
 */
export function prerenderLanding(): Plugin {
  return {
    name: "prerender-landing",
    apply: "build",
    transformIndexHtml: {
      order: "post",
      async handler(html, { bundle = {} }) {
        const server = await createServer({
          mode: "production",
          appType: "custom",
          logLevel: "error",
          server: { middlewareMode: true, ws: false },
          // Its own, or it would replace the cache of an `npm run dev` open at the same time, whose pages would stop loading.
          cacheDir: "node_modules/.vite-prerender",
        });
        let page: string, TOKEN_KEY: string;
        try {
          const module = await server.ssrLoadModule("/src/prerender.tsx");
          page = module.landing();
          TOKEN_KEY = module.TOKEN_KEY;
        } finally {
          await server.close();
        }
        // React may leave a hole rather than fail: better no build than an empty page.
        if (!page.includes("data-cover")) throw new Error("The landing page could not be drawn: does it read `window` while rendering?");

        // Style and fonts come with the page: nothing left to wait for before the first drawing.
        html = html.replace(/<link rel="stylesheet"[^>]*href="\/([^"]+)">/, (link, file: string) => {
          const css = bundle[file];
          return css?.type === "asset" ? `<style>${css.source}</style>` : link;
        });
        const fonts = Object.keys(bundle).filter((file) => /-latin-wght-normal.*\.woff2$/.test(file));
        const preload = fonts.map((file) => `<link rel="preload" href="/${file}" as="font" type="font/woff2" crossorigin>`).join("");
        // The signed-in pages are a file that the first one asks for: both are loaded together.
        const chunks = Object.values(bundle).flatMap((file) => (file.type === "chunk" ? file : []));
        const needs = (file: string): string[] => [file, ...(chunks.find(({ fileName }) => fileName === file)?.imports ?? [])];
        const app = chunks.find(({ name }) => name === "app-pages");
        if (!app) throw new Error("No file for the signed-in pages: was `app-pages` renamed?");
        const ahead = JSON.stringify(needs(app.fileName).filter((file) => !html.includes(file)));
        // A click made before the code is there is kept for it: `early` in `src/main.tsx`.
        const show =
          `if(location.pathname==="/"&&!localStorage.getItem(${JSON.stringify(TOKEN_KEY)})){` +
          `root.append(landing.content);root.onclick=e=>{window.early=e.target.closest("button")}}` +
          `else if(!location.pathname.startsWith("/i/"))${ahead}.map(f=>{document.head.append(Object.assign(document.createElement("link"),{rel:"modulepreload",href:"/"+f}))})`;
        return html
          .replace("</title>", `</title>${preload}`)
          .replace('<div id="root"></div>', () => `<div id="root"></div><template id="landing">${page}</template><script>${show}</script>`);
      },
    },
  };
}
