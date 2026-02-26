import { startApp, stopApp } from "./app.js";

await startApp();

const shutdown = async () => {
  await stopApp();
  process.exit(0);
};

process.on("SIGINT", () => {
  void shutdown();
});

process.on("SIGTERM", () => {
  void shutdown();
});
