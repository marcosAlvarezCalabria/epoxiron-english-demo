import type {
  FiscalCustomerSnapshot,
  Invoice,
  InvoiceIssueResult,
  InvoiceLine,
  InvoiceStatus,
  InvoiceStatusChange
} from "../entities/Invoice.js";
import type { Money } from "../services/invoiceMoney.js";

export interface IssueInvoiceInput {
  deliveryNoteIds: string[];
  idempotencyKey: string;
  series: string;
  taxRate: string;
  expectedSnapshotHash: string;
}

export interface InvoicePreviewLine extends InvoiceLine {
  deliveryNoteId: string;
  deliveryNoteNumber: string;
}

export interface InvoicePreviewSnapshot {
  customer: FiscalCustomerSnapshot;
  deliveryNotes: Array<{ id: string; number: string; date: Date }>;
  lines: InvoicePreviewLine[];
  subtotal: Money;
  taxRate: string;
  taxAmount: Money;
  total: Money;
  series: string;
  snapshotHash: string;
}

export interface InvoiceFilters {
  customerId?: string;
  status?: InvoiceStatus;
  limit: number;
  offset: number;
}

export interface InvoiceRepository {
  preparePreview(deliveryNoteIds: string[], taxRate: string, series: string): Promise<InvoicePreviewSnapshot>;
  issue(input: IssueInvoiceInput): Promise<InvoiceIssueResult>;
  findById(id: string): Promise<Invoice | null>;
  findAll(filters: InvoiceFilters): Promise<Invoice[]>;
  count(filters: Omit<InvoiceFilters, "limit" | "offset">): Promise<number>;
  changeStatus(id: string, status: InvoiceStatusChange): Promise<Invoice>;
}
