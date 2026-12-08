import { useI18n } from "@/i18n/LanguageProvider";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DocumentArrowDownIcon } from "@heroicons/react/24/outline";
import { downloadInvoicePdf, listInvoices, updateInvoiceState } from "@/features/invoices/invoiceApi";
import type { Invoice, InvoiceStatus } from "@/features/invoices/invoiceTypes";
import { ApiError } from "@/infrastructure/api/apiClient";

const statusLabel = {
  DRAFT: "Borrador", ISSUED: "Emitida", PAID: "Pagada", CANCELLED: "Anulada"
} as const satisfies Record<InvoiceStatus, string>;

export const InvoicesPage = () => {
  const { t, language, localizeError, formatCurrency, formatDate } = useI18n();
  const [offset, setOffset] = useState(0);
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["invoices", offset],
    queryFn: () => listInvoices(offset)
  });
  const updateState = useMutation({
    mutationFn: updateInvoiceState,
    onSuccess: async () => queryClient.invalidateQueries({ queryKey: ["invoices"] })
  });
  const download = useMutation({
    mutationFn: (invoice: Invoice) => downloadInvoicePdf(invoice, language)
  });
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (id && query.data?.invoices.some((invoice) => invoice.id === id)) {
      document.getElementById(id)?.scrollIntoView({ block: "nearest" });
    }
  }, [query.data]);
  const unavailable = query.error instanceof ApiError && query.error.status === 404;
  const pagination = query.data?.pagination;

  return (
    <section>
      <div className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight text-[var(--epx-text)]">{t("Facturas")}</h1>
      </div>

      {query.isLoading ? <p aria-live="polite" className="text-[var(--epx-text-muted)]">{t("Cargando facturas…")}</p> : null}
      {unavailable ? (
        <div className="epx-panel flex items-start gap-3 p-5 text-sm">
          <DocumentArrowDownIcon aria-hidden="true" className="h-5 w-5 shrink-0 text-[var(--epx-focus)]" />
          <p className="text-[var(--epx-text-muted)]">{t("La función no está disponible en esta demo.")}</p>
        </div>
      ) : query.error ? (
        <p className="rounded-xl border border-[#d3a29b] bg-[var(--epx-danger-soft)] p-4 text-sm text-[var(--epx-danger)]" role="alert">
          {query.error instanceof ApiError ? localizeError(query.error.message, query.error.status) : t("No se pudieron cargar las facturas")}
        </p>
      ) : null}
      {updateState.error || download.error ? (
        <p className="mb-4 rounded-lg border border-[#d3a29b] bg-[var(--epx-danger-soft)] p-3 text-sm text-[var(--epx-danger)]" role="alert">
          {[updateState.error, download.error].map((error) =>
            error instanceof ApiError ? localizeError(error.message, error.status) : error ? t("No se pudo completar la operación.") : null
          ).filter(Boolean).join(" ")}
        </p>
      ) : null}
      <div className="grid gap-4">
        {query.data?.invoices.map((invoice) => (
          <article
            className="rounded-xl border border-[var(--epx-surface-raised)] bg-[var(--epx-surface)] p-5"
            id={invoice.id}
            key={invoice.id}
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-lg font-semibold text-[var(--epx-text)]">
                  {invoice.number ?? t("Factura en proceso")}
                </p>
                <p className="mt-1 text-sm text-[var(--epx-text-muted)]">
                  {invoice.customer.legalName} · {invoice.customer.vat}
                </p>
              </div>
              <p className="text-xl font-semibold text-[var(--epx-text)]">{formatCurrency(invoice.total)}</p>
            </div>
            <div className="mt-4 flex flex-wrap gap-2 text-xs">
              <span className={`epx-status ${invoice.status === "ISSUED" || invoice.status === "PAID" ? "epx-status-reviewed" : ""}`}>{t(statusLabel[invoice.status])}</span>
              <span className="epx-status">{t("Factura ficticia")}</span>
              <time className="self-center text-[var(--epx-text-muted)]" dateTime={invoice.createdAt}>{formatDate(invoice.createdAt)}</time>
            </div>
            <div className="mt-4 flex flex-wrap gap-3">
              {invoice.status === "ISSUED" ? (
                <>
                  <button className="epx-button" disabled={updateState.isPending} type="button" onClick={() => {
                    if (window.confirm(t("¿Marcar {number} como pagada?", { number: invoice.number ?? "" }))) {
                      updateState.mutate({ id: invoice.id, state: "PAID" });
                    }
                  }}>{t("Marcar como pagada")}</button>
                  <button className="epx-button text-[var(--epx-danger)]" disabled={updateState.isPending} type="button" onClick={() => {
                    if (window.confirm(t("¿Anular {number}? Sus albaranes seguirán vinculados.", { number: invoice.number ?? "" }))) {
                      updateState.mutate({ id: invoice.id, state: "CANCELLED" });
                    }
                  }}>{t("Anular factura")}</button>
                </>
              ) : null}
              <button
                className="epx-button epx-button-primary"
                disabled={!invoice.pdfAvailable || download.isPending}
                onClick={() => download.mutate(invoice)}
                type="button"
              >
                <DocumentArrowDownIcon className="h-4 w-4" /> {t("Descargar PDF")}
              </button>
            </div>
          </article>
        ))}
      </div>
      {query.data?.invoices.length === 0 ? (
        <p className="rounded-xl border border-dashed border-[var(--epx-surface-raised)] p-8 text-center text-[var(--epx-text-muted)]">
          {t("Todavía no hay facturas.")}
        </p>
      ) : null}
      {pagination && (offset > 0 || pagination.hasMore) ? (
        <div className="mt-4 flex gap-2">
          <button className="epx-button" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - pagination.limit))} type="button">{t("Página anterior")}</button>
          <button className="epx-button" disabled={!pagination.hasMore} onClick={() => setOffset(offset + pagination.limit)} type="button">{t("Página siguiente")}</button>
        </div>
      ) : null}
    </section>
  );
};
