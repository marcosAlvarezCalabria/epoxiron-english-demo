import { Prisma, PrismaClient } from "@prisma/client";
import { config as loadEnv } from "dotenv";
import { fileURLToPath } from "node:url";
import { readDemoSettings } from "../src/config/demoIsolation.js";
import { seedDemoData } from "./seedDemoData.js";
import { DemoDatabaseMismatchError } from "./assertDemoDatabase.js";

const main = async () => {
  loadEnv({ path: fileURLToPath(new URL("../.env.demo.local", import.meta.url)) });
  const { databaseUrl } = readDemoSettings(process.env);
  const prisma = new PrismaClient({ datasourceUrl: databaseUrl });
  try {
    const { customersCreated, notesCreated, notesRefreshed } = await seedDemoData(prisma);
    console.log(`Demo seed complete: ${customersCreated} customers and ${notesCreated} delivery notes created, ${notesRefreshed} example dates refreshed.`);
  } finally {
    await prisma.$disconnect();
  }
};

main().catch((error: unknown) => {
  if (error instanceof Error && (
    error.message.startsWith("Invalid local demo configuration:") ||
    error instanceof DemoDatabaseMismatchError
  )) {
    console.error(error.message);
  } else if (error instanceof Prisma.PrismaClientKnownRequestError) {
    console.error(`Demo seed failed (${error.code}). Check the dedicated database and its migrations.`);
  } else {
    console.error("Demo seed failed. Check that the dedicated database is reachable and migrated.");
  }
  process.exitCode = 1;
});
