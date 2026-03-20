import { Injectable } from '@nestjs/common';

const triggers = new Map<string, { id: string; agentId: string; type: string; configJson: string; isEnabled: boolean }>();

@Injectable()
export class TriggersService {
  create(agentId: string, body: { type: string; config: Record<string, unknown>; isEnabled?: boolean }) {
    const id = `tr_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    triggers.set(id, {
      id,
      agentId,
      type: body.type,
      configJson: JSON.stringify(body.config ?? {}),
      isEnabled: body.isEnabled ?? true,
    });
    return { id, agentId, type: body.type, config: body.config, isEnabled: body.isEnabled ?? true };
  }

  list(agentId: string) {
    return Array.from(triggers.values()).filter((t) => t.agentId === agentId);
  }

  update(id: string, body: { type?: string; config?: Record<string, unknown>; isEnabled?: boolean }) {
    const t = triggers.get(id);
    if (!t) throw new Error('Trigger not found');
    if (body.type != null) t.type = body.type;
    if (body.config != null) t.configJson = JSON.stringify(body.config);
    if (body.isEnabled != null) t.isEnabled = body.isEnabled;
    return { id, type: t.type, config: JSON.parse(t.configJson), isEnabled: t.isEnabled };
  }

  delete(id: string) {
    if (!triggers.has(id)) throw new Error('Trigger not found');
    triggers.delete(id);
    return { deleted: id };
  }
}
