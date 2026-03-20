import { Injectable } from '@nestjs/common';
import { parseAgentSpec, type AgentSpec } from '../lib/agent-spec/schema';

/** In-memory store for starter; replace with Prisma in production */
const agents = new Map<string, { id: string; organizationId: string; name: string; description?: string; currentVersionId: string; versions: Array<{ id: string; version: number; specJson: string }> }>();

@Injectable()
export class AgentsService {
  create(organizationId: string, name: string, description?: string, spec?: unknown) {
    const parsed = spec != null ? parseAgentSpec(spec) : null;
    if (parsed && !parsed.success) {
      throw new Error(`Invalid AgentSpec: ${JSON.stringify(parsed.error.errors)}`);
    }
    const id = `agent_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    const versionId = `ver_${id}_1`;
    const version = 1;
    const specJson = parsed?.success ? JSON.stringify(parsed.data) : JSON.stringify({ version: '1.0', agentName: name, model: { provider: 'openai', modelName: 'gpt-4o' } });
    const record = {
      id,
      organizationId,
      name,
      description,
      currentVersionId: versionId,
      versions: [{ id: versionId, version, specJson }],
    };
    agents.set(id, record);
    return { id, versionId, version, spec: parsed?.success ? parsed.data : null };
  }

  update(id: string, body: { name?: string; description?: string; spec?: unknown }) {
    const record = agents.get(id);
    if (!record) throw new Error('Agent not found');
    if (body.name != null) record.name = body.name;
    if (body.description != null) record.description = body.description;
    if (body.spec != null) {
      const parsed = parseAgentSpec(body.spec);
      if (!parsed.success) throw new Error(`Invalid AgentSpec: ${JSON.stringify(parsed.error.errors)}`);
      const version = record.versions.length + 1;
      const versionId = `ver_${id}_${version}`;
      record.versions.push({ id: versionId, version, specJson: JSON.stringify(parsed.data) });
      record.currentVersionId = versionId;
      return { id, versionId, version, spec: parsed.data };
    }
    return { id };
  }

  list(organizationId: string) {
    return Array.from(agents.values()).filter((a) => a.organizationId === organizationId).map((a) => ({ id: a.id, name: a.name, description: a.description }));
  }

  get(id: string) {
    const record = agents.get(id);
    if (!record) throw new Error('Agent not found');
    const current = record.versions.find((v) => v.id === record.currentVersionId);
    return {
      id: record.id,
      name: record.name,
      description: record.description,
      currentVersionId: record.currentVersionId,
      currentSpec: current ? (JSON.parse(current.specJson) as AgentSpec) : null,
    };
  }

  createVersion(id: string, spec: unknown, updateNotes?: string) {
    const record = agents.get(id);
    if (!record) throw new Error('Agent not found');
    const parsed = parseAgentSpec(spec);
    if (!parsed.success) throw new Error(`Invalid AgentSpec: ${JSON.stringify(parsed.error.errors)}`);
    const version = record.versions.length + 1;
    const versionId = `ver_${id}_${version}`;
    record.versions.push({ id: versionId, version, specJson: JSON.stringify(parsed.data) });
    record.currentVersionId = versionId;
    return { id, versionId, version, spec: parsed.data, updateNotes };
  }

  validateSpec(spec: unknown) {
    const parsed = parseAgentSpec(spec);
    return { valid: parsed.success, errors: parsed.success ? null : parsed.error.errors };
  }
}
