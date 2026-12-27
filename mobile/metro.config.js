const http = require("node:http");
const path = require("node:path");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

/**
 * The API goes through the address of the app, as it does with Vite for the site: the phone only has to reach one program, and the
 * backend stays closed to the network.
 */
const api = new URL(process.env.API_PROXY_TARGET ?? "http://127.0.0.1:8000");
config.server = {
  ...config.server,
  enhanceMiddleware: (metro) => (req, res, next) => {
    if (!req.url.startsWith("/api/")) return metro(req, res, next);
    const { hostname, port } = api;
    const asked = http.request({ hostname, port, path: req.url, method: req.method, headers: { ...req.headers, host: api.host } }, (answer) => {
      res.writeHead(answer.statusCode, answer.headers);
      answer.pipe(res);
    });
    asked.on("error", () => res.writeHead(502).end());
    req.pipe(asked);
  },
};

// A module runs when something first uses it, not when the app opens: the records, the map or the story are not paid by those who open Home.
config.transformer.getTransformOptions = async () => ({ transform: { inlineRequires: true, experimentalImportSupport: true } });

const sqlite = path.join(__dirname, "src/device/sqlite-module.ts");
config.resolver.resolveRequest = (context, name, platform) =>
  name === "./ExpoSQLite" && context.originModulePath.includes("/expo-sqlite/build/") ? { type: "sourceFile", filePath: sqlite } : context.resolveRequest(context, name, platform);

module.exports = config;
