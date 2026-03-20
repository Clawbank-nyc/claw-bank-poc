import { Body, Controller, Delete, Get, Param, Post, Put } from '@nestjs/common';
import { TriggersService } from './triggers.service';

@Controller('agents/:agentId/triggers')
export class TriggersController {
  constructor(private readonly triggersService: TriggersService) {}

  @Post()
  async create(
    @Param('agentId') agentId: string,
    @Body() body: { type: string; config: Record<string, unknown>; isEnabled?: boolean },
  ) {
    return this.triggersService.create(agentId, body);
  }

  @Get()
  async list(@Param('agentId') agentId: string) {
    return this.triggersService.list(agentId);
  }

  @Put(':id')
  async update(
    @Param('agentId') agentId: string,
    @Param('id') id: string,
    @Body() body: { type?: string; config?: Record<string, unknown>; isEnabled?: boolean },
  ) {
    return this.triggersService.update(id, body);
  }

  @Delete(':id')
  async delete(@Param('id') id: string) {
    return this.triggersService.delete(id);
  }
}
