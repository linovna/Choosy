const http = require("node:http");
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

module.exports = config;
