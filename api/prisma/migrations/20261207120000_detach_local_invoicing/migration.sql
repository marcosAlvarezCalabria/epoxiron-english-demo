-- Local invoices no longer need a value in the retired integration's identifier.
-- Leave historical data and previously applied migrations intact.
ALTER TABLE "Invoice" ALTER COLUMN "remoteReference" DROP NOT NULL;
