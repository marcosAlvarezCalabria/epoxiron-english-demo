import { describe, expect, it, vi } from "vitest";
import { IssueDemoInvoiceUseCase } from "../src/application/use-cases/invoices/issueDemoInvoice.js";
import { DomainException } from "../src/domain/exceptions/DomainException.js";
import type { IssueInvoiceInput } from "../src/domain/repositories/InvoiceRepository.js";

describe("demo invoice issuance", () => {
  const buildUseCase = () => {
    const unsuccessfulWrite = new Error("test write");
    const issue = vi.fn(async (_input: IssueInvoiceInput) => { throw unsuccessfulWrite; });
    const verify = vi.fn(() => "confirmed-snapshot");
    return { issue, verify, unsuccessfulWrite, useCase: new IssueDemoInvoiceUseCase({ issue }, { verify }) };
  };

  it("verifies the requester and snapshot before attempting any write", async () => {
    const { issue, verify, useCase } = buildUseCase();
    verify.mockImplementationOnce(() => { throw new DomainException("Invalid preview", 409); });
    await expect(useCase.executeWithResult(["note-1"], "invalid-preview", "operator")).rejects.toMatchObject({ statusCode: 409 });
    expect(verify).toHaveBeenCalledWith("invalid-preview", ["note-1"], "operator");
    expect(issue).not.toHaveBeenCalled();
  });

  it("uses the same demo keys for the same selection regardless of order", async () => {
    const { issue, unsuccessfulWrite, useCase } = buildUseCase();
    await expect(useCase.executeWithResult(["b", "a"], "preview", "operator")).rejects.toBe(unsuccessfulWrite);
    await expect(useCase.executeWithResult(["a", "b"], "preview", "operator")).rejects.toBe(unsuccessfulWrite);
    const [first, second] = issue.mock.calls.map(([input]) => input);
    expect(first).toMatchObject({ series: "DEMO-INV", taxRate: "20.00", expectedSnapshotHash: "confirmed-snapshot" });
    expect(first.idempotencyKey).toMatch(/^demo-/);
    expect(first.idempotencyKey).toBe(second.idempotencyKey);
  });
});
