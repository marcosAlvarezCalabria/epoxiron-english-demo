import { createHash } from "node:crypto";

export const buildInvoiceKey = (deliveryNoteIds: string[]) => {
  const sortedIds = [...deliveryNoteIds].sort();
  const idempotencyKey = createHash("sha256")
    .update(`invoice:v1:${sortedIds.join(",")}`)
    .digest("hex");

  return `demo-${idempotencyKey}`;
};
