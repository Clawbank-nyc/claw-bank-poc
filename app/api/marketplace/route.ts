import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET() {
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
}
