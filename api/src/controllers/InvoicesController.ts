import type { Request, Response } from "express";
import type { IssueDemoInvoiceUseCase } from "../application/use-cases/invoices/issueDemoInvoice.js";
import type { GetInvoiceUseCase } from "../application/use-cases/invoices/getInvoice.js";
import type { GetDemoInvoicePdfUseCase } from "../application/use-cases/invoices/getDemoInvoicePdf.js";
import type { ListInvoicesUseCase } from "../application/use-cases/invoices/listInvoices.js";
import type { PreviewInvoiceUseCase } from "../application/use-cases/invoices/previewInvoice.js";
import type { Invoice, InvoiceStatusChange } from "../domain/entities/Invoice.js";
import { invoiceStateChangeSchema, invoicePdfLanguageSchema, listInvoicesQuerySchema } from "../schemas/invoiceSchemas.js";
import { getRouteParam } from "./requestParsers.js";

const safePdfFileName = (number: string | null, id: string): string => {
  const base = number ?? `factura-${id}`;
  return `${base.replace(/[^A-Za-z0-9._-]+/g, "-")}.pdf`;
};

export class InvoicesController {
  public constructor(
    private readonly createInvoiceUseCase: Pick<IssueDemoInvoiceUseCase, "executeWithResult">,
    private readonly getInvoiceUseCase: GetInvoiceUseCase,
    private readonly listInvoicesUseCase: ListInvoicesUseCase,
    private readonly getInvoicePdfUseCase: GetDemoInvoicePdfUseCase,
    private readonly previewInvoiceUseCase: PreviewInvoiceUseCase,
    private readonly changeStatus: (id: string, status: InvoiceStatusChange) => Promise<Invoice>
  ) {}

  public create = async (request: Request, response: Response) => {
    const result = await this.createInvoiceUseCase.executeWithResult(
      request.body.deliveryNoteIds,
      request.body.previewToken,
      response.locals.authenticatedActor as string
    );
    response.status(result.created ? 201 : 200).json(result);
  };

  public preview = async (request: Request, response: Response) => {
    response.json(
      await this.previewInvoiceUseCase.execute(
        request.body.deliveryNoteIds,
        response.locals.authenticatedActor as string
      )
    );
  };

  public list = async (request: Request, response: Response) => {
    const filters = listInvoicesQuerySchema.parse(request.query);
    response.json(await this.listInvoicesUseCase.execute(filters));
  };

  public getById = async (request: Request, response: Response) => {
    const invoice = await this.getInvoiceUseCase.execute(getRouteParam(request.params.id));
    response.json({ invoice });
  };

  public pdf = async (request: Request, response: Response) => {
    const language = invoicePdfLanguageSchema.parse(request.query.language);
    const result = await this.getInvoicePdfUseCase.execute(getRouteParam(request.params.id), language);
    response
      .set({
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${safePdfFileName(result.invoice.number, result.invoice.id)}"`,
        "Cache-Control": "private, no-store",
        "Content-Length": result.pdf.length.toString()
      })
      .send(result.pdf);
  };

  public updateState = async (request: Request, response: Response) => {
    const { state } = invoiceStateChangeSchema.parse(request.body);
    const invoice = await this.changeStatus(getRouteParam(request.params.id), state);
    return response.json({ invoice });
  };
}
