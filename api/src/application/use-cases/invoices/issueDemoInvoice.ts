import type { InvoiceRepository } from "../../../domain/repositories/InvoiceRepository.js";
import { demoInvoiceTerms } from "../../../domain/services/demoInvoicing.js";
import { buildInvoiceKey } from "./invoiceKeys.js";
import type { PreviewInvoiceUseCase } from "./previewInvoice.js";

export class IssueDemoInvoiceUseCase {
  public constructor(
    private readonly repository: Pick<InvoiceRepository, "issue">,
    private readonly preview: Pick<PreviewInvoiceUseCase, "verify">
  ) {}

  public async executeWithResult(deliveryNoteIds: string[], previewToken: string, requester: string) {
    const expectedSnapshotHash = this.preview.verify(previewToken, deliveryNoteIds, requester);
    return this.repository.issue({
      deliveryNoteIds,
      expectedSnapshotHash,
      idempotencyKey: buildInvoiceKey(deliveryNoteIds),
      series: demoInvoiceTerms.series,
      taxRate: demoInvoiceTerms.taxRate
    });
  }
}
