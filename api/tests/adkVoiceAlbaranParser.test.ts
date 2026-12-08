import { afterEach, describe, expect, it, vi } from "vitest";
import { AdkVoiceAlbaranParser } from "../src/infrastructure/services/AdkVoiceAlbaranParser.js";
import { validateDemoVoiceAudio } from "../src/schemas/demoVoiceAudio.js";

const parser = new AdkVoiceAlbaranParser("test-service-token");
const currentDate = "2026-12-06";

afterEach(() => vi.unstubAllGlobals());

describe("ADK dictation extraction", () => {
  it.each([
    ["en", "Kiteforge, 3 vent covers RAL 7016, 600 by 900 mm, textured", "600 by 900 mm"],
    ["es", "Kiteforge, 3 rejillas RAL 7016, 600 por 900 mm, texturado", "600 por 900 mm"]
  ] as const)("sends %s and extracts explicit measurements without pricing", async (language, text, dimensions) => {
    const fetch = vi.fn(async (_resource: string, _init: RequestInit) => Response.json({
      customerName: "Kiteforge",
      items: [{ description: "Grille", color: "RAL 7016", dimensions, quantity: 3, texture: "TEXTURADO" }]
    }));
    vi.stubGlobal("fetch", fetch);
    const result = await parser.parseTranscript(text, { language, currentDate });
    expect(fetch).toHaveBeenCalledWith("http://127.0.0.1:18081/extract", expect.objectContaining({
      body: JSON.stringify({ transcript: text, language, currentDate }),
      redirect: "error"
    }));
    expect(result).toMatchObject({
      customerName: "KITEFORGE",
      date: currentDate,
      items: [{ color: "RAL 7016", widthMm: 600, heightMm: 900, quantity: 3, texture: "TEXTURADO", customUnitPrice: null }]
    });
  });

  it("leaves ungrounded colour, dimensions and customer blank, with safe defaults", async () => {
    vi.stubGlobal("fetch", async () => Response.json({
      customerName: "Invented customer",
      items: [{
        description: "rail RAL 7035",
        color: "RAL 7035",
        dimensions: "600 by 900",
        linearMeasure: "5 metres"
      }]
    }));
    const result = await parser.parseTranscript("A rail, no colour specified, 15 metres", { currentDate });
    expect(result).toMatchObject({
      customerName: null,
      items: [{ color: null, widthMm: null, heightMm: null, linearMeters: null, quantity: 1, texture: "NORMAL" }]
    });
  });

  it.each([
    new Response("broken"),
    Response.json({ items: [] }),
    Response.json({ items: [{ description: "" }] }),
    Response.json({ items: [{ description: "vent", quantity: 0 }] }),
    Response.json({ items: [{ description: "vent", customUnitPrice: 3 }] })
  ])("rejects malformed or empty proposals", async (response) => {
    vi.stubGlobal("fetch", async () => response);
    await expect(parser.parseTranscript("A vent cover", { currentDate })).rejects.toMatchObject({ statusCode: 422 });
  });
});

describe("demo audio upload", () => {
  it("recognizes the browser container and excludes blank or disguised files", () => {
    expect(validateDemoVoiceAudio(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), "audio/webm;codecs=opus")).toBe("audio/webm");
    expect(validateDemoVoiceAudio(Buffer.from("....ftyp"), "audio/mp4")).toBe("audio/m4a");
    expect(() => validateDemoVoiceAudio(Buffer.alloc(0), "audio/webm")).toThrow("No se ha recibido ningun audio");
    expect(() => validateDemoVoiceAudio(Buffer.from("non-audio"), "audio/webm")).toThrow("Formato de audio no compatible");
  });
});
