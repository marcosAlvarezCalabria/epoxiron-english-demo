import type { Prisma } from "@prisma/client";
import { demoDatabaseName } from "../src/config/demoIsolation.js";

export class DemoDatabaseMismatchError extends Error {
  constructor() {
    super("The connected PostgreSQL database, role or schema is not the expected demo target.");
  }
}

export const assertDemoDatabase = async (client: Pick<Prisma.TransactionClient, "$queryRaw">) => {
  const [target] = await client.$queryRaw<Array<{ database: string; role: string; schema: string }>>`
    SELECT current_database() AS database, session_user AS role, current_schema() AS schema
  `;
  if (target?.database !== demoDatabaseName || target.role !== demoDatabaseName || target.schema !== "public") {
    throw new DemoDatabaseMismatchError();
  }
};
