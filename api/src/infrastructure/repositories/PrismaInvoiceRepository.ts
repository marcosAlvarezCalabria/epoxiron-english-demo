import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import type { Invoice, InvoiceStatusChange } from "../../domain/entities/Invoice.js";
import { DomainException } from "../../domain/exceptions/DomainException.js";
import type {
  InvoiceFilters,
  InvoiceRepository,
  IssueInvoiceInput
} from "../../domain/repositories/InvoiceRepository.js";
import { buildInvoiceSnapshot } from "../../domain/services/buildInvoiceSnapshot.js";
import { prisma } from "../prisma/client.js";

const invoiceInclude = {
  lines: { orderBy: { position: "asc" as const } },
  deliveryNotes: true
};

type InvoiceRecord = Prisma.InvoiceGetPayload<{ include: typeof invoiceInclude }>;

const toDomain = (record: InvoiceRecord): Invoice | null => record.status ? ({
  id: record.id,
  idempotencyKey: record.idempotencyKey,
  series: record.series,
  number: record.number,
  customer: {
    customerId: record.customerId,
    legalName: record.customerLegalName,
    vat: record.customerVat,
    street: record.customerFiscalStreet,
    street2: record.customerFiscalStreet2,
    city: record.customerFiscalCity,
    zip: record.customerFiscalZip,
    province: record.customerProvince,
    countryCode: record.customerCountryCode,
    paymentTermCode: record.paymentTermCode
  },
  subtotal: record.subtotal.toFixed(2),
  taxRate: record.taxRate.toFixed(2),
  taxAmount: record.taxAmount.toFixed(2),
  total: record.total.toFixed(2),
  status: record.status,
  pdfAvailable: record.pdfAvailable,
  lines: record.lines.map((line) => ({
    id: line.id,
    description: line.description,
    quantity: line.quantity.toFixed(4),
    unitPrice: line.unitPrice.toFixed(4),
    subtotal: line.subtotal.toFixed(2),
    taxRate: line.taxRate.toFixed(2),
    position: line.position
  })),
  deliveryNoteIds: record.deliveryNotes.map((entry) => entry.deliveryNoteId).sort(),
  createdAt: record.createdAt,
  updatedAt: record.updatedAt
}) : null;

export class PrismaInvoiceRepository implements InvoiceRepository {
  public preparePreview(deliveryNoteIds: string[], taxRate: string, series: string) {
    return this.buildSnapshot(prisma, deliveryNoteIds, taxRate, series);
  }

  private async buildSnapshot(
    database: Prisma.TransactionClient,
    deliveryNoteIds: string[],
    taxRate: string,
    series: string
  ) {
    const sortedIds = [...deliveryNoteIds].sort();
    if (sortedIds.length < 1 || sortedIds.length > 100 || new Set(sortedIds).size !== sortedIds.length) {
      throw new DomainException("La factura debe incluir entre 1 y 100 albaranes sin duplicados", 422);
    }
    const notes = await database.deliveryNote.findMany({
      where: { id: { in: sortedIds } },
      include: { items: { orderBy: { id: "asc" } }, customer: true }
    });
    const snapshot = buildInvoiceSnapshot(notes, sortedIds, taxRate, series);
    return {
      ...snapshot,
      snapshotHash: createHash("sha256").update(JSON.stringify(snapshot)).digest("hex")
    };
  }

  public async issue(input: IssueInvoiceInput) {
    const issuedAt = new Date();
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.issueInTransaction(input, issuedAt);
      } catch (error: unknown) {
        if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2034") throw error;
        if (attempt === 3) throw new DomainException("La factura está en proceso; vuelve a intentarlo", 409);
      }
    }
  }

  private async findByIdempotencyKey(key: string, database: Prisma.TransactionClient) {
    const record = await database.invoice.findUnique({
      where: { idempotencyKey: key },
      include: invoiceInclude
    });
    return record ? toDomain(record) : null;
  }

  private async issueInTransaction(input: IssueInvoiceInput, issuedAt: Date) {
    const ids = [...input.deliveryNoteIds].sort();
    try {
      return await prisma.$transaction(async (transaction) => {
        const existing = await this.findByIdempotencyKey(input.idempotencyKey, transaction);
        if (existing) return { invoice: existing, created: false };

        const snapshot = await this.buildSnapshot(transaction, ids, input.taxRate, input.series);
        if (snapshot.snapshotHash !== input.expectedSnapshotHash) {
          throw new DomainException("Los albaranes han cambiado; revisa de nuevo la factura", 409);
        }

        const year = issuedAt.getUTCFullYear();
        const sequence = await transaction.invoiceNumberSequence.upsert({
          where: { year },
          create: { year, lastSequence: 1 },
          update: { lastSequence: { increment: 1 } }
        });
        const customer = snapshot.customer;
        const lines = snapshot.lines.map(({ deliveryNoteId: _id, deliveryNoteNumber: _number, ...line }) => line);
        const created = await transaction.invoice.create({
          data: {
            idempotencyKey: input.idempotencyKey,
            series: snapshot.series,
            customerId: customer.customerId,
            customerLegalName: customer.legalName,
            customerVat: customer.vat,
            customerFiscalStreet: customer.street,
            customerFiscalStreet2: customer.street2,
            customerFiscalCity: customer.city,
            customerFiscalZip: customer.zip,
            customerProvince: customer.province,
            customerCountryCode: customer.countryCode,
            paymentTermCode: customer.paymentTermCode,
            subtotal: snapshot.subtotal,
            taxRate: snapshot.taxRate,
            taxAmount: snapshot.taxAmount,
            total: snapshot.total,
            status: "ISSUED",
            number: `${snapshot.series}-${year}-${String(sequence.lastSequence).padStart(4, "0")}`,
            pdfAvailable: true,
            createdAt: issuedAt,
            lines: { create: lines },
            deliveryNotes: { create: ids.map((deliveryNoteId) => ({ deliveryNoteId })) }
          },
          include: invoiceInclude
        });
        const updated = await transaction.deliveryNote.updateMany({
          where: { id: { in: ids }, status: "REVIEWED" },
          data: { status: "INVOICED" }
        });
        if (updated.count !== ids.length) {
          throw new DomainException("Los albaranes han cambiado; revisa de nuevo la factura", 409);
        }
        const invoice = toDomain(created);
        if (!invoice) throw new Error("Missing status on issued invoice");
        return { invoice, created: true };
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error: unknown) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        const existing = await this.findByIdempotencyKey(input.idempotencyKey, prisma);
        if (existing) return { invoice: existing, created: false };
        throw new DomainException("Un albarán ya está reservado por otra factura", 409);
      }
      throw error;
    }
  }

  public async changeStatus(id: string, status: InvoiceStatusChange) {
    const updated = await prisma.invoice.updateMany({
      where: { id, status: "ISSUED" },
      data: { status }
    });
    const invoice = await this.findById(id);
    if (!invoice) throw new DomainException("Factura no encontrada", 404);
    if (updated.count === 0 && invoice.status !== status) {
      throw new DomainException("La factura ya no está emitida", 409);
    }
    return invoice;
  }

  public async findById(id: string) {
    const record = await prisma.invoice.findUnique({ where: { id, status: { not: null } }, include: invoiceInclude });
    return record ? toDomain(record) : null;
  }

  public async findAll(filters: InvoiceFilters) {
    const records = await prisma.invoice.findMany({
      where: { customerId: filters.customerId, status: filters.status ?? { not: null } },
      take: filters.limit,
      skip: filters.offset,
      include: invoiceInclude,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }]
    });
    return records.map(toDomain).filter((invoice) => invoice !== null);
  }

  public count(filters: Omit<InvoiceFilters, "limit" | "offset">) {
    return prisma.invoice.count({
      where: { customerId: filters.customerId, status: filters.status ?? { not: null } }
    });
  }
}
