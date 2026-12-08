import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { generateDemoAccount, readDemoAccount } from "../src/infrastructure/services/DemoAccount.js";

const accountPath = fileURLToPath(new URL("../.env.demo.account.local", import.meta.url));
const credentialsPath = fileURLToPath(new URL("../.env.demo.credentials.local", import.meta.url));
const email = "operator@epoxiron.example.invalid";
const credentialsSchema = z.object({
  email: z.literal(email),
  password: z.string().regex(/^[A-Za-z0-9_-]{32}$/)
});
const savePrivateFile = (path: string, contents: unknown) =>
  writeFileSync(path, JSON.stringify(contents, null, 2) + "\n", { flag: "wx", mode: 0o600 });

const main = async () => {
  if (readDemoAccount(accountPath)) {
    console.log("The local demo account is already configured.");
    return;
  }
  if (!existsSync(credentialsPath)) {
    savePrivateFile(credentialsPath, { email, password: randomBytes(24).toString("base64url") });
  }
  const credentials = credentialsSchema.parse(JSON.parse(readFileSync(credentialsPath, "utf8")));
  savePrivateFile(accountPath, await generateDemoAccount(credentials.email, credentials.password));
  console.log("Local demo account created. Credentials are in the private local credentials file.");
};

main().catch(() => {
  console.error("Could not configure the local demo account. Check the private files and their permissions.");
  process.exitCode = 1;
});
