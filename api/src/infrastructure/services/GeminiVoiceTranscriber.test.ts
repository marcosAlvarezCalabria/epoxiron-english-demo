import { afterEach, describe, expect, it, vi } from "vitest";
import {
  GeminiVoiceTranscriber,
  extractGeminiText,
  normalizeGeminiMimeType,
  resolveGeminiEndpoints,
  shouldUseGeminiFilesApi
} from "./GeminiVoiceTranscriber.js";

afterEach(() => vi.unstubAllGlobals());

describe("GeminiVoiceTranscriber helpers", () => {
  it("normalizes common audio mime types", () => {
    expect(normalizeGeminiMimeType("audio/mpeg")).toBe("audio/mp3");
    expect(normalizeGeminiMimeType(" audio/webm ")).toBe("audio/webm");
    expect(normalizeGeminiMimeType("")).toBe("audio/webm");
  });

  it("resolves generate and upload endpoints from v1beta base url", () => {
    expect(resolveGeminiEndpoints("https://generativelanguage.googleapis.com/v1beta")).toEqual({
      generateBaseUrl: "https://generativelanguage.googleapis.com/v1beta",
      uploadBaseUrl: "https://generativelanguage.googleapis.com/upload/v1beta"
    });
  });

  it("extracts text from gemini candidates", () => {
    expect(
      extractGeminiText({
        candidates: [
          {
            content: {
              parts: [{ text: "Linea 1" }, { text: "Linea 2" }]
            }
          }
        ]
      })
    ).toBe("Linea 1\nLinea 2");
  });

  it("switches to Files API for larger audio clips", () => {
    expect(shouldUseGeminiFilesApi(2 * 1024 * 1024)).toBe(false);
    expect(shouldUseGeminiFilesApi(21 * 1024 * 1024)).toBe(true);
  });

  it.each([["en", "English"], ["es", "Spanish"]] as const)("sends the selected %s to Gemini for inline transcription", async (language, name) => {
    const fetch = vi.fn(async (_url: string, _request: RequestInit) => Response.json({
      candidates: [{ content: { parts: [{ text: "hidden", thought: true }, { text: "test transcript" }] } }]
    }));
    vi.stubGlobal("fetch", fetch);
    const transcriber = new GeminiVoiceTranscriber({
      apiKey: "test-only", baseUrl: "https://generativelanguage.googleapis.com/v1beta",
      model: "gemini-3.5-flash-lite", timeoutMs: 2000, includeUpstreamError: false
    });
    await expect(transcriber.transcribe({ buffer: Buffer.from("data"), mimeType: "audio/m4a", fileName: "clip", language }))
      .resolves.toBe("test transcript");
    const [, options] = fetch.mock.calls[0];
    expect(options.redirect).toBe("error");
    const request = JSON.parse(String(options.body));
    expect(request.contents[0].parts[0].inline_data.mime_type).toBe("audio/m4a");
    expect(request.contents[0].parts[1].text).toContain(`in ${name}.`);
  });
});
