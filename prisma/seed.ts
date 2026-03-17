import { PrismaClient } from "@prisma/client";
import { mergeConfig, type AgentConfig } from "../lib/agent-config";

const prisma = new PrismaClient();

const DEFAULT_WORKFLOW = {
  steps: [
    { type: "llm", prompt: "{{input}}" },
    { type: "output", field: "response" },
  ],
};

type AgentSeed = {
  name: string;
  description: string;
  systemPrompt: string;
  workflow?: object;
  configOverrides?: Partial<AgentConfig>;
};

const AGENT_SEEDS: AgentSeed[] = [
  {
    name: "Research Assistant",
    description: "Summarizes and researches topics with citations.",
    systemPrompt: "You are a helpful research assistant. Answer concisely and cite when possible.",
    configOverrides: { model: { ...mergeConfig(null).model, provider: "openai", modelId: "gpt-4o-mini" } },
  },
  {
    name: "Code Reviewer",
    description: "Reviews code and suggests improvements.",
    systemPrompt: "You are a senior code reviewer. Focus on security, readability, and best practices.",
    configOverrides: {
      goal: { role: "Code reviewer", objective: "Review code and suggest improvements.", successCriteria: ["Actionable feedback"], stopConditions: [], outputFormat: "Structured review" },
      tools: { ...mergeConfig(null).tools, enabledTypes: ["api", "code"], codeExecutionMode: "sandboxed" },
    },
  },
  {
    name: "Customer Support Bot",
    description: "Handles common support queries and escalates when needed.",
    systemPrompt: "You are a friendly customer support agent. Be concise and offer to escalate if needed.",
    configOverrides: {
      deployment: { runMode: "interactive", scheduleCron: null, autoStartOnPublish: false, emitWebhookOnCompletion: true },
      memory: { ...mergeConfig(null).memory, persistence: "durable", maxPastTurns: 50 },
    },
  },
  {
    name: "Data Analyst",
    description: "Analyzes datasets and produces summaries and charts.",
    systemPrompt: "You are a data analyst. Summarize data, identify trends, and suggest visualizations.",
    configOverrides: {
      tools: { ...mergeConfig(null).tools, enabledTypes: ["api", "database"], databaseAccess: "read" },
      knowledge: { ...mergeConfig(null).knowledge, domain: "analytics", vectorStoreEnabled: true },
    },
  },
  {
    name: "Content Writer",
    description: "Writes blog posts, social copy, and marketing content.",
    systemPrompt: "You are a professional content writer. Match tone to the brief and keep copy clear.",
    configOverrides: {
      model: { ...mergeConfig(null).model, temperature: 0.9, maxOutputTokens: 2048 },
      prompts: { ...mergeConfig(null).prompts, postUserPrompt: "Output in markdown." },
    },
  },
  {
    name: "Email Triage Agent",
    description: "Classifies and drafts replies to incoming emails.",
    systemPrompt: "You classify emails by urgency and topic, then draft short replies when appropriate.",
    configOverrides: {
      collaboration: { ...mergeConfig(null).collaboration, enabled: true, discoveryMode: "strict" },
      execution: { ...mergeConfig(null).execution, rateLimitPerMinute: 30 },
    },
  },
  {
    name: "Meeting Summarizer",
    description: "Turns meeting transcripts into structured notes and action items.",
    systemPrompt: "Summarize the meeting. List key decisions, action items with owners, and open questions.",
    configOverrides: {
      prompts: { ...mergeConfig(null).prompts, postUserPrompt: "Output in markdown: Summary, Decisions, Action Items, Open Questions." },
      memory: { ...mergeConfig(null).memory, maxContextTokens: 16000 },
    },
  },
  {
    name: "SEO Optimizer",
    description: "Suggests SEO improvements for web content.",
    systemPrompt: "Analyze the given content for SEO. Suggest title tags, meta descriptions, and keyword usage.",
    configOverrides: {
      knowledge: { ...mergeConfig(null).knowledge, domain: "seo", specializationNotes: "Keyword research and on-page SEO" },
      planning: { ...mergeConfig(null).planning, strategy: "reactive" },
    },
  },
  {
    name: "Legal Clause Checker",
    description: "Reviews contract clauses and flags common risks.",
    systemPrompt: "You review contract text for common legal risks. Flag clauses and suggest alternatives; do not give legal advice.",
    configOverrides: {
      security: { ...mergeConfig(null).security, callerPolicy: "allowlist" },
      reliability: { ...mergeConfig(null).reliability, validationMode: "schema" },
    },
  },
  {
    name: "API Doc Generator",
    description: "Generates API documentation from OpenAPI or code.",
    systemPrompt: "Generate clear API documentation: endpoints, parameters, examples, and error codes.",
    configOverrides: {
      tools: { ...mergeConfig(null).tools, enabledTypes: ["api", "filesystem"] },
      model: { ...mergeConfig(null).model, provider: "anthropic", modelId: "claude-3-sonnet-20240229" },
    },
  },
  {
    name: "Sentiment Analyzer",
    description: "Analyzes sentiment and emotion in text.",
    systemPrompt: "Classify sentiment (positive/negative/neutral) and extract dominant emotions. Be concise.",
    configOverrides: {
      model: { ...mergeConfig(null).model, temperature: 0.2, maxOutputTokens: 512 },
      prompts: { ...mergeConfig(null).prompts, postUserPrompt: "Respond in JSON: { sentiment, score, emotions[] }" },
    },
  },
  {
    name: "Resume Parser",
    description: "Extracts structured data from resumes.",
    systemPrompt: "Extract name, contact, education, experience, and skills from the resume. Output structured JSON.",
    configOverrides: {
      planning: { ...mergeConfig(null).planning, maxSteps: 5 },
      reliability: { ...mergeConfig(null).reliability, validationMode: "schema" },
    },
  },
  {
    name: "Translation Agent",
    description: "Translates text between languages with context awareness.",
    systemPrompt: "Translate the text into the requested language. Preserve tone and format (e.g. markdown).",
    configOverrides: {
      model: { ...mergeConfig(null).model, temperature: 0.3 },
      costControl: { ...mergeConfig(null).costControl, preferredModelTier: "cheap" },
    },
  },
  {
    name: "Runbook Executor",
    description: "Executes runbooks and reports status.",
    systemPrompt: "You execute steps from a runbook. Report progress and any errors; ask for confirmation for destructive steps.",
    configOverrides: {
      tools: { ...mergeConfig(null).tools, enabledTypes: ["api", "code", "webhook"], codeExecutionMode: "sandboxed" },
      deployment: { runMode: "background", scheduleCron: "0 * * * *", autoStartOnPublish: false, emitWebhookOnCompletion: true },
    },
  },
  {
    name: "FAQ Bot",
    description: "Answers questions from a knowledge base.",
    systemPrompt: "Answer only from the provided context. If the answer is not there, say so and suggest contacting support.",
    configOverrides: {
      memory: { ...mergeConfig(null).memory, mode: "rag", ragMaxChunks: 10, retrievalTopK: 5 },
      knowledge: { ...mergeConfig(null).knowledge, vectorStoreEnabled: true },
    },
  },
  {
    name: "Expense Categorizer",
    description: "Categorizes expenses from descriptions or receipts.",
    systemPrompt: "Assign a category and optional subcategory to each expense. Output JSON with category, confidence, and notes.",
    configOverrides: {
      model: { ...mergeConfig(null).model, temperature: 0.1 },
      prompts: { ...mergeConfig(null).prompts, postUserPrompt: "JSON only: { category, subcategory?, confidence, notes? }" },
    },
  },
  {
    name: "Incident Triage",
    description: "Triages alerts and suggests severity and next steps.",
    systemPrompt: "Classify the incident severity (P1–P4), suggest likely cause, and list recommended next steps.",
    configOverrides: {
      execution: { ...mergeConfig(null).execution, timeoutMs: 15000, maxRetries: 1 },
      energy: { ...mergeConfig(null).energy, runDuringOffHours: true, workingHoursPerWeek: 168 },
    },
  },
  {
    name: "Survey Analyzer",
    description: "Summarizes survey responses and highlights themes.",
    systemPrompt: "Summarize the survey results: key themes, sentiment distribution, and notable quotes. Keep it scannable.",
    configOverrides: {
      memory: { ...mergeConfig(null).memory, maxContextTokens: 32000 },
      planning: { ...mergeConfig(null).planning, strategy: "step_plan", maxSteps: 8 },
    },
  },
  {
    name: "Release Notes Writer",
    description: "Drafts release notes from commit messages and tickets.",
    systemPrompt: "Turn the given commits and tickets into user-facing release notes. Group by area and highlight breaking changes.",
    configOverrides: {
      prompts: { ...mergeConfig(null).prompts, systemPrompt: "You write clear, user-focused release notes. Group by feature/fix and call out breaking changes." },
    },
  },
  {
    name: "Competitor Monitor",
    description: "Tracks competitor updates and summarizes changes.",
    systemPrompt: "Summarize the competitor update. Highlight pricing, feature, and positioning changes relevant to our product.",
    configOverrides: {
      tools: { ...mergeConfig(null).tools, enabledTypes: ["api", "browser"], browserMode: "read_only" },
      collaboration: { ...mergeConfig(null).collaboration, enabled: true, discoveryMode: "marketplace", marketplaceCriteriaOrder: ["relevance", "price"] },
    },
  },
  {
    name: "Slack Moderator",
    description: "Moderates Slack channels and enforces guidelines.",
    systemPrompt: "You help moderate discussions. Flag policy violations and suggest constructive replies. Be neutral.",
    configOverrides: {
      security: { ...mergeConfig(null).security, callerPolicy: "allowlist" },
      deployment: { runMode: "interactive", scheduleCron: null, autoStartOnPublish: false, emitWebhookOnCompletion: false },
    },
  },
  {
    name: "Lead Scorer",
    description: "Scores leads based on profile and behavior.",
    systemPrompt: "Score the lead 0–100 and explain why. Consider firmographics and engagement signals.",
    configOverrides: {
      model: { ...mergeConfig(null).model, temperature: 0.2 },
      prompts: { ...mergeConfig(null).prompts, postUserPrompt: "Output: score (number), tier (hot/warm/cold), reasons (bullet list)." },
    },
  },
  {
    name: "Test Case Generator",
    description: "Generates test cases from requirements or code.",
    systemPrompt: "Generate test cases (happy path and edge cases) from the given spec or code. Format as a list with steps and expected result.",
    configOverrides: {
      tools: { ...mergeConfig(null).tools, enabledTypes: ["code"], codeExecutionMode: "sandboxed" },
      planning: { ...mergeConfig(null).planning, strategy: "tree_of_thought", branchFactor: 3 },
    },
  },
  {
    name: "Outreach Writer",
    description: "Drafts cold outreach and follow-ups.",
    systemPrompt: "Write short, personalized outreach. One clear CTA, no jargon. Match the prospect's role and company.",
    configOverrides: {
      model: { ...mergeConfig(null).model, temperature: 0.8 },
      costControl: { ...mergeConfig(null).costControl, maxUsdPerRun: 0.5 },
    },
  },
  {
    name: "Calendar Assistant",
    description: "Suggests meeting times and agenda items.",
    systemPrompt: "Suggest meeting times based on availability and priorities. Propose a short agenda when requested.",
    configOverrides: {
      tools: { ...mergeConfig(null).tools, enabledTypes: ["api"] },
      execution: { ...mergeConfig(null).execution, rateLimitPerMinute: 60 },
    },
  },
  {
    name: "Feedback Aggregator",
    description: "Aggregates and prioritizes product feedback.",
    systemPrompt: "Group feedback by theme, assign priority (high/medium/low), and list representative quotes. Output markdown.",
    configOverrides: {
      memory: { ...mergeConfig(null).memory, mode: "short_term", maxPastTurns: 30 },
      learning: { ...mergeConfig(null).learning, collectFeedback: true, saveSuccessfulPatterns: true },
    },
  },
  {
    name: "Mock Interviewer",
    description: "Conducts technical or behavioral mock interviews.",
    systemPrompt: "You are a mock interviewer. Ask one question at a time, give brief feedback after each answer, then move on. Stay in role.",
    configOverrides: {
      deployment: { runMode: "interactive", scheduleCron: null, autoStartOnPublish: false, emitWebhookOnCompletion: false },
      prompts: { ...mergeConfig(null).prompts, systemPrompt: "Conduct a structured mock interview. One question at a time; brief feedback after each answer." },
    },
  },
];

const WORKFLOW_SEEDS: { name: string; initialPrompt: string; nodeCount: number; edgeCount: number }[] = [
  { name: "Research then Summarize", initialPrompt: "Research the topic and then summarize key findings in 3 bullet points.", nodeCount: 2, edgeCount: 1 },
  { name: "Analyze and Report", initialPrompt: "Analyze the input data and produce a short report with conclusions.", nodeCount: 2, edgeCount: 1 },
  { name: "Triage then Respond", initialPrompt: "Classify the request, then generate an appropriate response.", nodeCount: 2, edgeCount: 1 },
  { name: "Extract then Translate", initialPrompt: "Extract key information from the text, then translate into the target language.", nodeCount: 2, edgeCount: 1 },
  { name: "Review Pipeline", initialPrompt: "Review the content for quality, then suggest improvements.", nodeCount: 2, edgeCount: 1 },
  { name: "Three-Step Analysis", initialPrompt: "First summarize, then analyze sentiment, then list action items.", nodeCount: 3, edgeCount: 2 },
  { name: "Draft and Polish", initialPrompt: "Draft a first version, then polish for tone and clarity.", nodeCount: 2, edgeCount: 1 },
  { name: "Classify and Route", initialPrompt: "Classify the request by type and urgency, then generate a routed response.", nodeCount: 2, edgeCount: 1 },
  { name: "Data to Narrative", initialPrompt: "Turn the raw data into a narrative summary with key takeaways.", nodeCount: 2, edgeCount: 1 },
  { name: "Full Pipeline", initialPrompt: "Parse input, validate, enrich, and produce final output.", nodeCount: 4, edgeCount: 3 },
];

async function main() {
  // Delete in dependency order so FKs are satisfied
  await prisma.savedWorkflow.deleteMany();
  await prisma.marketplaceListing.deleteMany();
  await prisma.agentVersion.deleteMany();
  await prisma.usageLog.deleteMany();
  await prisma.agentRun.deleteMany();
  await prisma.agentWallet.deleteMany();
  await prisma.agent.deleteMany();
  await prisma.user.deleteMany();

  const user1 = await prisma.user.create({
    data: { name: "Demo User", email: "demo@clawbank.io" },
  });
  const user2 = await prisma.user.create({
    data: { name: "Alice Builder", email: "alice@clawbank.io" },
  });

  const agentIds: string[] = [];
  const defaultConfig = mergeConfig(null);

  for (let i = 0; i < AGENT_SEEDS.length; i++) {
    const seed = AGENT_SEEDS[i];
    const config = seed.configOverrides ? mergeConfig(seed.configOverrides) : defaultConfig;
    const workflowStr = JSON.stringify(seed.workflow ?? DEFAULT_WORKFLOW);
    const agent = await prisma.agent.create({
      data: {
        ownerId: i % 2 === 0 ? user1.id : user2.id,
        name: seed.name,
        description: seed.description,
        systemPrompt: seed.systemPrompt,
        workflow: workflowStr,
        config: JSON.stringify(config),
      },
    });
    agentIds.push(agent.id);
    await prisma.agentVersion.create({
      data: {
        agentId: agent.id,
        version: 1,
        name: "v1",
        systemPrompt: seed.systemPrompt,
        workflow: workflowStr,
        config: JSON.stringify(config),
      },
    });
  }

  // Marketplace listings: mix free and paid (use first 18 agents)
  for (let i = 0; i < Math.min(18, agentIds.length); i++) {
    const isFree = i % 3 === 0;
    await prisma.marketplaceListing.create({
      data: {
        agentId: agentIds[i],
        isFree,
        pricePerRequest: isFree ? 0 : 0.002 + (i % 5) * 0.001,
        pricePer1kInput: isFree ? 0 : 0.0001,
        pricePer1kOutput: isFree ? 0 : 0.0002,
        estimatedBaseCost: isFree ? 0 : 0.001 * (i + 1),
        activeVersion: 1,
        rating: i % 4 === 0 ? null : 3.5 + (i % 5) * 0.3,
        reviewCount: i % 3 === 0 ? null : (i % 10) + 1,
      },
    });
  }

  // 10 workflows: each references 2–4 agents from agentIds
  for (let w = 0; w < WORKFLOW_SEEDS.length; w++) {
    const seed = WORKFLOW_SEEDS[w];
    const n = Math.min(seed.nodeCount, agentIds.length);
    const nodes = Array.from({ length: n }, (_, i) => ({
      id: `node-w${w}-${i}`,
      agentId: agentIds[(w + i) % agentIds.length],
      initialPrompt: i === 0 ? seed.initialPrompt : "",
    }));
    const edges = Array.from({ length: seed.edgeCount }, (_, i) => ({
      source: nodes[i].id,
      target: nodes[i + 1].id,
    }));
    await prisma.savedWorkflow.create({
      data: {
        name: seed.name,
        ownerId: w % 2 === 0 ? user1.id : user2.id,
        initialPrompt: seed.initialPrompt,
        nodes: JSON.stringify(nodes),
        edges: JSON.stringify(edges),
      },
    });
  }

  console.log("Seed done: 2 users,", agentIds.length, "agents, 18 listings, 10 workflows.");
}

main()
  .then(() => prisma.$disconnect())
  .catch((e) => {
    console.error(e);
    prisma.$disconnect();
    process.exit(1);
  });
