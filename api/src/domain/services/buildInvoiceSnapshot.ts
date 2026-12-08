import { validateFiscalCustomer, type FiscalCustomerData } from "../entities/Customer.js";
import type { DeliveryNote, DeliveryNoteItem } from "../entities/DeliveryNote.js";
import { DomainException } from "../exceptions/DomainException.js";
import { buildInvoiceLineDescription } from "./deliveryNoteItemDescription.js";
import { calculateInvoiceAmounts, canonicalDecimal, moneyFromNumber, unitPriceFromSubtotal } from "./invoiceMoney.js";

type InvoiceSourceItem = Parameters<typeof buildInvoiceLineDescription>[1] & Pick<DeliveryNoteItem, "quantity" | "totalPrice">;

type InvoiceSourceNote = Pick<DeliveryNote, "id" | "number" | "date" | "customerId" | "status" | "totalAmount"> & {
  customer: FiscalCustomerData;
  items: InvoiceSourceItem[];
};

export const buildInvoiceSnapshot = (notes: InvoiceSourceNote[], sortedIds: string[], taxRate: string, series: string) => {
  if (notes.length !== sortedIds.length) throw new DomainException("Uno o más albaranes no existen", 422);
  const byId = new Map(notes.map((note) => [note.id, note]));
  const ordered = sortedIds.map((id) => byId.get(id)!);
  const customerId = ordered[0]!.customerId;
  if (ordered.some((note) => note.status === "INVOICED")) {
    throw new DomainException("Un albarán ya está reservado por otra factura", 409);
  }
  if (ordered.some((note) => note.customerId !== customerId || note.status !== "REVIEWED")) {
    throw new DomainException("Solo se pueden agrupar albaranes revisados del mismo cliente", 422);
  }
  if (ordered.some((note) => note.items.length === 0 || note.totalAmount < 0 ||
    note.items.some((item) => item.quantity <= 0 || item.totalPrice < 0))) {
    throw new DomainException("Los albaranes deben contener líneas con total no negativo", 422);
  }
  const customer = ordered[0]!.customer;
  const issues = validateFiscalCustomer(customer);
  if (issues.length) throw new DomainException(`Ficha fiscal incompleta: ${issues.join(",")}`, 422);
  let position = 0;
  const lines = ordered.flatMap((note) =>
    note.items.map((item) => {
      const subtotal = moneyFromNumber(item.totalPrice);
      const description = buildInvoiceLineDescription(note.number, item);
      if (!description) throw new DomainException("Una línea no tiene descripción comercial completa", 422);
      return {
        deliveryNoteId: note.id,
        deliveryNoteNumber: note.number,
        description,
        quantity: canonicalDecimal(item.quantity.toString(), 4),
        unitPrice: unitPriceFromSubtotal(subtotal, item.quantity),
        subtotal,
        taxRate: canonicalDecimal(taxRate, 2),
        position: position++
      };
    })
  );
  const amounts = calculateInvoiceAmounts(lines.map((line) => line.subtotal), taxRate);
  return {
    customer: {
      customerId,
      legalName: customer.legalName!,
      vat: customer.vat!,
      street: customer.fiscalStreet!,
      street2: customer.fiscalStreet2,
      city: customer.fiscalCity!,
      zip: customer.fiscalZip!,
      province: customer.fiscalProvince,
      countryCode: customer.fiscalCountryCode!,
      paymentTermCode: customer.paymentTermCode
    },
    deliveryNotes: ordered.map((note) => ({ id: note.id, number: note.number, date: note.date })),
    lines,
    ...amounts,
    taxRate: canonicalDecimal(taxRate, 2),
    series
  };
};
