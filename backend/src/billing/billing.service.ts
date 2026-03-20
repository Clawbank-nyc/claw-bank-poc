import { Injectable } from '@nestjs/common';

const events: Array<{ organizationId: string; agentRunId?: string; eventType: string; totalCents: number; createdAt: string }> = [];

@Injectable()
export class BillingService {
  getEvents(organizationId: string, opts: { runId?: string; from?: string; to?: string }) {
    let list = events.filter((e) => e.organizationId === organizationId);
    if (opts.runId) list = list.filter((e) => e.agentRunId === opts.runId);
    if (opts.from) list = list.filter((e) => e.createdAt >= opts.from!);
    if (opts.to) list = list.filter((e) => e.createdAt <= opts.to!);
    return list;
  }

  getUsage(organizationId: string, periodStart: string, periodEnd: string) {
    const list = events.filter(
      (e) => e.organizationId === organizationId && e.createdAt >= periodStart && e.createdAt <= periodEnd,
    );
    const byDimension = list.reduce((acc, e) => {
      acc[e.eventType] = (acc[e.eventType] ?? 0) + e.totalCents;
      return acc;
    }, {} as Record<string, number>);
    return { periodStart, periodEnd, byDimension, totalCents: list.reduce((s, e) => s + e.totalCents, 0) };
  }

  getSummary(organizationId: string) {
    const list = events.filter((e) => e.organizationId === organizationId);
    return { totalCents: list.reduce((s, e) => s + e.totalCents, 0), eventCount: list.length };
  }
}
