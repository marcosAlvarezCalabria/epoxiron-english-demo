import type { AddressInfo } from "node:net";
import { expect, it, vi } from "vitest";

it("keeps retired and unavailable routes closed even for an authenticated demo request", async () => {
  const jwtSecret = `epx_demo_jwt_${"b".repeat(64)}`;
  vi.stubEnv("VITEST", undefined);
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("PORT", undefined);
  vi.stubEnv("CORS_ORIGIN", undefined);
  vi.stubEnv("DATABASE_URL", `postgresql://epoxiron_demo:epx_demo_db_${"a".repeat(64)}@127.0.0.1:15432/epoxiron_demo`);
  vi.stubEnv("JWT_SECRET", jwtSecret);
  for (const name of ["GOOGLE_CLIENT_ID", "ALLOWED_EMAILS", "VOICE_TRANSCRIBER_API_KEY"]) {
    vi.stubEnv(name, undefined);
  }

  try {
    const { createApp } = await import("../src/app.js");
    const { JwtAccessTokenIssuer } = await import("../src/infrastructure/services/JwtAccessTokenIssuer.js");
    const { generateDemoAccount } = await import("../src/infrastructure/services/DemoAccount.js");
    const credentials = { email: "tester@example.invalid", password: "a-fictional-test-password" };
    const account = await generateDemoAccount(credentials.email, credentials.password);

    const server = createApp(account).listen(0, "127.0.0.1");
    try {
      await new Promise<void>((resolve, reject) => {
        server.once("listening", resolve);
        server.once("error", reject);
      });
      const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
      const health = await fetch(`${base}/health`);
      expect(health.status).toBe(200);
      const login = (input: typeof credentials, origin = "http://127.0.0.1:15173") =>
        fetch(base + "/api/auth/login/demo", {
          method: "POST",
          headers: { "content-type": "application/json", origin },
          body: JSON.stringify(input)
        });
      const wrongPassword = await login({ ...credentials, password: "incorrect" });
      const wrongEmail = await login({ ...credentials, email: "unknown@example.invalid" });
      expect(wrongPassword.status).toBe(401);
      expect(wrongEmail.status).toBe(401);
      expect(await wrongPassword.json()).toEqual(await wrongEmail.json());
      expect((await login(credentials, "https://foreign.example.invalid")).status).toBe(403);
      const signedIn = await login(credentials);
      expect(signedIn.status).toBe(200);
      expect(signedIn.headers.get("cache-control")).toBe("no-store");
      const { token } = await signedIn.json() as { token: string };
      const session = new JwtAccessTokenIssuer(jwtSecret, "1h").verify(token);
      expect(session.email).toBe(credentials.email);
      expect(session.exp - session.iat).toBe(3600);
      const auth = { authorization: `Bearer ${token}` };
      for (const [method, path] of [
        ["POST", "/api/auth/register"],
        ["POST", "/api/auth/login/google"],
        ["GET", "/api/docs.json"],
        ["POST", "/api/voice/parse-albaran-audio"],
        ["POST", "/api/invoices/00000000-0000-4000-8000-000000000000/reconcile"],
        ["POST", "/api/delivery-notes/send-daily-report"]
      ]) {
        expect((await fetch(base + path, { method, headers: auth })).status, path).toBe(404);
      }

      const invoicePath = base + "/api/invoices";
      expect((await fetch(invoicePath)).status).toBe(401);
      for (const [method, suffix, body] of [
        ["POST", "/preview", { deliveryNoteIds: [] }],
        ["POST", "", { deliveryNoteIds: ["00000000-0000-4000-8000-000000000000"], previewToken: "x".repeat(64) }],
        ["POST", "", { deliveryNoteIds: ["00000000-0000-4000-8000-000000000000"], previewToken: "x".repeat(64), confirmed: true, total: "0.01" }],
        ["PATCH", "/00000000-0000-4000-8000-000000000000/state", { state: "PAID" }]
      ] as const) {
        expect((await fetch(invoicePath + suffix, {
          method, headers: { ...auth, "content-type": "application/json" }, body: JSON.stringify(body)
        })).status).toBe(400);
      }

      const foreignRequest = await fetch(base + "/api/customers", {
        headers: { "x-shared-secret": "test-shared-secret", origin: "https://foreign.example.invalid" }
      });
      expect(foreignRequest.status).toBe(401);
      expect(foreignRequest.headers.get("access-control-allow-origin")).toBeNull();
      const demoOrigin = await fetch(base + "/health", {
        headers: { origin: "http://127.0.0.1:15173" }
      });
      expect(demoOrigin.headers.get("access-control-allow-origin")).toBe("http://127.0.0.1:15173");
      expect((await login({ ...credentials, password: "incorrect" })).status).toBe(401);
      expect((await login(credentials)).status).toBe(429);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  } finally {
    vi.unstubAllEnvs();
  }
}, 45000);
