import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { readFileSync } from "node:fs";
import { promisify } from "node:util";
import { z } from "zod";
import type { AuthenticatedUser } from "../../application/use-cases/auth.js";

const deriveKey = promisify(scrypt);
const storedAccountSchema = z.object({
  email: z.string().email(),
  salt: z.string().regex(/^[0-9a-f]{32}$/),
  hash: z.string().regex(/^[0-9a-f]{128}$/)
});

export type DemoAccount = z.infer<typeof storedAccountSchema>;

export const generateDemoAccount = async (email: string, password: string): Promise<DemoAccount> => {
  const salt = randomBytes(16).toString("hex");
  const hash = (await deriveKey(password, salt, 64) as Buffer).toString("hex");
  return storedAccountSchema.parse({ email, salt, hash });
};

export const readDemoAccount = (path = ".env.demo.account.local"): DemoAccount | null => {
  try {
    return storedAccountSchema.parse(JSON.parse(readFileSync(path, "utf8")));
  } catch (error: unknown) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") return null;
    throw new Error("The local demo account file is invalid.");
  }
};

export const verifyDemoAccount = async (
  account: DemoAccount, email: string, password: string
): Promise<AuthenticatedUser | null> => {
  const supplied = await deriveKey(password, account.salt, 64) as Buffer;
  const matches = timingSafeEqual(supplied, Buffer.from(account.hash, "hex"));
  if (!matches || email.trim().toLowerCase() !== account.email) return null;
  return { email: account.email, name: "Demo operator" };
};
