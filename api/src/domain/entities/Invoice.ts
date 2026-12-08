import type { Money } from "../services/invoiceMoney.js";

export type InvoiceStatus = "DRAFT" | "ISSUED" | "PAID" | "CANCELLED";
export type InvoiceStatusChange = Extract<InvoiceStatus, "PAID" | "CANCELLED">;

export interface FiscalCustomerSnapshot {
  customerId: string;
  legalName: string;
  vat: string;
  street: string;
  street2: string | null;
  city: string;
  zip: string;
  province: string | null;
  countryCode: string;
  paymentTermCode: string | null;
}

export interface InvoiceLine {
  id?: string;
  description: string;
  quantity: string;
  unitPrice: string;
  subtotal: Money;
  taxRate: string;
  position: number;
}

export interface Invoice {
  id: string;
  idempotencyKey: string;
  series: string | null;
  number: string | null;
  customer: FiscalCustomerSnapshot;
  subtotal: Money;
  taxRate: string;
  taxAmount: Money;
  total: Money;
  status: InvoiceStatus;
  pdfAvailable: boolean;
  lines: InvoiceLine[];
  deliveryNoteIds: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface InvoiceIssueResult {
  invoice: Invoice;
  created: boolean;
}
