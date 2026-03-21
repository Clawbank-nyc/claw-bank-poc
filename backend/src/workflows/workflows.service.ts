import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { User } from '@prisma/client';
import { z } from 'zod';
import { PrismaService } from '../prisma/prisma.service';

const nodeSchema = z.object({
  id: z.string(),
  agentId: z.string(),
  initialPrompt: z.string().optional(),
});

const edgeSchema = z.object({
  source: z.string(),
  target: z.string(),
});

const createSchema = z.object({
  name: z.string().min(1),
  initialPrompt: z.string(),
  nodes: z.array(nodeSchema),
  edges: z.array(edgeSchema),
});

const updateSchema = z.object({
  name: z.string().min(1).optional(),
  initialPrompt: z.string().optional(),
  nodes: z.array(nodeSchema).optional(),
  edges: z.array(edgeSchema).optional(),
});

@Injectable()
export class WorkflowsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(user: User) {
    return this.prisma.savedWorkflow.findMany({
      where: { ownerId: user.id },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async create(user: User, body: unknown) {
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    const { name, initialPrompt, nodes, edges } = parsed.data;
    return this.prisma.savedWorkflow.create({
      data: {
        name,
        ownerId: user.id,
        initialPrompt,
        nodes: JSON.stringify(nodes),
        edges: JSON.stringify(edges),
      },
    });
  }

  async get(id: string, user: User) {
    const row = await this.prisma.savedWorkflow.findUnique({ where: { id } });
    if (!row || row.ownerId !== user.id) {
      throw new NotFoundException();
    }
    return row;
  }

  async update(id: string, user: User, body: unknown) {
    const row = await this.prisma.savedWorkflow.findUnique({ where: { id } });
    if (!row || row.ownerId !== user.id) {
      throw new NotFoundException();
    }
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    const b = parsed.data;
    return this.prisma.savedWorkflow.update({
      where: { id },
      data: {
        name: b.name,
        initialPrompt: b.initialPrompt,
        nodes: b.nodes ? JSON.stringify(b.nodes) : undefined,
        edges: b.edges ? JSON.stringify(b.edges) : undefined,
      },
    });
  }

  async remove(id: string, user: User) {
    const existing = await this.prisma.savedWorkflow.findUnique({ where: { id } });
    if (!existing || existing.ownerId !== user.id) {
      throw new NotFoundException();
    }
    await this.prisma.savedWorkflow.delete({ where: { id } });
    return { ok: true };
  }
}
