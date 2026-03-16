import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { z } from "zod";

const createBody = z.object({
  name: z.string().min(1),
  email: z.string().email(),
});

export async function GET() {
  const users = await prisma.user.findMany({
    select: { id: true, name: true, email: true, createdAt: true },
  });
  return NextResponse.json(users);
}

export async function POST(req: NextRequest) {
  const parsed = createBody.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }
  const user = await prisma.user.upsert({
    where: { email: parsed.data.email },
    update: { name: parsed.data.name },
    create: parsed.data,
  });
  return NextResponse.json(user);
}
