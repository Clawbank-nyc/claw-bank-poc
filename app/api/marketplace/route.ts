import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";

/** Avoid DB access during `next build` static analysis / export. */
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const listings = await prisma.marketplaceListing.findMany({
      include: {
        agent: {
          select: {
            id: true,
            name: true,
            description: true,
            owner: { select: { name: true } },
          },
        },
      },
      orderBy: { publishedAt: "desc" },
    });
    return NextResponse.json(listings);
  } catch (e) {
    console.error("[GET /api/marketplace]", e);

    if (e instanceof Prisma.PrismaClientKnownRequestError) {
      if (e.code === "P2021") {
        return NextResponse.json(
          {
            error:
              'Table missing — apply the schema with `npm run db:push` (set DATABASE_URL or LOCAL_DATABASE_URL + DATABASE_ENV in `.env`; see `.env.example`).',
            code: e.code,
          },
          { status: 503 }
        );
      }
    }

    if (e instanceof Prisma.PrismaClientInitializationError) {
      return NextResponse.json(
        {
          error:
            "Cannot reach the database. Check DATABASE_URL / LOCAL_DATABASE_URL in `.env` and that Postgres is running.",
          code: e.errorCode ?? "P1000",
        },
        { status: 503 }
      );
    }

    const message = e instanceof Error ? e.message : "Marketplace query failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
