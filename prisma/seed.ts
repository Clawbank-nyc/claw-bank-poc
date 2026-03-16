import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const user = await prisma.user.upsert({
    where: { email: "demo@clawbank.io" },
    update: {},
    create: {
      name: "Demo User",
      email: "demo@clawbank.io",
    },
  });

  const agent = await prisma.agent.upsert({
    where: { id: "demo-agent-1" },
    update: {},
    create: {
      id: "demo-agent-1",
      ownerId: user.id,
      name: "Research Assistant",
      description: "Summarizes and researches topics.",
      systemPrompt:
        "You are a helpful research assistant. Answer concisely and cite when possible.",
      workflow: JSON.stringify({
        steps: [
          { type: "llm", prompt: "{{input}}" },
          { type: "output", field: "response" },
        ],
      }),
    },
  });

  await prisma.agentVersion.upsert({
    where: { agentId_version: { agentId: agent.id, version: 1 } },
    update: {},
    create: {
      agentId: agent.id,
      version: 1,
      name: "v1",
      systemPrompt: agent.systemPrompt,
      workflow: agent.workflow,
    },
  });

  await prisma.marketplaceListing.upsert({
    where: { agentId: agent.id },
    update: {},
    create: {
      agentId: agent.id,
      isFree: true,
      pricePerRequest: 0,
      pricePer1kInput: 0,
      pricePer1kOutput: 0,
      activeVersion: 1,
    },
  });

  console.log("Seed done:", { user: user.email, agent: agent.name });
}

main()
  .then(() => prisma.$disconnect())
  .catch((e) => {
    console.error(e);
    prisma.$disconnect();
    process.exit(1);
  });
