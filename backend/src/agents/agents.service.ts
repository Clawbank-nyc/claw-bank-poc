import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { User } from '@prisma/client';
import { z } from 'zod';
import { PrismaService } from '../prisma/prisma.service';
import { VertexService } from '../vertex/vertex.service';
import { buildVertexAgentConfig } from './vertex-default-config';
import { buildVertexSystemInstruction } from './vertex-prompt';
import { createAgentWalletsBulk } from '../lib/wallets';

const createBodySchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  systemPrompt: z.string().min(1),
  workflow: z.string().optional(),
  config: z.record(z.unknown()).optional(),
  vertexModel: z.string().optional(),
});

const patchBodySchema = z.object({
  name: z.string().min(1).optional(),
  description: z.string().optional(),
  systemPrompt: z.string().optional(),
  workflow: z.string().optional(),
  config: z.record(z.unknown()).nullable().optional(),
});

const runBodySchema = z.object({
  message: z.string().optional(),
});

function parseConfigJson(raw: string | null): Record<string, unknown> {
  if (!raw) return {};
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return {};
  }
}

@Injectable()
export class AgentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly vertex: VertexService,
    private readonly config: ConfigService,
  ) {}

  async create(user: User, body: unknown) {
    const parsed = createBodySchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    const { name, description, systemPrompt, workflow: workflowIn, config: configObj, vertexModel } =
      parsed.data;

    const modelId = vertexModel ?? 'gemini-1.5-flash-002';
    const workflow =
      workflowIn ??
      JSON.stringify({ kind: 'vertex', model: modelId, runtime: 'vertex' });

    let configStr: string;
    if (configObj != null) {
      configStr = JSON.stringify(configObj);
    } else {
      configStr = JSON.stringify(buildVertexAgentConfig(modelId, systemPrompt));
    }

    const agent = await this.prisma.agent.create({
      data: {
        name,
        description: description ?? null,
        systemPrompt,
        workflow,
        config: configStr,
        ownerId: user.id,
      },
    });

    await this.prisma.agentVersion.create({
      data: {
        agentId: agent.id,
        version: 1,
        name: 'v1',
        systemPrompt,
        workflow,
        config: configStr,
      },
    });

    const cfg = parseConfigJson(configStr);
    const maxWallets = Math.max(
      1,
      Math.min(
        Number((cfg.wallet as { maxWalletsAllowed?: number } | undefined)?.maxWalletsAllowed ?? 1),
        20,
      ),
    );
    const wallets = await createAgentWalletsBulk(this.prisma, agent.id, maxWallets);
    if (wallets.length > 0) {
      const firstId = wallets[0].id;
      const nextCfg = {
        ...cfg,
        wallet: {
          ...(typeof cfg.wallet === 'object' && cfg.wallet ? cfg.wallet : {}),
          primaryWalletId: firstId,
          revenueSplit: [{ walletId: firstId, percentage: 100 }],
          expenseWalletOrder: wallets.map((w) => w.id),
        },
      };
      await this.prisma.agent.update({
        where: { id: agent.id },
        data: { config: JSON.stringify(nextCfg) },
      });
    }

    return this.prisma.agent.findUnique({
      where: { id: agent.id },
      include: { listing: true, owner: { select: { name: true, email: true } } },
    });
  }

  async listForUser(user: User) {
    return this.prisma.agent.findMany({
      where: { ownerId: user.id },
      include: { listing: true, owner: { select: { name: true, email: true } } },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async getForUser(agentId: string, user: User) {
    const agent = await this.prisma.agent.findUnique({
      where: { id: agentId },
      include: { listing: true },
    });
    if (!agent) throw new NotFoundException();

    if (agent.ownerId === user.id) {
      return this.prisma.agent.findUnique({
        where: { id: agentId },
        include: {
          listing: true,
          versions: { orderBy: { version: 'desc' } },
          owner: { select: { name: true, email: true } },
        },
      });
    }

    if (agent.listing) {
      return {
        id: agent.id,
        name: agent.name,
        description: agent.description,
        listing: agent.listing
          ? {
              id: agent.listing.id,
              isFree: agent.listing.isFree,
              pricePerRequest: agent.listing.pricePerRequest,
              pricePer1kInput: agent.listing.pricePer1kInput,
              pricePer1kOutput: agent.listing.pricePer1kOutput,
              estimatedBaseCost: agent.listing.estimatedBaseCost,
              activeVersion: agent.listing.activeVersion,
            }
          : null,
      };
    }

    throw new NotFoundException();
  }

  async updateForUser(agentId: string, user: User, body: unknown) {
    const gate = await this.ensureOwner(agentId, user.id);
    const parsed = patchBodySchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    const { config: configObj, ...rest } = parsed.data;
    return this.prisma.agent.update({
      where: { id: gate.id },
      data: {
        ...rest,
        ...(configObj !== undefined && {
          config: configObj == null ? null : JSON.stringify(configObj),
        }),
      },
    });
  }

  async deleteForUser(agentId: string, user: User) {
    await this.ensureOwner(agentId, user.id);
    await this.prisma.agent.delete({ where: { id: agentId } });
    return { ok: true };
  }

  async runVertex(agentId: string, user: User, body: unknown) {
    const parsed = runBodySchema.safeParse(body ?? {});
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }

    const agent = await this.ensureRunAccess(agentId, user.id);

    const cfg = parseConfigJson(agent.config);
    const model = cfg.model as
      | {
          provider?: string;
          modelId?: string;
          temperature?: number;
          maxOutputTokens?: number;
          topP?: number;
          topK?: number;
        }
      | undefined;
    const modelId = (model?.modelId ?? 'gemini-1.5-flash-002').trim() || 'gemini-1.5-flash-002';
    const provider = model?.provider ?? 'vertex';

    if (provider !== 'vertex') {
      throw new BadRequestException(
        'This agent is not configured for Vertex AI. Set provider to "vertex" in the model step.',
      );
    }

    const projectId = this.vertex.getProjectId();
    const localDb =
      this.config.get<string>('DATABASE_ENV')?.trim().toLowerCase() === 'local';
    if (!projectId && !localDb) {
      throw new BadRequestException(
        'Vertex AI requires GOOGLE_CLOUD_PROJECT (or GCP_PROJECT). Set it in your environment to your GCP project id.',
      );
    }

    const triggerMessage =
      parsed.data.message?.trim() ||
      'Carry out your assigned role. Report briefly what you are doing.';

    const run = await this.prisma.agentRun.create({
      data: {
        agentId,
        status: 'running',
        triggerMessage,
        logs: JSON.stringify([]),
        currentStep: 'Calling Vertex AI…',
      },
    });

    type LogEntry = { at: string; message: string; cost?: number; kind?: string };
    const logs: LogEntry[] = [];

    const push = async (entry: LogEntry, extra: Record<string, unknown> = {}) => {
      logs.push(entry);
      await this.prisma.agentRun.update({
        where: { id: run.id },
        data: {
          logs: JSON.stringify(logs),
          ...extra,
        },
      });
    };

    try {
      await push(
        {
          at: new Date().toISOString(),
          message: `Started Vertex run for "${agent.name}" with model ${modelId}.`,
          kind: 'info',
        },
        { currentStep: 'Vertex generateContent' },
      );

      const systemInstruction = buildVertexSystemInstruction(cfg, agent);

      if (!projectId) {
        const text =
          `[Local dev] Vertex was not called — GOOGLE_CLOUD_PROJECT is unset. ` +
          `Add it to .env to run against Gemini.\n\n` +
          `— User message —\n${triggerMessage}\n\n` +
          `— System instruction (preview) —\n${systemInstruction.slice(0, 1200)}${
            systemInstruction.length > 1200 ? '…' : ''
          }`;

        await push(
          {
            at: new Date().toISOString(),
            message: text,
            kind: 'model_output',
          },
          { currentStep: 'Saving logs' },
        );

        await push(
          {
            at: new Date().toISOString(),
            message: 'Local mock: skipped Vertex (no GCP project id).',
            kind: 'vertex_raw',
          },
          {
            currentStep: null,
            status: 'completed',
            completedAt: new Date(),
          },
        );

        return {
          runId: run.id,
          response: text,
          inputTokens: 0,
          outputTokens: 0,
        };
      }

      const { text, raw } = await this.vertex.generate({
        modelId,
        systemInstruction,
        userMessage: triggerMessage,
        generationConfig: {
          temperature: model?.temperature,
          maxOutputTokens: model?.maxOutputTokens,
          topP: model?.topP,
          topK: model?.topK,
        },
      });

      const um = (raw as { usageMetadata?: Record<string, unknown> }).usageMetadata;
      const inputTokens = Number(
        um?.promptTokenCount ?? um?.prompt_token_count ?? 0,
      );
      const outputTokens = Number(
        um?.candidatesTokenCount ?? um?.candidates_token_count ?? 0,
      );

      await push(
        {
          at: new Date().toISOString(),
          message: text || '(empty model output)',
          kind: 'model_output',
        },
        { currentStep: 'Saving logs' },
      );

      await push(
        {
          at: new Date().toISOString(),
          message: `Vertex metadata: ${JSON.stringify(raw).slice(0, 12_000)}`,
          kind: 'vertex_raw',
        },
        {
          currentStep: null,
          status: 'completed',
          completedAt: new Date(),
        },
      );

      return {
        runId: run.id,
        response: text,
        inputTokens: Number.isFinite(inputTokens) ? inputTokens : 0,
        outputTokens: Number.isFinite(outputTokens) ? outputTokens : 0,
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Vertex run failed';
      logs.push({
        at: new Date().toISOString(),
        message: `Error: ${message}`,
        kind: 'error',
      });
      await this.prisma.agentRun.update({
        where: { id: run.id },
        data: {
          logs: JSON.stringify(logs),
          status: 'failed',
          completedAt: new Date(),
          error: message,
          currentStep: null,
        },
      });
      throw new BadRequestException(message);
    }
  }

  /** Owner or published marketplace agent (same as in-app "Use"). */
  private async ensureRunAccess(agentId: string, userId: string) {
    const agent = await this.prisma.agent.findUnique({
      where: { id: agentId },
      include: { listing: true },
    });
    if (!agent) throw new NotFoundException();
    if (agent.ownerId === userId) return agent;
    if (agent.listing) return agent;
    throw new ForbiddenException();
  }

  private async ensureOwner(agentId: string, ownerId: string) {
    const agent = await this.prisma.agent.findUnique({ where: { id: agentId } });
    if (!agent || agent.ownerId !== ownerId) {
      throw new ForbiddenException();
    }
    return agent;
  }
}
