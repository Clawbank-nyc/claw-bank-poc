import { Prisma } from "@prisma/client";

/** True when the DB is behind `schema.prisma` (e.g. new columns not pushed). */
export function isPrismaSchemaDriftError(error: unknown): boolean {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2022") return true;
  }
  if (error instanceof Error) {
    return /does not exist in the current database/i.test(error.message);
  }
  return false;
}

export function schemaDriftResponse() {
  return Response.json(
    {
      error:
        "Database schema is out of date (missing wallet columns on User). Run from the project root: npx prisma db push",
    },
    { status: 503 }
  );
}
