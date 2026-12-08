import { useI18n } from "@/i18n/LanguageProvider";
import { localDateInputValue } from "@/i18n/locale";
import { ArrowDownTrayIcon, DocumentTextIcon, LinkIcon } from "@heroicons/react/24/outline";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { getDailyDeliveryNotesReportUploads } from "@/application/use-cases";
import { ApiErrorState } from "@/components/ApiErrorState";
import type { DailyDeliveryNotesReportUpload } from "@/domain/entities";
import { ApiError } from "@/infrastructure/api/apiClient";

const PAGE_SIZE = 60;

const buildCurrentWeekStart = () => {
  const now = new Date();
  const weekday = now.getDay();
  const diffToMonday = weekday === 0 ? 6 : weekday - 1;
  return localDateInputValue(new Date(now.getFullYear(), now.getMonth(), now.getDate() - diffToMonday));
};

const buildToday = () => localDateInputValue(new Date());
const buildVersionedPdfHref = (upload: DailyDeliveryNotesReportUpload) => {
  const baseUrl = upload.webViewLink ?? upload.fileId;
  const version = upload.lastSourceUpdatedAt || upload.createdAt;

  if (!version) {
    return baseUrl;
  }

  const separator = baseUrl.includes("?") ? "&" : "?";
  return `${baseUrl}${separator}v=${encodeURIComponent(version)}`;
};
const isIosSafari = () => {
  if (typeof navigator === "undefined") {
    return false;
  }

  const userAgent = navigator.userAgent;
  const isTouchMac =
    /Macintosh/i.test(userAgent) &&
    typeof navigator.maxTouchPoints === "number" &&
    navigator.maxTouchPoints > 1;
  const isIosDevice = /iP(hone|ad|od)/.test(userAgent) || isTouchMac;
  const isWebkit = /WebKit/i.test(userAgent);
  const isCriOS = /CriOS/i.test(userAgent);
  const isFxiOS = /FxiOS/i.test(userAgent);

  return isIosDevice && isWebkit && !isCriOS && !isFxiOS;
};

export const DeliveryNotesLibraryPage = () => {
  const { t, formatDate, formatNumber } = useI18n();
  const [dateFrom, setDateFrom] = useState(buildCurrentWeekStart);
  const [dateTo, setDateTo] = useState(buildToday);
  const [copiedUploadId, setCopiedUploadId] = useState<string | null>(null);
  const useDirectExternalView = useMemo(() => isIosSafari(), []);

  const uploadsQuery = useQuery({
    queryKey: ["delivery-note-report-uploads", dateFrom, dateTo],
    queryFn: () =>
      getDailyDeliveryNotesReportUploads({
        dateFrom,
        dateTo,
        limit: PAGE_SIZE
      })
  });

  const queryError =
    uploadsQuery.error instanceof ApiError ? uploadsQuery.error.message : null;
  const uploads = uploadsQuery.data?.uploads ?? [];
  const totals = useMemo(
    () => ({
      reports: uploads.length,
      notes: uploads.reduce((sum, upload) => sum + upload.notesCount, 0)
    }),
    [uploads]
  );

  const handleCopyLink = async (upload: DailyDeliveryNotesReportUpload) => {
    if (!upload.webViewLink) {
      return;
    }

    try {
      await navigator.clipboard.writeText(upload.webViewLink);
      setCopiedUploadId(upload.id);
      window.setTimeout(() => {
        setCopiedUploadId((current) => (current === upload.id ? null : current));
      }, 2000);
    } catch {
      setCopiedUploadId(null);
    }
  };

  const buildViewerHref = (upload: DailyDeliveryNotesReportUpload) => {
    const params = new URLSearchParams();
    params.set("url", buildVersionedPdfHref(upload));
    params.set("fileName", upload.fileName);
    return `/delivery-notes-library/view?${params.toString()}`;
  };

  const buildDirectHref = (upload: DailyDeliveryNotesReportUpload) => buildVersionedPdfHref(upload);

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-[var(--epx-text)]">
            {t("Biblioteca de albaranes")}
          </h1>
          <p className="mt-2 max-w-3xl text-sm text-[var(--epx-text-muted)]">
            {t("Consulta los PDF guardados en el rango seleccionado.")}
          </p>
        </div>

        <div className="epx-panel grid grid-cols-2 gap-3 p-3">
          <label className="min-w-0">
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--epx-text-muted)]">
              {t("Desde")}
            </span>
            <input
              className="mt-1 min-h-11 w-full min-w-0 rounded-lg border border-[var(--epx-surface-raised)] bg-[var(--epx-surface-soft)] px-2 py-2 text-sm text-[var(--epx-text)]"
              onChange={(event) => setDateFrom(event.target.value)}
              type="date"
              value={dateFrom}
            />
          </label>
          <label className="min-w-0">
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--epx-text-muted)]">
              {t("Hasta")}
            </span>
            <input
              className="mt-1 min-h-11 w-full min-w-0 rounded-lg border border-[var(--epx-surface-raised)] bg-[var(--epx-surface-soft)] px-2 py-2 text-sm text-[var(--epx-text)]"
              onChange={(event) => setDateTo(event.target.value)}
              type="date"
              value={dateTo}
            />
          </label>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <article className="rounded-xl border border-[var(--epx-surface-raised)] bg-[var(--epx-surface)] p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[var(--epx-text-muted)]">
            {t("PDFs visibles")}
          </p>
          <p className="mt-4 text-3xl font-bold text-[var(--epx-text)]">{formatNumber(totals.reports)}</p>
        </article>
        <article className="rounded-xl border border-[var(--epx-surface-raised)] bg-[var(--epx-surface)] p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[var(--epx-text-muted)]">
            {t("Albaranes incluidos")}
          </p>
          <p className="mt-4 text-3xl font-bold text-[var(--epx-accent-strong)]">{formatNumber(totals.notes)}</p>
        </article>
        <article className="rounded-xl border border-[var(--epx-surface-raised)] bg-[var(--epx-surface)] p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[var(--epx-text-muted)]">
            {t("Rango consultado")}
          </p>
          <p className="mt-4 text-sm font-semibold text-[var(--epx-text)]">
            {formatDate(dateFrom)} - {formatDate(dateTo)}
          </p>
        </article>
      </div>

      {queryError ? <ApiErrorState message={queryError} title={t("Error al cargar la biblioteca")} /> : null}

      <section className="rounded-xl border border-[var(--epx-surface-raised)] bg-[var(--epx-surface)] p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold text-[var(--epx-text)]">{t("Histórico de PDFs")}</h3>
            <p className="text-sm text-[var(--epx-text-muted)]">
              {t("Se muestran los últimos {count} documentos del rango seleccionado.", { count: PAGE_SIZE })}
            </p>
          </div>
        </div>

        <div className="mt-5 space-y-3">
          {uploadsQuery.isLoading ? (
            <div className="rounded-xl border border-dashed border-[var(--epx-surface-raised)] p-6 text-sm text-[var(--epx-text-muted)]">
              {t("Cargando biblioteca...")}
            </div>
          ) : null}

          {!uploadsQuery.isLoading && uploads.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--epx-surface-raised)] p-6 text-sm text-[var(--epx-text-muted)]">
              {t("No hay PDFs históricos en ese rango.")}
            </div>
          ) : null}

          {uploads.map((upload) => (
            <article
              className="rounded-xl border border-[var(--epx-surface-raised)] bg-[var(--epx-bg)] p-4"
              key={upload.id}
            >
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--epx-text)]">
                      <DocumentTextIcon className="h-4 w-4 text-[var(--epx-accent-strong)]" />
                      {upload.fileName}
                    </span>
                    <span className="rounded-lg border border-[var(--epx-surface-raised)] bg-[var(--epx-surface)] px-3 py-1 text-xs font-semibold text-[var(--epx-text-muted)]">
                      {formatDate(upload.reportDate)}
                    </span>
                  </div>

                  <div className="mt-3 grid gap-2 text-sm text-[var(--epx-text-muted)] sm:grid-cols-3">
                    <p>
                      {t("Carpeta:")} <span className="font-medium text-[var(--epx-text)]">{upload.folderName}</span>
                    </p>
                    <p>
                      {t("Albaranes:")} <span className="font-medium text-[var(--epx-text)]">{formatNumber(upload.notesCount)}</span>
                    </p>
                    <p>
                      {t("Actualizado:")}{" "}
                      <span className="font-medium text-[var(--epx-text)]">
                        {formatDate(upload.lastSourceUpdatedAt)}
                      </span>
                    </p>
                  </div>

                  <p className="mt-3 truncate text-xs text-[var(--epx-text-muted)]">
                    {upload.webViewLink ?? upload.fileId}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {useDirectExternalView ? (
                    <a
                      className="inline-flex items-center gap-2 rounded-xl border border-[var(--epx-accent-line)] bg-[var(--epx-accent-soft)] px-4 py-2 text-sm font-semibold text-[var(--epx-text)]"
                      href={buildDirectHref(upload)}
                      rel="noreferrer"
                      target="_blank"
                    >
                      <DocumentTextIcon className="h-4 w-4" />
                      {t("Ver")}
                    </a>
                  ) : (
                    <Link
                      className="inline-flex items-center gap-2 rounded-xl border border-[var(--epx-accent-line)] bg-[var(--epx-accent-soft)] px-4 py-2 text-sm font-semibold text-[var(--epx-text)]"
                      to={buildViewerHref(upload)}
                    >
                      <DocumentTextIcon className="h-4 w-4" />
                      {t("Ver")}
                    </Link>
                  )}
                  <a
                    className="inline-flex items-center gap-2 rounded-xl border border-[var(--epx-surface-raised)] bg-[var(--epx-surface)] px-4 py-2 text-sm font-semibold text-[var(--epx-text)]"
                    download
                    href={upload.webViewLink ?? "#"}
                    rel="noreferrer"
                    target="_blank"
                  >
                    <ArrowDownTrayIcon className="h-4 w-4" />
                    {t("Descargar")}
                  </a>
                  <button
                    className="inline-flex items-center gap-2 rounded-xl border border-[var(--epx-surface-raised)] bg-[var(--epx-surface)] px-4 py-2 text-sm font-semibold text-[var(--epx-text)]"
                    disabled={!upload.webViewLink}
                    onClick={() => void handleCopyLink(upload)}
                    type="button"
                  >
                    <LinkIcon className="h-4 w-4" />
                    {copiedUploadId === upload.id ? t("Copiado") : t("Copiar enlace")}
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>
    </section>
  );
};
