import { apiBlob, apiClient } from "@/infrastructure/api/apiClient";
import type { Invoice, InvoiceListResponse, InvoicePreviewResponse } from "./invoiceTypes";

export const listInvoices = async (offset = 0): Promise<InvoiceListResponse> =>
  apiClient<InvoiceListResponse>(`/api/invoices?offset=${offset}`);

export const previewInvoice = async (deliveryNoteIds: string[]) =>
  apiClient<InvoicePreviewResponse>("/api/invoices/preview", {
    method: "POST",
    body: JSON.stringify({ deliveryNoteIds })
  });

export const createInvoice = async ({
  deliveryNoteIds,
  previewToken
}: {
  deliveryNoteIds: string[];
  previewToken: string;
}) =>
  apiClient<{ invoice: Invoice; created: boolean }>("/api/invoices", {
    method: "POST",
    body: JSON.stringify({ deliveryNoteIds, confirmed: true, previewToken })
  });

export const updateInvoiceState = async ({ id, state }: { id: string; state: "PAID" | "CANCELLED" }) =>
  apiClient<{ invoice: Invoice }>(`/api/invoices/${id}/state`, {
    method: "PATCH",
    body: JSON.stringify({ state, confirmed: true })
  });

export const downloadInvoicePdf = async (invoice: Invoice, language: "en" | "es"): Promise<void> => {
  const blob = await apiBlob(`/api/invoices/${invoice.id}/pdf?language=${language}`);
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${invoice.number ?? `invoice-${invoice.id}`}-${language}.pdf`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
};
