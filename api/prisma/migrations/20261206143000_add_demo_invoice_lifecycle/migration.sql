CREATE TYPE "DemoInvoiceState" AS ENUM ('DRAFT', 'ISSUED', 'PAID', 'CANCELLED');

ALTER TABLE "Invoice" ADD COLUMN "demoState" "DemoInvoiceState";

CREATE TABLE "DemoInvoiceNumberSequence" (
  "year" INTEGER NOT NULL,
  "lastSequence" INTEGER NOT NULL,
  CONSTRAINT "DemoInvoiceNumberSequence_pkey" PRIMARY KEY ("year")
);
