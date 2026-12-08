import { Document, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { createElement as element } from "react";
import type { InvoiceStatus, Invoice } from "../../domain/entities/Invoice.js";
import { demoInvoiceTerms } from "../../domain/services/demoInvoicing.js";

const translations = {
  en: {
    invoice: "Invoice", notice: "Fictional demo document. Not valid for accounting or tax purposes.",
    issuer: "Issuer", customer: "Customer", date: "Issue date", taxId: "Fictional tax ID",
    description: "Delivery note and description", quantity: "Qty", unitPrice: "Unit price",
    subtotal: "Subtotal", tax: "Illustrative tax", total: "Total",
    states: { DRAFT: "Draft", ISSUED: "Issued", PAID: "Paid", CANCELLED: "Cancelled" }
  },
  es: {
    invoice: "Factura", notice: "Documento ficticio de demostración. Sin validez contable ni fiscal.",
    issuer: "Emisor", customer: "Cliente", date: "Fecha de emisión", taxId: "Identificador fiscal ficticio",
    description: "Albarán y descripción", quantity: "Cant.", unitPrice: "Precio unitario",
    subtotal: "Base imponible", tax: "Impuesto ilustrativo", total: "Total",
    states: { DRAFT: "Borrador", ISSUED: "Emitida", PAID: "Pagada", CANCELLED: "Anulada" }
  }
} satisfies Record<"en" | "es", { states: Record<InvoiceStatus, string> } & Record<string, unknown>>;

const styles = StyleSheet.create({
  page: { padding: 38, fontFamily: "Helvetica", fontSize: 10, lineHeight: 1.4, color: "#173441" },
  title: { fontSize: 24, fontFamily: "Helvetica-Bold", marginBottom: 8 },
  notice: { backgroundColor: "#fbf0d7", padding: 8, marginBottom: 14 },
  contacts: { flexDirection: "row", marginTop: 16, marginBottom: 22 },
  contact: { width: "50%", paddingRight: 12 },
  strong: { fontFamily: "Helvetica-Bold" },
  row: { flexDirection: "row", borderBottomWidth: 0.6, borderBottomColor: "#cad7df", paddingVertical: 6 },
  tableHead: { backgroundColor: "#edf3f6", fontFamily: "Helvetica-Bold" },
  description: { width: "56%", paddingRight: 8 },
  quantity: { width: "10%", textAlign: "right" },
  amount: { width: "17%", textAlign: "right" },
  totals: { marginTop: 14, alignSelf: "flex-end", width: "52%" },
  totalRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 3 },
  pageNumber: { position: "absolute", bottom: 20, right: 38, color: "#4a626f", fontSize: 9 }
});

export const renderDemoInvoicePdf = (invoice: Invoice, language: "en" | "es") => {
  const copy = translations[language];
  const locale = language === "en" ? "en-IE" : "es-ES";
  const currency = new Intl.NumberFormat(locale, { style: "currency", currency: "EUR", maximumFractionDigits: 2 });
  const unitCurrency = new Intl.NumberFormat(locale, { style: "currency", currency: "EUR", maximumFractionDigits: 4 });
  const numeric = new Intl.NumberFormat(locale, { maximumFractionDigits: 4 });
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC" });
  const money = (value: string) => currency.format(Number(value));
  const { issuer } = demoInvoiceTerms;
  const { customer } = invoice;
  const title = `${copy.invoice} ${invoice.number ?? ""}`;

  const rows = invoice.lines.map((line) => element(View, { key: line.position, style: styles.row, wrap: false },
    element(Text, { style: styles.description }, line.description),
    element(Text, { style: styles.quantity }, numeric.format(Number(line.quantity))),
    element(Text, { style: styles.amount }, unitCurrency.format(Number(line.unitPrice))),
    element(Text, { style: styles.amount }, money(line.subtotal))
  ));
  const totals = [
    [copy.subtotal, money(invoice.subtotal)],
    [`${copy.tax} (${numeric.format(Number(invoice.taxRate))}%)`, money(invoice.taxAmount)],
    [copy.total, money(invoice.total)]
  ].map(([label, amount]) => element(View, { key: label, style: styles.totalRow },
    element(Text, { style: label === copy.total ? styles.strong : {} }, label),
    element(Text, { style: label === copy.total ? styles.strong : {} }, amount)
  ));
  const document = element(Document, { title, subject: copy.notice, language },
    element(Page, { size: "A4", style: styles.page },
      element(Text, { style: styles.title }, title),
      element(Text, { style: styles.notice }, copy.notice),
      element(Text, {}, `${copy.date}: ${date.format(invoice.createdAt)} · ${copy.states[invoice.status]}`),
      element(View, { style: styles.contacts, wrap: false },
        element(View, { style: styles.contact },
          element(Text, { style: styles.strong }, copy.issuer),
          element(Text, {}, issuer.legalName),
          element(Text, {}, issuer.street),
          element(Text, {}, `${issuer.city} · ${issuer.zip} · ${issuer.countryCode}`),
          element(Text, {}, `${copy.taxId}: ${issuer.vat}`)
        ),
        element(View, { style: styles.contact },
          element(Text, { style: styles.strong }, copy.customer),
          element(Text, {}, customer.legalName),
          element(Text, {}, [customer.street, customer.street2].filter(Boolean).join(" · ")),
          element(Text, {}, [customer.city, customer.zip, customer.province, customer.countryCode].filter(Boolean).join(" · ")),
          element(Text, {}, `${copy.taxId}: ${customer.vat}`)
        )
      ),
      element(View, { style: [styles.row, styles.tableHead], minPresenceAhead: 32 },
        element(Text, { style: styles.description }, copy.description),
        element(Text, { style: styles.quantity }, copy.quantity),
        element(Text, { style: styles.amount }, copy.unitPrice),
        element(Text, { style: styles.amount }, copy.subtotal)
      ),
      ...rows,
      element(View, { style: styles.totals, wrap: false }, ...totals),
      element(Text, { style: styles.pageNumber, fixed: true, render: ({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}` })
    )
  );
  return renderToBuffer(document);
};
