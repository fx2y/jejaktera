import express from "express";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const app = express();
const uiPort = Number.parseInt(process.env.UI_PORT ?? "13000", 10);
const apiBaseUrl = process.env.API_BASE_URL ?? "http://127.0.0.1:18081";
const thisDir = dirname(fileURLToPath(import.meta.url));

app.get("/config.js", (_req, res) => {
  res
    .type("application/javascript")
    .send(`window.__APP_CONFIG__ = { apiBaseUrl: '${apiBaseUrl}' };`);
});

app.use(express.static(resolve(thisDir, "../public")));

app.listen(uiPort, () => {
  // eslint-disable-next-line no-console
  console.log(`ui listening on ${uiPort}`);
});
