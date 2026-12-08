import { z } from "zod";

export const invoiceStatusSchema = z.enum(["DRAFT", "ISSUED", "PAID", "CANCELLED"]);

export const createInvoiceSchema = z
  .object({
    deliveryNoteIds: z.array(z.string().uuid()).min(1).max(100),
    confirmed: z.literal(true),
    previewToken: z.string().min(64).max(4096)
  })
  .strict()
  .refine((value) => new Set(value.deliveryNoteIds).size === value.deliveryNoteIds.length, {
    message: "No se permiten albaranes duplicados",
    path: ["deliveryNoteIds"]
  });

export const previewInvoiceSchema = z
  .object({
    deliveryNoteIds: z.array(z.string().uuid()).min(1).max(100)
  })
  .strict()
  .refine((value) => new Set(value.deliveryNoteIds).size === value.deliveryNoteIds.length, {
    message: "No se permiten albaranes duplicados",
    path: ["deliveryNoteIds"]
  });

export const listInvoicesQuerySchema = z.object({
  customerId: z.string().uuid().optional(),
  status: invoiceStatusSchema.optional(),
  limit: z.coerce.number().int().positive().max(100).default(25),
  offset: z.coerce.number().int().nonnegative().default(0)
});

export const invoiceStateChangeSchema = z.object({
  state: z.enum(["PAID", "CANCELLED"]),
  confirmed: z.literal(true)
}).strict();

export const invoicePdfLanguageSchema = z.enum(["en", "es"]).default("en");
