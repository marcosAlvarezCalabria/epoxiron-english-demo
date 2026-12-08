export type VoiceLanguage = "en" | "es";

export interface VoiceTranscriptionInput {
  buffer: Buffer;
  mimeType: string;
  fileName: string;
  language?: VoiceLanguage;
}

export interface VoiceTranscriber {
  transcribe(input: VoiceTranscriptionInput): Promise<string>;
}
