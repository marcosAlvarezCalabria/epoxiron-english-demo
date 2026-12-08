import { useI18n } from "@/i18n/LanguageProvider";
import { ArrowRightIcon, DocumentTextIcon, PlusIcon, PrinterIcon } from "@heroicons/react/24/outline";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { getDashboardSummary } from "@/application/use-cases";
import { ApiErrorState } from "@/components/ApiErrorState";
import { StatusBadge } from "@/components/StatusBadge";
import { ApiError } from "@/infrastructure/api/apiClient";

export const DashboardPage = () => {
  const { t, count, formatCurrency, formatDate, formatNumber } = useI18n();
  const { data, error, isPending } = useQuery({ queryKey: ["dashboard-summary"], queryFn: getDashboardSummary });
  const stats = data?.stats;
  const notes = data?.notes ?? [];
  const reviewed = notes.filter((note) => note.status === "REVIEWED" || note.status === "INVOICED").length;
  const ratio = notes.length ? reviewed / notes.length : 0;
  const figures = [
    { label: "Albaranes hoy", value: stats && formatNumber(stats.totalNotes) },
    { label: "Pendiente de revisar", value: stats && formatNumber(stats.pending), tone: "text-[var(--epx-accent-strong)]" },
    { label: "Piezas pintadas hoy", value: stats && formatNumber(stats.totalPieces) },
    { label: "Importe del dia", value: stats && formatCurrency(stats.totalAmount) }
  ] as const;

  return (
    <section className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[clamp(1.75rem,4vw,2.4rem)] font-bold leading-tight tracking-tight">{t("Resumen del taller")}</h1>
          <time className="mt-2 block text-sm font-medium text-[var(--epx-text-muted)]">
            {formatDate(new Date(), { dateStyle: "long" })}
          </time>
        </div>
        <Link className="epx-button epx-button-primary epx-no-print self-start sm:self-auto" data-new-delivery-note to="/delivery-notes?new=1">
          <PlusIcon aria-hidden="true" className="h-5 w-5" />
          {t("Nuevo albaran")}
        </Link>
      </header>

      <dl aria-label={t("Rendimiento del día")} className="epx-panel grid grid-cols-2 overflow-hidden sm:grid-cols-4">
        {figures.map((entry, index) => (
          <div className={`min-w-0 px-4 py-4 sm:px-5 ${index % 2 ? "border-l border-[var(--epx-surface-raised)]" : ""} ${index > 1 ? "border-t border-[var(--epx-surface-raised)] sm:border-t-0" : ""} ${index === 2 ? "sm:border-l" : ""}`} key={entry.label}>
            <dt className="text-xs font-semibold text-[var(--epx-text-muted)] sm:text-sm">{t(entry.label)}</dt>
            <dd className={`mt-1.5 break-words text-xl font-bold tracking-tight sm:text-2xl ${"tone" in entry ? entry.tone : ""}`}>
              {entry.value ?? "—"}
            </dd>
          </div>
        ))}
      </dl>

      {error ? <ApiErrorState message={error.message} status={error instanceof ApiError ? error.status : undefined} /> : null}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.8fr)_minmax(220px,1fr)]">
        <section className="epx-panel" aria-labelledby="today-queue">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--epx-surface-raised)] px-4 py-4 sm:px-5">
            <h2 className="text-lg font-bold" id="today-queue">{t("Cola de hoy")}</h2>
            <Link className="epx-button epx-no-print min-h-9" to="/delivery-notes">
              {t("Abrir cola")} <ArrowRightIcon aria-hidden="true" className="h-4 w-4" />
            </Link>
          </header>
          {isPending ? <p aria-live="polite" className="p-5 text-sm text-[var(--epx-text-muted)]">{t("Cargando…")}</p> : null}
          {!isPending && !error && !notes.length
            ? <p className="px-5 py-9 text-sm text-[var(--epx-text-muted)]">{t("No hay albaranes cargados para hoy.")}</p> : null}
          {notes.length ? (
            <ul className="divide-y divide-[var(--epx-surface-raised)]">
              {notes.map((note) => (
                <li key={note.id}>
                  <Link className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-4 py-3.5 hover:bg-[var(--epx-surface-soft)] sm:grid-cols-[minmax(0,1fr)_auto_7rem] sm:px-5" to={`/delivery-notes?noteId=${note.id}`}>
                    <span className="min-w-0">
                      <span className="block text-xs font-semibold text-[var(--epx-text-muted)]">{note.number}</span>
                      <span className="block break-words text-sm font-semibold">{note.customerName}</span>
                      <span className="block text-xs text-[var(--epx-text-muted)]">{count(note.items.length, "1 línea", "{count} líneas")}</span>
                    </span>
                    <StatusBadge status={note.status} />
                    <span className="col-start-2 text-right text-sm font-bold sm:col-start-auto">{formatCurrency(note.totalAmount)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
        </section>

        <div className="grid content-start gap-5">
          <section aria-labelledby="review-progress" className="epx-panel p-4 sm:p-5">
            <h2 className="text-lg font-bold" id="review-progress">{t("Progreso de revisión")}</h2>
            <div className="mt-4 flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-2xl font-bold text-[var(--epx-success)]">
                {formatNumber(ratio, { style: "percent", maximumFractionDigits: 0 })}
              </span>
              <span className="text-sm font-semibold text-[var(--epx-text-muted)]">{t("Revisados o facturados")}</span>
            </div>
            <progress aria-label={t("Progreso de revisión")} className="epx-progress mt-3 block h-2.5 w-full" max={1} value={ratio} />
            <p className="mt-3 text-sm text-[var(--epx-text-muted)]">{t("{completed} de {total} albaranes", { completed: reviewed, total: notes.length })}</p>
          </section>
          <section aria-labelledby="daily-pdf" className="epx-panel epx-no-print p-4 sm:p-5">
            <h2 className="flex items-center gap-2 text-base font-bold" id="daily-pdf">
              <DocumentTextIcon aria-hidden="true" className="h-5 w-5 text-[var(--epx-rail)]" />
              {t("PDF diario de albaranes")}
            </h2>
            <p className="mt-2 text-sm text-[var(--epx-text-muted)]">{t("Imprime la cola del día o guárdala como PDF desde el navegador.")}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button className="epx-button" disabled={!data} onClick={() => window.print()} type="button">
                <PrinterIcon aria-hidden="true" className="h-4 w-4" />
                {t("Imprimir o guardar como PDF")}
              </button>
              <Link className="epx-button" to="/delivery-notes-library">{t("Biblioteca")}</Link>
            </div>
          </section>
        </div>
      </div>
    </section>
  );
};
