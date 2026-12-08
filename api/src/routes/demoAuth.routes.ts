import { Router } from "express";
import { z } from "zod";
import type { AccessTokenIssuer } from "../application/use-cases/auth.js";
import { type DemoAccount, verifyDemoAccount } from "../infrastructure/services/DemoAccount.js";
import { asyncHandler } from "../middleware/asyncHandler.js";

const credentialsSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(128)
}).strict();

export const buildDemoAuthRouter = (account: DemoAccount, issuer: AccessTokenIssuer, webOrigin: string) => {
  const router = Router();
  router.post("/login/demo", asyncHandler(async (request, response) => {
    response.set("Cache-Control", "no-store");
    const origin = request.get("origin");
    if (origin && origin !== webOrigin) {
      response.status(403).json({ error: "Origin not allowed." });
      return;
    }
    const input = credentialsSchema.safeParse(request.body);
    if (!input.success) {
      response.status(400).json({ error: "Enter a valid email address and password." });
      return;
    }
    const user = await verifyDemoAccount(account, input.data.email, input.data.password);
    if (!user) {
      response.status(401).json({ error: "Email or password is incorrect." });
      return;
    }
    response.json({ token: issuer.issue(user), ...user });
  }));
  return router;
};
