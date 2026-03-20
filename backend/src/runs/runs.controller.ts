import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { RunsService, type RunRecord } from './runs.service';

@Controller('runs')
export class RunsController {
  constructor(private readonly runsService: RunsService) {}

  @Post()
  async create(
    @Body()
    body: {
      organizationId: string;
      agentId: string;
      agentVersionId?: string;
      triggerType: string;
      input: { message: string; metadata?: Record<string, unknown> };
    },
  ) {
    return this.runsService.createRun(body);
  }

  @Get()
  async list(@Query('organizationId') organizationId: string, @Query('agentId') agentId?: string): Promise<RunRecord[]> {
    return this.runsService.listRuns(organizationId, agentId);
  }

  @Get(':id')
  async get(@Param('id') id: string): Promise<RunRecord> {
    return this.runsService.getRun(id);
  }

  @Post(':id/cancel')
  async cancel(@Param('id') id: string) {
    return this.runsService.cancelRun(id);
  }
}
