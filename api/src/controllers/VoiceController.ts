import type { Request, Response } from "express";
import { DomainException } from "../domain/exceptions/DomainException.js";
import type { ParseVoiceAlbaranAudioUseCase } from "../application/use-cases/parseVoiceAlbaranAudio.js";
import type { ParseVoiceAlbaranUseCase } from "../application/use-cases/parseVoiceAlbaran.js";
import { demoVoiceAudioFieldsSchema, demoVoiceTextRequestSchema } from "../schemas/voiceSchemas.js";
import { validateDemoVoiceAudio } from "../schemas/demoVoiceAudio.js";

interface UploadedAudioFile {
  buffer: Buffer;
  mimetype: string;
  originalname: string;
}

export class VoiceController {
  public constructor(
    private readonly parseVoiceAlbaranUseCase: ParseVoiceAlbaranUseCase,
    private readonly parseVoiceAlbaranAudioUseCase: ParseVoiceAlbaranAudioUseCase,
    private readonly demo = false
  ) {}

  public parseAlbaran = async (request: Request, response: Response) => {
    const parsed = this.demo
      ? await this.parseVoiceAlbaranUseCase.execute(...this.demoTranscript(request.body))
      : await this.parseVoiceAlbaranUseCase.execute(request.body.transcript);
    if (this.demo) response.set("Cache-Control", "private, no-store");
    response.json(parsed);
  };

  private demoTranscript(body: unknown) {
    const { transcript, language } = demoVoiceTextRequestSchema.parse(body);
    return [transcript, language] as const;
  }

  public parseAlbaranAudio = async (request: Request, response: Response) => {
    const file = (request as Request & { file?: UploadedAudioFile }).file;
    if (!file) {
      throw new DomainException("No se ha recibido ningun audio", 400);
    }

    const language = this.demo ? demoVoiceAudioFieldsSchema.parse(request.body).language : undefined;
    const result = await this.parseVoiceAlbaranAudioUseCase.execute({
      buffer: file.buffer,
      mimeType: this.demo ? validateDemoVoiceAudio(file.buffer, file.mimetype) : file.mimetype,
      fileName: this.demo ? "dictation" : file.originalname || "voice-input.webm",
      language
    });

    if (this.demo) response.set("Cache-Control", "private, no-store");
    response.json(result);
  };
}
