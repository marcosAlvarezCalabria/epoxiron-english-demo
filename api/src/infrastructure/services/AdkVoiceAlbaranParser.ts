import { z } from "zod";
import { demoVoiceAgentPort, demoVoiceTranscriptMaxLength } from "../../config/demoVoice.js";
import { DomainException } from "../../domain/exceptions/DomainException.js";
import type { VoiceAlbaranParser, VoiceAlbaranParserContext } from "../../domain/ports/VoiceAlbaranParser.js";
import { isKnownRalCode } from "../../domain/services/ralColorCodes.js";
import { normalizeParsedVoiceAlbaran } from "../../schemas/voiceSchemas.js";

const evidence = z.string().trim().min(1).max(160).nullable().default(null);
const proposalSchema = z.object({
  customerName: evidence,
  date: z.string().date().nullable().default(null),
  notes: z.string().trim().min(1).max(500).nullable().default(null),
  items: z.array(z.object({
    description: z.string().trim().min(1).max(300),
    color: evidence,
    linearMeasure: evidence,
    areaMeasure: evidence,
    dimensions: evidence,
    texture: z.enum(["NORMAL", "MATE", "TEXTURADO", "GOFRADO"]).default("NORMAL"),
    quantity: z.number().int().min(1).max(1000).default(1),
    specialPieceIntent: z.boolean().default(false),
    hasPrimer: z.boolean().default(false),
    hasThickness: z.boolean().default(false)
  }).strict()).min(1).max(30)
}).strict();

const comparable = (value: string) => value.normalize("NFD").replace(/\p{Diacritic}/gu, "")
  .toLowerCase().replace(/\s+/gu, " ").trim();
const significant = /[\p{L}\p{N}.,]/u;

const readEvidence = (value: string | null, transcript: string) => {
  if (!value) return null;
  const phrase = comparable(value);
  const start = transcript.indexOf(phrase);
  if (start < 0) return null;
  if (/^\d/u.test(phrase) && /[-−]/u.test(transcript[start - 1] ?? "")) return null;
  if (significant.test(transcript[start - 1] ?? "") && significant.test(phrase[0] ?? "")) return null;
  if (significant.test(transcript[start + phrase.length] ?? "") && significant.test(phrase.at(-1) ?? "")) {
    // Sentence-ending punctuation can follow a phrase. Digits after a decimal separator cannot.
    const tail = transcript.slice(start + phrase.length);
    if (/^[\p{L}\p{N}]/u.test(tail) || /^[.,]\d/u.test(tail)) return null;
  }
  return phrase;
};

const number = "(\\d+(?:[.,]\\d+)?)";
const lengthUnit = "(mm|cm|m|milimetros?|centimetros?|metros?|millimet(?:re|er)s?|centimet(?:re|er)s?|met(?:re|er)s?)";
const length = new RegExp(`^${number}\\s*${lengthUnit}(?:\\s+(?:lineales?|linear))?$`, "u");
const area = new RegExp(`^${number}\\s*(?:m²|m2|m\\^2|metros? cuadrados?|square met(?:re|er)s?)$`, "u");
const pair = new RegExp(`^${number}\\s*${lengthUnit}?\\s*(?:x|×|\\*|by|por)\\s*${number}\\s*${lengthUnit}?$`, "u");

const numeric = (value: string) => Number(value.replace(",", "."));
const toMillimetres = (value: string, unit: string) => {
  const amount = numeric(value);
  if (/^(?:mm|mili|milli)/u.test(unit)) return amount;
  if (/^(?:cm|centi)/u.test(unit)) return amount * 10;
  return amount * 1000;
};

const colorFromEvidence = (color: string | null) => {
  if (!color) return null;
  const code = color.match(/^(?:ral\s*)?([1-9]\d{3})$/u)?.[1];
  if (code) return isKnownRalCode(code) ? `RAL ${code}` : null;
  return color.toLocaleUpperCase("en-IE");
};

export class AdkVoiceAlbaranParser implements VoiceAlbaranParser {
  public constructor(private readonly token: string) {}

  public async parseTranscript(transcript: string, { currentDate, language = "en" }: VoiceAlbaranParserContext = {}) {
    if (!transcript.trim() || transcript.length > demoVoiceTranscriptMaxLength) {
      throw new DomainException("No se pudo interpretar el texto", 422);
    }
    let response: Response;
    try {
      response = await fetch(`http://127.0.0.1:${demoVoiceAgentPort}/extract`, {
        method: "POST",
        headers: { authorization: `Bearer ${this.token}`, "content-type": "application/json" },
        body: JSON.stringify({ transcript, language, currentDate }),
        redirect: "error",
        signal: AbortSignal.timeout(30_000)
      });
    } catch {
      throw new DomainException("Servicio de dictado no disponible", 502);
    }
    if (response.status === 422) throw new DomainException("No se pudo interpretar el texto", 422);
    if (!response.ok) throw new DomainException("Servicio de dictado no disponible", 502);

    try {
      const proposal = proposalSchema.parse(await response.json());
      const source = comparable(transcript);
      const measurements = proposal.items.map((item) => {
        const linear = length.exec(readEvidence(item.linearMeasure, source) ?? "");
        const surface = area.exec(readEvidence(item.areaMeasure, source) ?? "");
        const dimensions = pair.exec(readEvidence(item.dimensions, source) ?? "");
        const firstUnit = dimensions?.[2] || dimensions?.[4];
        const secondUnit = dimensions?.[4] || dimensions?.[2];
        return {
          color: colorFromEvidence(readEvidence(item.color, source)),
          linearMeters: linear ? toMillimetres(linear[1], linear[2]) / 1000 : null,
          squareMeters: surface ? numeric(surface[1]) : null,
          widthMm: dimensions && firstUnit ? toMillimetres(dimensions[1], firstUnit) : null,
          heightMm: dimensions && secondUnit ? toMillimetres(dimensions[3], secondUnit) : null
        };
      });
      const normalized = normalizeParsedVoiceAlbaran({
        ...proposal,
        customerName: readEvidence(proposal.customerName, source) ? proposal.customerName : null,
        date: proposal.date ?? currentDate,
        items: proposal.items.map((item, index) => ({
          ...item,
          ...measurements[index],
          color: null
        }))
      });
      return {
        ...normalized,
        items: normalized.items.map((item, index) => ({ ...item, color: measurements[index].color }))
      };
    } catch {
      throw new DomainException("No se pudo interpretar el texto", 422);
    }
  }
}
