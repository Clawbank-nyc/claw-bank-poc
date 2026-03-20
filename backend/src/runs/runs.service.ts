import { Injectable } from '@nestjs/common';

export interface RunRecord {
  id: string;
  organizationId: string;
  agentId: string;
  agentVersionId: string;
  triggerId?: string;
  status: string;
  correlationId: string;
  inputSummary?: string;
  resultSummary?: string;
  errorMessage?: string;
  startedAt: string;
  completedAt?: string;
  totalCostCents: number;
}

const runs = new Map<string, RunRecord>();

@Injectable()
export class RunsService {
  createRun(body: {
    organizationId: string;
    agentId: string;
    agentVersionId?: string;
    triggerType: string;
    input: { message: string; metadata?: Record<string, unknown> };
  }) {
    const id = `run_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    const correlationId = `corr_${id}`;
    const record: RunRecord = {
      id,
      organizationId: body.organizationId,
      agentId: body.agentId,
      agentVersionId: body.agentVersionId ?? '',
      status: 'pending',
      correlationId,
      inputSummary: body.input.message.slice(0, 200),
      startedAt: new Date().toISOString(),
      totalCostCents: 0,
    };
    runs.set(id, record);
    // In production: enqueue job for run worker
    return { id, correlationId, status: 'pending' };
  }

  listRuns(organizationId: string, agentId?: string) {
    const list = Array.from(runs.values()).filter((r) => r.organizationId === organizationId && (!agentId || r.agentId === agentId));
    return list.sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime());
  }

  getRun(id: string) {
    const r = runs.get(id);
    if (!r) throw new Error('Run not found');
    return r;
  }

  cancelRun(id: string) {
    const r = runs.get(id);
    if (!r) throw new Error('Run not found');
    if (r.status !== 'running' && r.status !== 'pending') throw new Error('Run cannot be cancelled');
    r.status = 'cancelled';
    r.completedAt = new Date().toISOString();
    return { id, status: r.status };
  }
}
