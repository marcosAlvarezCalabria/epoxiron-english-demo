import { describe, expect, it } from "vitest";
import { readDemoSettings } from "../src/config/demoIsolation.js";

const demoSettings = {
  DATABASE_URL: `postgresql://epoxiron_demo:epx_demo_db_${"a".repeat(64)}@127.0.0.1:15432/epoxiron_demo`,
  JWT_SECRET: `epx_demo_jwt_${"b".repeat(64)}`
};

describe("local demo configuration", () => {
  it("accepts only the dedicated local database and demo session secret", () => {
    expect(readDemoSettings(demoSettings)).toEqual({
      databaseUrl: demoSettings.DATABASE_URL,
      jwtSecret: demoSettings.JWT_SECRET
    });
  });

  it.each([
    ["external database", /127\.0\.0\.1/, "database.example.invalid"],
    ["default database port", /15432/, "5432"],
    ["different database", /\/epoxiron_demo$/, "/epoxiron"],
    ["different database login", /epoxiron_demo:/, "epoxiron:"],
    ["non-demo password", /epx_demo_db_/, ""],
    ["connection overrides", /$/, "?host=database.example.invalid"]
  ] as const)("rejects %s", (_description, pattern, replacement) => {
    expect(() => readDemoSettings({
      ...demoSettings,
      DATABASE_URL: demoSettings.DATABASE_URL.replace(pattern, replacement)
    })).toThrow("DATABASE_URL");
  });

  it.each([
    "EPOXIRON_TELEGRAM_BOT_ENABLED", "ODOO_URL", "R2_ACCESS_KEY_ID", "SMTP_PASSWORD",
    "EMAIL_TO", "GOOGLE_APPLICATION_CREDENTIALS", "VOICE_TRANSCRIBER_API_KEY",
    "REPORT_UPLOADS_ENABLED", "PRISMA_CLIENT_ENGINE_TYPE", "PGHOST", "DIRECT_URL"
  ])("rejects inherited integration settings without echoing their values (%s)", (name) => {
    expect(() => readDemoSettings({ ...demoSettings, [name]: "private-test-value" }))
      .toThrow(new RegExp(`^Invalid local demo configuration:\\n- ${name} must be unset in the local demo$`));
  });

  it.each([
    ["NODE_ENV", "production"],
    ["PORT", "3001"],
    ["CORS_ORIGIN", "https://public.example.invalid"],
    ["JWT_SECRET", "private-test-value"]
  ])("rejects mismatched %s", (key, value) => {
    expect(() => readDemoSettings({ ...demoSettings, [key]: value })).toThrow(key);
  });
});
