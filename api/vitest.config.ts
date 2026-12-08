import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    env: {
      DATABASE_URL: "postgresql://test:test@127.0.0.1:1/test",
      CORS_ORIGIN: "http://127.0.0.1:5173",

      GOOGLE_CLIENT_ID: "test-client-id.apps.googleusercontent.com",
      JWT_SECRET: "test-jwt-secret",
      ALLOWED_EMAILS: "test@example.invalid",
      VOICE_TRANSCRIBER_API_KEY: "test-voice-key"
    }
  }
});
