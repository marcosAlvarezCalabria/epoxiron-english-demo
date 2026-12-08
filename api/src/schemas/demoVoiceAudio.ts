import { DomainException } from "../domain/exceptions/DomainException.js";

export const validateDemoVoiceAudio = (buffer: Buffer, mimeType: string) => {
  if (!buffer.byteLength) throw new DomainException("No se ha recibido ningun audio", 400);
  const mediaType = mimeType.split(";", 1)[0].trim().toLowerCase();
  const valid =
    (mediaType === "audio/webm" && buffer.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))) ||
    (["audio/mp4", "audio/m4a"].includes(mediaType) && buffer.toString("ascii", 4, 8) === "ftyp") ||
    (mediaType === "audio/ogg" && buffer.toString("ascii", 0, 4) === "OggS") ||
    (mediaType === "audio/wav" && buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WAVE");
  if (!valid) throw new DomainException("Formato de audio no compatible", 415);
  return mediaType === "audio/mp4" ? "audio/m4a" : mediaType;
};
