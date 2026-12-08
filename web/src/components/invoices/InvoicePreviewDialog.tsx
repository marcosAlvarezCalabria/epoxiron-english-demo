import { useI18n } from "@/i18n/LanguageProvider";
import { useDialogFocus } from "@/lib/useDialogFocus";
import { XMarkIcon } from "@heroicons/react/24/outline";
import { useState } from "react";
import type { InvoicePreviewResponse } from "@/features/invoices/invoiceTypes";

interface Props {
  data: InvoicePreviewResponse;
  error: string | null;
  errorStatus?: number;
  isSubmitting: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export const InvoicePreviewDialog = ({ data, error, errorStatus, isSubmitting, onClose, onConfirm }: Props) => {
  const { t, count, formatCurrency: money, formatDate, formatNumber, localizeError } = useI18n();
  const formatTax = (value: string) => formatNumber(Number(value) / 100, { style: "percent", maximumFractionDigits: 2 });
  const unitPrice = (value: string) => formatNumber(Number(value), { style: "currency", currency: "EUR", maximumFractionDigits: 4 });
  const [reviewed, setReviewed] = useState(false);
  const panelRef = useDialogFocus<HTMLElement>(true, onClose, !isSubmitting);
  const { preview } = data;

  return (
    <div className="fixed inset-0 z-[70] epx-overlay p-0  sm:p-6" role="presentation">
      <section
        aria-labelledby="invoice-preview-title"
        aria-modal="true"
        className="mx-auto flex h-full max-w-5xl flex-col overflow-hidden bg-white text-[var(--epx-text)] shadow-[var(--epx-floating-shadow)] sm:rounded-xl"
        ref={panelRef}
        role="dialog"
        tabIndex={-1}
      >
        <header className="flex items-start justify-between gap-4 border-b border-[var(--epx-surface-raised)] p-4 sm:p-6">
          <div>
            <h2 className="text-xl font-bold" id="invoice-preview-title">{t("Revisión de la factura")}</h2>
            <p className="epx-status epx-status-pending mt-2">{t("Borrador de revisión — todavía no emitida")}</p>
            <p className="mt-2 text-sm text-[var(--epx-text-muted)]">{t("Factura ficticia con impuesto ilustrativo. No tiene validez fiscal.")}</p>
          </div>
          <button aria-label={t("Cerrar revisión")} className="epx-button" disabled={isSubmitting} onClick={onClose} type="button">
            <XMarkIcon className="h-6 w-6" />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="grid gap-4 border-b border-[var(--epx-surface-raised)] pb-5 sm:grid-cols-2">
            <div><p className="text-xs uppercase text-[var(--epx-text-muted)]">{t("Emisor")}</p><p className="mt-1 font-semibold">{preview.issuer.legalName}</p><p className="text-sm text-[var(--epx-text-muted)]">{preview.issuer.vat} · {preview.issuer.street}, {preview.issuer.zip} {preview.issuer.city}</p></div>
            <div><p className="text-xs uppercase text-[var(--epx-text-muted)]">{t("Cliente")}</p><p className="mt-1 font-semibold">{preview.customer.legalName}</p><p className="text-sm text-[var(--epx-text-muted)]">{preview.customer.vat} · {preview.customer.street}, {preview.customer.zip} {preview.customer.city}</p></div>
          </div>
          <div className="mt-5 grid gap-2 text-sm text-[var(--epx-text-muted)] sm:grid-cols-2">
            <p>{t("Fecha prevista:")} {formatDate(preview.issueDate)}</p>
            <p>{t("Serie prevista:")} {preview.series}</p>
            <p>{t("Condición de pago:")} {preview.customer.paymentTermCode ?? t("No configurada")}</p>
            <p>{count(preview.deliveryNoteCount, "1 albarán", "{count} albaranes")} · {count(preview.lineCount, "1 línea", "{count} líneas")}</p>
          </div>
          <p className="mt-3 text-sm text-[var(--epx-text-muted)]">{t("Albaranes:")} {preview.deliveryNotes.map((note) => note.number).join(", ")}</p>
          {preview.warnings.map((warning) => <p className="mt-2 border border-[var(--epx-accent-line)] bg-[var(--epx-accent-soft)] p-3 text-sm text-[var(--epx-accent-strong)]" key={warning}>{warning}</p>)}
          <div className="mt-4 overflow-x-auto" role="region" aria-label={t("Líneas de factura")} tabIndex={0}>
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="border-b border-[var(--epx-surface-raised)] text-xs uppercase text-[var(--epx-text-muted)]">
                <tr>
                  <th scope="col" className="p-2">{t("Albarán")}</th>
                  <th scope="col" className="p-2">{t("Descripción")}</th>
                  <th scope="col" className="p-2 text-right">{t("Cantidad")}</th>
                  <th scope="col" className="p-2 text-right">{t("Precio")}</th>
                  <th scope="col" className="p-2 text-right">{t("Base")}</th>
                </tr>
              </thead>
              <tbody>{preview.lines.map((line) => (
                <tr className="border-b border-[var(--epx-surface-raised)]" key={`${line.deliveryNoteId}-${line.position}`}>
                  <td className="p-2">{line.deliveryNoteNumber}</td>
                  <td className="p-2">{line.description}</td>
                  <td className="p-2 text-right">{formatNumber(Number(line.quantity), { maximumFractionDigits: 4 })}</td>
                  <td className="p-2 text-right">{unitPrice(line.unitPrice)}</td>
                  <td className="p-2 text-right">{money(line.subtotal)}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          <div className="ml-auto mt-6 max-w-sm space-y-2 border-t border-[var(--epx-surface-raised)] pt-4 text-sm">
            <div className="flex justify-between"><span>{t("Base imponible")}</span><span>{money(preview.subtotal)}</span></div>
            <div className="flex justify-between"><span>{t("Impuesto ilustrativo de {rate}", { rate: formatTax(preview.taxRate) })}</span><span>{money(preview.taxAmount)}</span></div>
            <div className="flex justify-between text-lg font-bold"><span>{t("Total")}</span><span>{money(preview.total)}</span></div>
          </div>
          <p className="mt-6 rounded-lg border border-[var(--epx-accent-line)] bg-[var(--epx-accent-soft)] p-3 text-sm text-[var(--epx-accent-strong)]">{t("Al emitir, los albaranes quedarán facturados y bloqueados.")}</p>
        </div>
        <footer className="border-t border-[var(--epx-surface-raised)] p-4 sm:p-6">
          <label className="flex items-start gap-3 text-sm text-[var(--epx-text)]">
            <input checked={reviewed} disabled={isSubmitting} onChange={(event) => setReviewed(event.target.checked)} type="checkbox" />
            {t("He revisado cliente, albaranes, líneas e importes y confirmo que son correctos.")}
          </label>
          {error ? <p className="mt-3 text-sm text-[var(--epx-danger)]" role="alert">{localizeError(error, errorStatus)}</p> : null}
          <div className="mt-4 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button className="epx-button" disabled={isSubmitting} onClick={onClose} type="button">{t("Cancelar")}</button>
            <button className="epx-button epx-button-primary" disabled={!reviewed || isSubmitting} onClick={onConfirm} type="button">{isSubmitting ? t("Emitiendo…") : t("Emitir factura")}</button>
          </div>
        </footer>
      </section>
    </div>
  );
};
