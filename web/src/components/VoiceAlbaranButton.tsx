import { MicrophoneIcon, StopIcon } from "@heroicons/react/24/outline";
import { useEffect, useRef, useState } from "react";
import { parseVoiceAlbaran, parseVoiceAlbaranAudio } from "@/application/use-cases";
import type { ParsedVoiceAlbaranData } from "@/features/voice/voiceAlbaran";
import { useI18n } from "@/i18n/LanguageProvider";
import { ApiError } from "@/infrastructure/api/apiClient";

type CaptureStatus = "idle" | "requesting" | "recording" | "processing";
const maxRecordingMs = 30_000;
const maxAudioBytes = 4 * 1024 * 1024;
const supportedMimeTypes = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus", "audio/webm"];

interface VoiceAlbaranButtonProps {
  available: boolean;
  onDataExtracted: (data: ParsedVoiceAlbaranData) => boolean;
}

interface CaptureOperation {
  controller: AbortController;
  stream?: MediaStream;
  recorder?: MediaRecorder;
  timeout?: number;
}

const releaseMicrophone = (operation: CaptureOperation) => {
  if (operation.timeout !== undefined) window.clearTimeout(operation.timeout);
  operation.timeout = undefined;
  operation.stream?.getTracks().forEach((track) => track.stop());
  operation.stream = undefined;
};

const cancelOperation = (operation: CaptureOperation | null) => {
  if (!operation) return;
  operation.controller.abort();
  if (operation.recorder?.state === "recording") operation.recorder.stop();
  releaseMicrophone(operation);
};

export const VoiceAlbaranButton = ({ available, onDataExtracted }: VoiceAlbaranButtonProps) => {
  const { t, language, localizeError, formatNumber } = useI18n();
  const operationRef = useRef<CaptureOperation | null>(null);
  const [status, setStatus] = useState<CaptureStatus>("idle");
  const [transcript, setTranscript] = useState("");
  const [showText, setShowText] = useState(false);
  const [proposal, setProposal] = useState<ParsedVoiceAlbaranData | null>(null);
  const [error, setError] = useState<{ message: string; status?: number } | null>(null);
  const isSupported = typeof navigator !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia)
    && typeof MediaRecorder !== "undefined";
  const busy = status !== "idle";

  useEffect(() => () => cancelOperation(operationRef.current), []);

  const begin = (nextStatus: CaptureStatus) => {
    if (operationRef.current) return null;
    const operation: CaptureOperation = { controller: new AbortController() };
    operationRef.current = operation;
    setStatus(nextStatus);
    setProposal(null);
    setError(null);
    return operation;
  };

  const finish = (operation: CaptureOperation) => {
    releaseMicrophone(operation);
    if (operationRef.current !== operation) return;
    operationRef.current = null;
    setStatus("idle");
  };

  const onFailure = (operation: CaptureOperation, failure: unknown, fallback: string) => {
    if (!operation.controller.signal.aborted) {
      setError(failure instanceof ApiError ? { message: failure.message, status: failure.status } : { message: fallback });
    }
    finish(operation);
  };

  const processRecording = async (operation: CaptureOperation, audio: Blob) => {
    releaseMicrophone(operation);
    if (operation.controller.signal.aborted) return;
    if (!audio.size || audio.size > maxAudioBytes) {
      setError({ message: audio.size ? "El audio supera el límite permitido" : "No se ha recibido ningun audio" });
      finish(operation);
      return;
    }
    setStatus("processing");
    try {
      const result = await parseVoiceAlbaranAudio(audio, language, operation.controller.signal);
      if (operation.controller.signal.aborted) return;
      setTranscript(result.transcript);
      setProposal(result.parsed);
      setShowText(true);
      finish(operation);
    } catch (failure: unknown) {
      onFailure(operation, failure, "No se pudo procesar el audio.");
    }
  };

  const start = async () => {
    const operation = begin("requesting");
    if (!operation) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      operation.stream = stream;
      if (operation.controller.signal.aborted) {
        releaseMicrophone(operation);
        return;
      }
      const mimeType = supportedMimeTypes.find((type) => MediaRecorder.isTypeSupported(type));
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      operation.recorder = recorder;
      const chunks: Blob[] = [];
      recorder.ondataavailable = ({ data }) => { if (data.size) chunks.push(data); };
      recorder.onerror = () => {
        if (operation.controller.signal.aborted) return;
        cancelOperation(operation);
        setError({ message: "No se pudo capturar el audio." });
        finish(operation);
      };
      recorder.onstop = () => {
        const audio = new Blob(chunks, { type: recorder.mimeType || mimeType || "audio/webm" });
        void processRecording(operation, audio);
      };
      recorder.start();
      operation.timeout = window.setTimeout(() => {
        if (recorder.state === "recording") recorder.stop();
      }, maxRecordingMs);
      setStatus("recording");
    } catch (failure: unknown) {
      onFailure(operation, failure, "No se pudo acceder al microfono.");
    }
  };

  const extractText = async () => {
    const operation = begin("processing");
    if (!operation) return;
    try {
      const result = await parseVoiceAlbaran(transcript.trim(), language, operation.controller.signal);
      if (operation.controller.signal.aborted) return;
      setProposal(result);
      finish(operation);
    } catch (failure: unknown) {
      onFailure(operation, failure, "No se pudo procesar la entrada por voz.");
    }
  };

  const discard = () => {
    cancelOperation(operationRef.current);
    operationRef.current = null;
    setStatus("idle");
    setTranscript("");
    setProposal(null);
    setError(null);
  };

  return (
    <section aria-labelledby="voice-dictation-title" className="epx-panel p-4">
      <h3 className="flex items-center gap-2 font-semibold" id="voice-dictation-title">
        <MicrophoneIcon aria-hidden="true" className="h-5 w-5" /> {t("Dictado para albaranes")}
      </h3>
      {!available ? (
        <p className="mt-2 text-sm text-[var(--epx-text-muted)]">{t("El dictado no está disponible. Puedes rellenar el albarán a mano.")}</p>
      ) : (
        <>
          <p className="mt-2 text-sm text-[var(--epx-text-muted)]">{t("Usa solo datos ficticios. El audio se procesa con Google y tú decides qué añadir al formulario.")}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {isSupported ? (
              status === "recording" ? (
                <button className="epx-button epx-button-primary" onClick={() => {
                  const recorder = operationRef.current?.recorder;
                  if (recorder?.state === "recording") recorder.stop();
                }} type="button">
                  <StopIcon aria-hidden="true" className="h-4 w-4" /> {t("Terminar grabación")}
                </button>
              ) : (
                <button className="epx-button" disabled={busy} onClick={() => void start()} type="button">{t("Pulsar y hablar")}</button>
              )
            ) : null}
            <button className="epx-button" disabled={busy} onClick={() => setShowText(true)} type="button">{t("Escribir el dictado")}</button>
            {busy || transcript || proposal ? <button className="epx-button" onClick={discard} type="button">{t("Descartar dictado")}</button> : null}
          </div>
          {!isSupported ? <p className="mt-2 text-sm text-[var(--epx-text-muted)]">{t("El micrófono no está disponible en este navegador. Puedes escribir el dictado o usar el formulario.")}</p> : null}
          {status !== "idle" ? (
            <p className="mt-2 text-sm" role="status">{t(status === "recording" ? "Grabando, máximo 30 segundos." : status === "requesting" ? "Esperando permiso de micrófono…" : "Procesando el dictado…")}</p>
          ) : null}
          {showText ? (
            <div className="mt-3">
              <label className="mb-1.5 block text-sm font-semibold" htmlFor="voice-transcript">{t("Texto del dictado")}</label>
              <textarea
                className="w-full rounded-lg border border-[var(--epx-surface-raised)] p-3 text-sm"
                disabled={busy}
                id="voice-transcript"
                maxLength={4000}
                onChange={(event) => { setTranscript(event.target.value); setProposal(null); }}
                rows={3}
                value={transcript}
              />
              <button className="epx-button mt-2" disabled={busy || !transcript.trim()} onClick={() => void extractText()} type="button">
                {t("Extraer datos del dictado")}
              </button>
            </div>
          ) : null}
          {error ? <p className="mt-3 text-sm text-[var(--epx-danger)]" role="alert">{localizeError(error.message, error.status)}</p> : null}
          {proposal ? (
            <div className="mt-4 rounded-lg border border-[var(--epx-surface-raised)] bg-[var(--epx-surface-soft)] p-3">
              <h4 className="font-semibold">{t("Propuesta del dictado")}</h4>
              <p className="mt-1 text-sm">{t("Cliente")}: {proposal.customerName ?? t("Pendiente")}</p>
              <ul className="my-2 space-y-1 text-sm">
                {proposal.items.map((item, index) => {
                  const dimensions = item.widthMm && item.heightMm
                    ? `${formatNumber(item.widthMm)} × ${formatNumber(item.heightMm)} mm`
                    : null;
                  const measurements = [
                    item.linearMeters ? `${formatNumber(item.linearMeters)} m` : null,
                    item.squareMeters ? `${formatNumber(item.squareMeters)} m²` : null,
                    dimensions
                  ].filter(Boolean);
                  return (
                    <li key={index} className="break-words">
                      {formatNumber(item.quantity)} × {item.description} · {item.color ?? t("Color pendiente")}
                      {measurements.length
                        ? ` · ${measurements.join(" · ")}`
                        : item.specialPieceIntent ? "" : ` · ${t("Medidas pendientes")}`}
                    </li>
                  );
                })}
              </ul>
              <button className="epx-button epx-button-primary" onClick={() => {
                if (onDataExtracted(proposal)) {
                  setProposal(null);
                  setTranscript("");
                  setShowText(false);
                }
              }} type="button">{t("Añadir al formulario")}</button>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
};
