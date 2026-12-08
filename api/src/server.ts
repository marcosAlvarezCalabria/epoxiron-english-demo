import { env } from "./config/env.js";
import { demoNetwork } from "./config/demoIsolation.js";

if (!env.LOCAL_DEMO) {
  throw new Error("The demo server requires the local demo configuration");
}

const { createAppContext } = await import("./app.js");

const {
  app,
  dailyDeliveryNotesReportScheduler
} = createAppContext();

const server = app.listen(env.PORT, demoNetwork.host, () => {
  console.log(`API listening on ${env.PORT}`);
  dailyDeliveryNotesReportScheduler.start();
});

const shutdown = (): void => {
  dailyDeliveryNotesReportScheduler.stop();
  server.close();
};

process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
