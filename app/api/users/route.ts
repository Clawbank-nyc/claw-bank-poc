import { NextRequest, NextResponse } from "next/server";
import { getPrismaUserFromSession } from "@/lib/auth/prisma-user";

/** Current signed-in user only (no directory listing). */
export async function GET() {
  const session = await getPrismaUserFromSession();
  if (!session.ok) return session.response;
  const u = session.prismaUser;
  return NextResponse.json([
    { id: u.id, name: u.name, email: u.email, createdAt: u.createdAt },
  ]);
}

export async function POST(_req: NextRequest) {
  return NextResponse.json(
    { error: "Users are created automatically when you sign in." },
    { status: 403 }
  );
}
