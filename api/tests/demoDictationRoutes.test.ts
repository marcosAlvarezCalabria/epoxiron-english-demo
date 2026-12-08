import type { AddressInfo } from "node:net";
import { expect, it, vi } from "vitest";
import type { VoiceAlbaranParser } from "../src/domain/ports/VoiceAlbaranParser.js";
import type { VoiceTranscriber } from "../src/domain/ports/VoiceTranscriber.js";

it("protects the configured dictation routes and passes the selected language without accessing PostgreSQL", async () => {
  const jwtSecret = `epx_demo_jwt_${"c".repeat(64)}`;
  vi.stubEnv("VITEST", undefined);
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("PORT", undefined);
  vi.stubEnv("CORS_ORIGIN", undefined);
  vi.stubEnv("DATABASE_URL", `postgresql://epoxiron_demo:epx_demo_db_${"d".repeat(64)}@127.0.0.1:15432/epoxiron_demo`);
  vi.stubEnv("JWT_SECRET", jwtSecret);
  for (const name of ["GOOGLE_CLIENT_ID", "ALLOWED_EMAILS", "VOICE_TRANSCRIBER_API_KEY"]) {
    vi.stubEnv(name, undefined);
  }
  try {
    const { createApp } = await import("../src/app.js");
    const { JwtAccessTokenIssuer } = await import("../src/infrastructure/services/JwtAccessTokenIssuer.js");
    const { DomainException } = await import("../src/domain/exceptions/DomainException.js");
    const parser = {
      parseTranscript: vi.fn<VoiceAlbaranParser["parseTranscript"]>().mockResolvedValue({
        customerName: "KITEFORGE", date: "2026-12-06", items: [], notes: null
      })
    };
    const transcriber = {
      transcribe: vi.fn<VoiceTranscriber["transcribe"]>().mockResolvedValue("A vent cover")
    };
    const server = createApp(null, { parser, transcriber }).listen(0, "127.0.0.1");
    try {
      await new Promise<void>((resolve, reject) => {
        server.once("listening", resolve);
        server.once("error", reject);
      });
      const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/voice`;
      const token = new JwtAccessTokenIssuer(jwtSecret, "1h").issue({ email: "tester@example.invalid", name: "Test" });
      const auth = { authorization: `Bearer ${token}` };
      expect((await fetch(base + "/capabilities")).status).toBe(401);
      expect(await (await fetch(base + "/capabilities", { headers: auth })).json()).toEqual({ enabled: true });

      const textRequest = (transcript: string, language: string) => fetch(base + "/parse-albaran", {
        method: "POST", headers: { ...auth, "content-type": "application/json" },
        body: JSON.stringify({ transcript, language })
      });
      expect((await textRequest(" ", "en")).status).toBe(400);
      expect((await textRequest("grille", "fr")).status).toBe(400);
      expect(parser.parseTranscript).not.toHaveBeenCalled();

      const upload = (audio?: Blob, language = "en") => {
        const data = new FormData();
        if (audio) data.set("audio", audio, "dictation");
        data.set("language", language);
        return fetch(base + "/parse-albaran-audio", { method: "POST", headers: auth, body: data });
      };
      const webm = new Blob([new Uint8Array([0x1a, 0x45, 0xdf, 0xa3])], { type: "audio/webm" });
      expect((await upload()).status).toBe(400);
      expect((await upload(webm, "fr")).status).toBe(400);
      expect((await upload(new Blob(["example"], { type: "audio/webm" }))).status).toBe(415);
      expect(transcriber.transcribe).not.toHaveBeenCalled();
      expect((await upload(webm)).status).toBe(200);
      expect(transcriber.transcribe).toHaveBeenLastCalledWith(expect.objectContaining({ language: "en", mimeType: "audio/webm" }));
      expect(parser.parseTranscript).toHaveBeenLastCalledWith("A vent cover", expect.objectContaining({ language: "en" }));
      expect((await textRequest("Una rejilla", "es")).status).toBe(200);
      expect(parser.parseTranscript).toHaveBeenLastCalledWith("Una rejilla", expect.objectContaining({ language: "es" }));

      parser.parseTranscript.mockRejectedValueOnce(new DomainException("No se pudo interpretar el texto", 422));
      const failure = await upload(webm);
      expect(failure.status).toBe(422);
      expect(await failure.json()).toEqual({ error: "No se pudo interpretar el texto" });
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  } finally {
    vi.unstubAllEnvs();
  }
}, 20000);
