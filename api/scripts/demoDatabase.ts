import { PrismaClient } from "@prisma/client";
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "dotenv";
import { assertDemoDatabase, DemoDatabaseMismatchError } from "../prisma/assertDemoDatabase.js";
import { resetDemoData, seedDemoData } from "../prisma/seedDemoData.js";
import { demoDatabaseName, demoNetwork, readDemoSettings } from "../src/config/demoIsolation.js";

const apiDirectory = fileURLToPath(new URL("../", import.meta.url));
const envPath = join(apiDirectory, ".env.demo.local");
const composeFile = fileURLToPath(new URL("../../deploy/demo/compose.yml", import.meta.url));
const composeArgs = [
  "compose", "--project-name", "epoxiron-english-demo-v2", "--file", composeFile, "--env-file", envPath
];
const require = createRequire(import.meta.url);

class DemoSetupError extends Error {}

const generateHex = () => randomBytes(32).toString("hex");

const loadSettings = (create: boolean) => {
  if (!existsSync(envPath)) {
    if (!create) throw new DemoSetupError("Run demo:db:setup to create the local configuration.");
    const databasePassword = `epx_demo_db_${generateHex()}`;
    const generated = {
      DATABASE_URL: `postgresql://${demoDatabaseName}:${databasePassword}@${demoNetwork.host}:${demoNetwork.databasePort}/${demoDatabaseName}`,
      JWT_SECRET: `epx_demo_jwt_${generateHex()}`,
      EPOXIRON_DEMO_DB_ADMIN_PASSWORD: `epx_demo_admin_${generateHex()}`
    };
    readDemoSettings({ ...process.env, ...generated });
    if (process.env.DATABASE_URL || process.env.JWT_SECRET || process.env.EPOXIRON_DEMO_DB_ADMIN_PASSWORD) {
      throw new DemoSetupError("Unset inherited database and signing credentials before creating the demo environment.");
    }
    writeFileSync(envPath, Object.entries(generated).map(([key, value]) => `${key}=${value}\n`).join(""), {
      flag: "wx",
      mode: 0o600
    });
    console.log("Created the private demo environment file.");
  }

  const local = parse(readFileSync(envPath));
  for (const key of ["DATABASE_URL", "JWT_SECRET", "EPOXIRON_DEMO_DB_ADMIN_PASSWORD"]) {
    if (process.env[key] !== undefined && process.env[key] !== local[key]) {
      throw new DemoSetupError(`${key} conflicts with the local demo environment file.`);
    }
  }
  const { databaseUrl } = readDemoSettings({ ...local, ...process.env });
  const adminPassword = local.EPOXIRON_DEMO_DB_ADMIN_PASSWORD;
  if (!adminPassword || !/^epx_demo_admin_[0-9a-f]{64}$/.test(adminPassword)) {
    throw new DemoSetupError("The local demo environment file requires its own database admin password.");
  }
  return { databaseUrl, adminPassword };
};

const localDockerEnvironment = () => {
  const dockerEnv = Object.fromEntries(
    Object.entries(process.env).filter(([key]) => !/^(DOCKER_HOST$|DOCKER_CONTEXT$|DOCKER_TLS|DOCKER_CERT_PATH$|COMPOSE_)/i.test(key))
  );
  const endpoint = spawnSync("docker", ["context", "inspect", "--format", "{{.Endpoints.docker.Host}}"], {
    env: dockerEnv,
    encoding: "utf8",
    windowsHide: true
  });
  const address = endpoint.stdout?.trim() ?? "";
  if (endpoint.status !== 0 || !/^(unix:\/\/\/|npipe:\/\/\/\/\.\/pipe\/docker(?:DesktopLinuxEngine|_engine)$)/i.test(address)) {
    throw new DemoSetupError("Select a local Docker context before starting the demo database.");
  }
  return dockerEnv;
};

const run = (binary: string, args: string[], env: NodeJS.ProcessEnv, errorMessage: string) => {
  const result = spawnSync(binary, args, { cwd: apiDirectory, env, stdio: "inherit", windowsHide: true });
  if (result.status !== 0) throw new DemoSetupError(errorMessage);
};

const main = async () => {
  const [action, ...extra] = process.argv.slice(2);
  if (action === "reset") {
    if (extra.length !== 1 || extra[0] !== `--confirm=${demoDatabaseName}`) {
      throw new DemoSetupError(`Reset deletes all demo business records. Pass --confirm=${demoDatabaseName} to proceed.`);
    }
  } else if (!action || !["setup", "start", "migrate", "stop"].includes(action) || extra.length > 0) {
    throw new DemoSetupError("Use setup, start, migrate, reset or stop.");
  }

  const firstStart = action === "start" && !existsSync(envPath);
  const shouldSeed = action === "setup" || firstStart;
  const usesDocker = action === "setup" || action === "start" || action === "stop";
  const dockerEnv = usesDocker ? localDockerEnvironment() : undefined;
  const { databaseUrl, adminPassword } = loadSettings(shouldSeed);
  if (dockerEnv) {
    const composeEnv = {
      ...dockerEnv,
      EPOXIRON_DEMO_DB_ADMIN_PASSWORD: adminPassword,
      EPOXIRON_DEMO_DB_PASSWORD: new URL(databaseUrl).password
    };
    const command = action === "stop" ? ["stop"] : ["up", "-d", "--wait", "--wait-timeout", "40"];
    if (action === "start") command.push("--no-recreate");
    run("docker", [...composeArgs, ...command], composeEnv, "Docker could not complete the demo database operation.");
  }
  if (action === "stop") return;

  const prisma = new PrismaClient({ datasourceUrl: databaseUrl });
  try {
    if (action === "reset") {
      const { customersCreated, notesCreated } = await resetDemoData(prisma);
      console.log(`Demo reset complete. Restored ${customersCreated} customers and ${notesCreated} delivery notes.`);
      return;
    }
    await assertDemoDatabase(prisma);
    const prismaCli = join(dirname(require.resolve("prisma/package.json")), "build", "index.js");
    run(process.execPath, [prismaCli, "migrate", "deploy", "--schema", "prisma/schema.prisma"], {
      ...process.env,
      DATABASE_URL: databaseUrl
    }, "Prisma could not apply the demo migrations.");

    if (shouldSeed) {
      const { customersCreated, notesCreated } = await seedDemoData(prisma);
      console.log(`Demo database ready. Added ${customersCreated} customers and ${notesCreated} delivery notes.`);
    }
  } finally {
    await prisma.$disconnect();
  }
};

main().catch((error: unknown) => {
  const message = error instanceof DemoSetupError || error instanceof DemoDatabaseMismatchError ||
    (error instanceof Error && error.message.startsWith("Invalid local demo configuration:"))
    ? error.message
    : "Demo database setup failed. Check Docker and the local demo configuration.";
  console.error(message);
  process.exitCode = 1;
});
