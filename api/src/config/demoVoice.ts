import { readFileSync } from "node:fs";
import { parse } from "dotenv";
import { z } from "zod";

export const demoVoiceAgentPort = 18081;
export const demoVoiceAudioMaxBytes = 4 * 1024 * 1024;
export const demoVoiceTranscriptMaxLength = 4000;

const demoVoiceSettingsSchema = z.object({
  DEMO_GEMINI_API_KEY: z.string().regex(/^[A-Za-z0-9_-]{20,200}$/),
  DEMO_ADK_SHARED_TOKEN: z.string().regex(/^[a-f0-9]{64}$/),
  DEMO_GEMINI_MODEL: z.string().regex(/^gemini-[a-z0-9-]+$/).default("gemini-3.5-flash-lite")
}).strict();

export const readDemoVoiceSettings = (path = ".env.demo.voice.local") => {
  let contents: string;
  try {
    contents = readFileSync(path, "utf8");
  } catch (error: unknown) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") return null;
    console.warn("Cannot read the dedicated demo voice configuration. Manual entry remains available.");
    return null;
  }
  const result = demoVoiceSettingsSchema.safeParse(parse(contents));
  if (!result.success) {
    console.warn("Invalid demo voice configuration. Manual entry remains available.");
    return null;
  }
  return {
    apiKey: result.data.DEMO_GEMINI_API_KEY,
    token: result.data.DEMO_ADK_SHARED_TOKEN,
    model: result.data.DEMO_GEMINI_MODEL
  };
};
