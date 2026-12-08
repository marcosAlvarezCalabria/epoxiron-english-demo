import type { Prisma, PrismaClient } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import { buildDemoDeliveryNotes, demoCustomers } from "../prisma/demoFixtures.js";
import { seedDemoData } from "../prisma/seedDemoData.js";
import type { Customer } from "../src/domain/entities/Customer.js";

describe("fictional demo fixtures", () => {
  const referenceDate = new Date(2026, 11, 6, 9);

  it("uses fictional contacts, stable identifiers and linked records", () => {
    const notes = buildDemoDeliveryNotes(referenceDate);
    const customerIds = new Set(demoCustomers.map((customer) => customer.id));
    expect(demoCustomers).toHaveLength(6);
    expect(customerIds.size).toBe(demoCustomers.length);
    expect(notes).toHaveLength(11);
    expect(new Set(notes.map((note) => note.id)).size).toBe(notes.length);
    expect(new Set(notes.map((note) => note.number)).size).toBe(notes.length);
    expect(new Set(notes.map((note) => note.customerId))).toEqual(customerIds);
    for (const customer of demoCustomers) {
      expect(customer.email).toMatch(/\.example\.invalid$/);
      expect(customer.vat).toMatch(/^DEMO-NOT-A-VAT-ID-/);
      expect(customer.name).toMatch(/\(Demo\)$/);
    }
    for (const note of notes) {
      expect(customerIds.has(note.customerId)).toBe(true);
      expect(note.notes).toMatch(/^Fictional/);
    }
    expect(buildDemoDeliveryNotes(referenceDate)).toEqual(notes);
  });

  it("covers the draft, pending and reviewed states with prices calculated by the API", () => {
    const notes = buildDemoDeliveryNotes(referenceDate);
    expect(notes.filter((note) => note.status === "DRAFT")).toHaveLength(2);
    expect(notes.filter((note) => note.status === "PENDING")).toHaveLength(3);
    expect(notes.filter((note) => note.status === "REVIEWED")).toHaveLength(6);
    expect(notes.map((note) => note.totalAmount)).toEqual([
      64.8, 39, 80.55, 77, 84.6, 35.1, 51.4, 170.16, 107, 102.48, 68.8
    ]);

    const [first, second] = notes.filter((note) => ["DEMO-004", "DEMO-005"].includes(note.number));
    expect(first.customerId).toBe(second.customerId);
    expect([first.status, second.status]).toEqual(["REVIEWED", "REVIEWED"]);
    expect(first.date.getDate()).toBe(6);
    expect(second.date.getDate()).toBe(6);
  });

  it("does not duplicate records and only refreshes dates on untouched examples", async () => {
    const storedCustomers = new Set<string>();
    type StoredNote = Prisma.DeliveryNoteCreateManyInput & { date: Date; createdAt: Date; updatedAt: Date };
    const storedNotes = new Map<string, StoredNote>();
    const insertOnce = (key: string, records: Set<string>) => {
      if (records.has(key)) return { count: 0 };
      records.add(key);
      return { count: 1 };
    };
    const customers: Customer[] = demoCustomers.map((customer) => ({
      ...customer,
      active: true,
      phone: null,
      fiscalStreet2: null,
      fiscalProvince: null,
      paymentTermCode: null,
      grosorPrecio: null,
      specialPieces: [...customer.specialPieces],
      createdAt: referenceDate,
      updatedAt: referenceDate
    }));
    customers[0] = { ...customers[0], pricePerLinearMeter: 10 };
    const createPieces = vi.fn();
    const createItems = vi.fn();
    const createNote = vi.fn(({ data }: { data: StoredNote }) => {
      if (storedNotes.has(data.id!)) return { count: 0 };
      storedNotes.set(data.id!, { ...data });
      return { count: 1 };
    });
    const transaction = {
      $queryRaw: vi.fn().mockResolvedValue([{ database: "epoxiron_demo", role: "epoxiron_demo", schema: "public" }]),
      customer: {
        createMany: ({ data }: { data: Prisma.CustomerCreateManyInput }) => insertOnce(data.id!, storedCustomers),
        findMany: vi.fn().mockResolvedValue(customers)
      },
      specialPiece: { createMany: createPieces },
      deliveryNote: {
        createMany: createNote,
        findUnique: ({ where }: { where: { id: string } }) => storedNotes.get(where.id),
        updateMany: ({ where, data }: { where: { id: string }; data: Pick<StoredNote, "date" | "updatedAt"> }) => {
          Object.assign(storedNotes.get(where.id)!, data);
          return { count: 1 };
        }
      },
      deliveryNoteItem: { createMany: createItems }
    };
    const prisma = {
      $transaction: (callback: (client: typeof transaction) => unknown) => callback(transaction)
    } as unknown as Pick<PrismaClient, "$transaction">;

    expect(await seedDemoData(prisma, referenceDate)).toEqual({ customersCreated: 6, notesCreated: 11, notesRefreshed: 0 });
    expect(await seedDemoData(prisma, referenceDate)).toEqual({ customersCreated: 0, notesCreated: 0, notesRefreshed: 0 });
    const edited = [...storedNotes.values()].find((note) => note.number === "DEMO-006")!;
    edited.updatedAt = new Date(referenceDate.getTime() + 1000);
    const alreadyInvoiced = [...storedNotes.values()].find((note) => note.number === "DEMO-005")!;
    alreadyInvoiced.status = "INVOICED";
    alreadyInvoiced.updatedAt = new Date(referenceDate.getTime() + 2000);
    expect(await seedDemoData(prisma, new Date(2026, 11, 7))).toEqual({ customersCreated: 0, notesCreated: 0, notesRefreshed: 9 });
    expect(edited.date.getDate()).toBe(6);
    expect(alreadyInvoiced.date.getDate()).toBe(6);
    expect([...storedNotes.values()].find((note) => note.number === "DEMO-004")?.date.getDate()).toBe(7);
    expect(createPieces).toHaveBeenCalledTimes(6);
    expect(createItems).toHaveBeenCalledTimes(11);
    const note = createNote.mock.calls.find(([{ data }]) => data.number === "DEMO-004")?.[0].data;
    expect(note?.totalAmount).toBe(145);
  });
});
