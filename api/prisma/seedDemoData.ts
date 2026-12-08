import type { Prisma, PrismaClient } from "@prisma/client";
import { buildDemoDeliveryNotes, demoCustomers } from "./demoFixtures.js";
import { assertDemoDatabase } from "./assertDemoDatabase.js";

const insertFixtures = async (transaction: Prisma.TransactionClient, date: Date) => {
  let customersCreated = 0;
  let notesCreated = 0;
  let notesRefreshed = 0;
  for (const { specialPieces, ...customer } of demoCustomers) {
    const { count } = await transaction.customer.createMany({ data: customer, skipDuplicates: true });
    if (count === 0) continue;
    await transaction.specialPiece.createMany({
      data: specialPieces.map((piece) => ({ ...piece, customerId: customer.id }))
    });
    customersCreated += count;
  }
  const customers = await transaction.customer.findMany({
    where: { id: { in: demoCustomers.map((customer) => customer.id) } },
    include: { specialPieces: true }
  });
  const customersById = new Map(customers.map((customer) => [customer.id, customer]));
  for (const { items, ...note } of buildDemoDeliveryNotes(date, customersById)) {
    const { count } = await transaction.deliveryNote.createMany({
      data: { ...note, createdAt: date, updatedAt: date },
      skipDuplicates: true
    });
    if (count > 0) {
      await transaction.deliveryNoteItem.createMany({
        data: items.map((item) => ({ ...item, deliveryNoteId: note.id }))
      });
      notesCreated += count;
      continue;
    }

    const existing = await transaction.deliveryNote.findUnique({
      where: { id: note.id },
      select: { date: true, createdAt: true, updatedAt: true }
    });
    if (!existing || existing.date.getTime() === note.date.getTime() ||
      existing.updatedAt.getTime() !== existing.createdAt.getTime()) continue;

    // Keep an untouched example current without marking it as edited by an operator.
    const refreshed = await transaction.deliveryNote.updateMany({
      where: {
        id: note.id,
        number: note.number,
        customerId: note.customerId,
        status: note.status,
        notes: note.notes,
        updatedAt: existing.updatedAt,
        invoices: { none: {} }
      },
      data: { date: note.date, updatedAt: existing.updatedAt }
    });
    notesRefreshed += refreshed.count;
  }
  return { customersCreated, notesCreated, notesRefreshed };
};

export const seedDemoData = (prisma: Pick<PrismaClient, "$transaction">, date = new Date()) =>
  prisma.$transaction(async (transaction) => {
    await assertDemoDatabase(transaction);
    return insertFixtures(transaction, date);
  });

export const resetDemoData = (prisma: Pick<PrismaClient, "$transaction">, date = new Date()) =>
  prisma.$transaction(async (transaction) => {
    await assertDemoDatabase(transaction);
    await transaction.$executeRaw`
      TRUNCATE TABLE
        "InvoiceDeliveryNote", "InvoiceLine", "Invoice", "DemoInvoiceNumberSequence", "DailyDeliveryNotesReportUpload",
        "DeliveryNoteItem", "DeliveryNote", "DeliveryNoteNumberSequence",
        "SpecialPiece", "Customer"
      RESTART IDENTITY
    `;
    return insertFixtures(transaction, date);
  });
