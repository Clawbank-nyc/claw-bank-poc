import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient };

function resolveDatabaseUrl() {
  const env = (process.env.DATABASE_ENV ?? "local").toLowerCase();
  if (env === "production") {
    return process.env.PROD_DATABASE_URL ?? process.env.DATABASE_URL ?? "";
  }
  return process.env.LOCAL_DATABASE_URL ?? process.env.DATABASE_URL ?? "";
}

const databaseUrl = resolveDatabaseUrl();

if (!databaseUrl || !databaseUrl.startsWith("postgresql://")) {
  throw new Error(
    "Missing valid database URL. Set DATABASE_ENV and the matching *_DATABASE_URL variable."
  );
}

export const prisma =
  globalForPrisma.prisma ||
  new PrismaClient({
    datasources: { db: { url: databaseUrl } },
    log:
      process.env.NODE_ENV === "development"
        ? ["query", "error", "warn"]
        : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
