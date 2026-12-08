import type { Invoice } from "../../../domain/entities/Invoice.js";
import { DomainException } from "../../../domain/exceptions/DomainException.js";
import type { InvoiceRepository } from "../../../domain/repositories/InvoiceRepository.js";

export class GetDemoInvoicePdfUseCase {
  public constructor(
    private readonly repository: Pick<InvoiceRepository, "findById">,
    private readonly renderPdf: (invoice: Invoice, language: "en" | "es") => Promise<Buffer>
  ) {}

  public async execute(id: string, language: "en" | "es" = "en") {
    const invoice = await this.repository.findById(id);
    if (!invoice) throw new DomainException("Factura no encontrada", 404);
    if (!invoice.number || !invoice.pdfAvailable) {
      throw new DomainException("El PDF de la factura todavía no está disponible", 409);
    }
    return { invoice, pdf: await this.renderPdf(invoice, language) };
  }
}
