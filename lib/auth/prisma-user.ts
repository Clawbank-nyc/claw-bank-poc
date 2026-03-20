import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/auth/supabase/server";
import { prisma } from "@/lib/db";
import type { Agent, User } from "@prisma/client";
import type { Prisma } from "@prisma/client";

export type PrismaSessionOk = { ok: true; prismaUser: User };
export type PrismaSessionErr = { ok: false; response: NextResponse };
export type PrismaSessionResult = PrismaSessionOk | PrismaSessionErr;

/** Resolve Supabase session to a Prisma `User` (create or link by `authSub` / email). */
export async function getPrismaUserFromSession(): Promise<PrismaSessionResult> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user?.email) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  const authSub = user.id;

  let prismaUser = await prisma.user.findFirst({ where: { authSub } });

  if (!prismaUser) {
    const byEmail = await prisma.user.findUnique({ where: { email: user.email } });
    if (byEmail) {
      prismaUser = await prisma.user.update({
        where: { id: byEmail.id },
        data: { authSub },
      });
    } else {
      const metaName = user.user_metadata?.full_name;
      const nameFromMeta =
        typeof metaName === "string" && metaName.trim() ? metaName.trim() : null;
      prismaUser = await prisma.user.create({
        data: {
          email: user.email,
          name: nameFromMeta ?? user.email.split("@")[0] ?? "User",
          authSub,
        },
      });
    }
  }

  return { ok: true, prismaUser };
}

export type AgentWithListing = Prisma.AgentGetPayload<{ include: { listing: true } }>;

/** Owner-only: agent must exist and belong to `ownerId`. */
export async function getAgentOwnedBy(
  agentId: string,
  ownerId: string
): Promise<
  | { ok: true; agent: Agent }
  | { ok: false; response: NextResponse }
> {
  const agent = await prisma.agent.findUnique({ where: { id: agentId } });
  if (!agent || agent.ownerId !== ownerId) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Not found" }, { status: 404 }),
    };
  }
  return { ok: true, agent };
}

export async function requireSessionAndOwnedAgent(
  agentId: string
): Promise<
  | { ok: true; prismaUser: User; agent: Agent }
  | { ok: false; response: NextResponse }
> {
  const session = await getPrismaUserFromSession();
  if (!session.ok) return session;
  const gate = await getAgentOwnedBy(agentId, session.prismaUser.id);
  if (!gate.ok) return gate;
  return { ok: true, prismaUser: session.prismaUser, agent: gate.agent };
}

/**
 * Owner sees full agent; others see it only if there is a marketplace listing (for "Use" from marketplace).
 */
export async function getAgentWithAccessForUser(
  agentId: string,
  prismaUserId: string
): Promise<
  | { ok: true; agent: AgentWithListing; access: "owner" | "marketplace" }
  | { ok: false; response: NextResponse }
> {
  const agent = await prisma.agent.findUnique({
    where: { id: agentId },
    include: { listing: true },
  });
  if (!agent) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Not found" }, { status: 404 }),
    };
  }
  if (agent.ownerId === prismaUserId) {
    return { ok: true, agent, access: "owner" };
  }
  if (agent.listing) {
    return { ok: true, agent, access: "marketplace" };
  }
  return {
    ok: false,
    response: NextResponse.json({ error: "Not found" }, { status: 404 }),
  };
}

/** Every id in `agentIds` must belong to `ownerId` (deduped). */
export async function ensureAllAgentsOwned(
  ownerId: string,
  agentIds: string[]
): Promise<{ ok: true } | { ok: false; response: NextResponse }> {
  const unique = Array.from(new Set(agentIds));
  if (unique.length === 0) return { ok: true };
  const count = await prisma.agent.count({
    where: { ownerId, id: { in: unique } },
  });
  if (count !== unique.length) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Invalid or unauthorized agent selection" },
        { status: 403 }
      ),
    };
  }
  return { ok: true };
}
