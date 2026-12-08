export const demoNetwork = {
  host: "127.0.0.1",
  apiPort: 13001,
  webOrigin: "http://127.0.0.1:15173",
  databasePort: 15432
} as const;

export const demoDatabaseName = "epoxiron_demo";
const databaseUrlPattern = new RegExp(
  `^postgresql://${demoDatabaseName}:epx_demo_db_[0-9a-f]{64}@127\\.0\\.0\\.1:${demoNetwork.databasePort}/${demoDatabaseName}$`
);

const forbiddenPrefixes = /^(EPOXIRON_TELEGRAM_|ODOO_|R2_|EMAIL_|REPORT_UPLOADS_|DAILY_REPORT_|GOOGLE_|VOICE_|OLLAMA_|IMAGE_READER_|OPENAI_|GEMINI_|DEMO_GEMINI_|DEMO_ADK_|SMTP_|PG[A-Z]+|PRISMA_|POSTGRES_|DIRECT_URL$|SHADOW_DATABASE_URL$|ALLOWED_EMAILS$)/;

export const readDemoSettings = (source: NodeJS.ProcessEnv) => {
  const issues: string[] = [];
  const databaseUrl = source.DATABASE_URL;
  const jwtSecret = source.JWT_SECRET;

  if (!databaseUrl || databaseUrl !== databaseUrl.trim() || !databaseUrlPattern.test(databaseUrl)) {
    issues.push("DATABASE_URL must target the dedicated local demo database");
  }
  if (!jwtSecret || jwtSecret !== jwtSecret.trim() || !/^epx_demo_jwt_[0-9a-f]{64}$/.test(jwtSecret)) {
    issues.push("JWT_SECRET must be a dedicated demo secret");
  }
  if (source.NODE_ENV !== undefined && source.NODE_ENV !== "development") {
    issues.push("NODE_ENV must be development for the local demo");
  }
  if (source.PORT !== undefined && source.PORT !== String(demoNetwork.apiPort)) {
    issues.push("PORT must be the dedicated local demo API port");
  }
  if (source.CORS_ORIGIN !== undefined && source.CORS_ORIGIN !== demoNetwork.webOrigin) {
    issues.push("CORS_ORIGIN must be the local demo web origin");
  }
  for (const [name, value] of Object.entries(source)) {
    if (value?.trim() && forbiddenPrefixes.test(name.toUpperCase())) {
      issues.push(`${name} must be unset in the local demo`);
    }
  }

  if (issues.length || !databaseUrl || !jwtSecret) {
    throw new Error(`Invalid local demo configuration:\n- ${issues.join("\n- ")}`);
  }

  return { databaseUrl, jwtSecret };
};
