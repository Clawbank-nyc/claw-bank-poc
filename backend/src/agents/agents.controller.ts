import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import type { User } from '@prisma/client';
import { AgentsService } from './agents.service';
import { CurrentUser } from '../auth/current-user.decorator';

@Controller('agents')
export class AgentsController {
  constructor(private readonly agentsService: AgentsService) {}

  @Post()
  create(@CurrentUser() user: User, @Body() body: unknown) {
    return this.agentsService.create(user, body);
  }

  @Get()
  list(@CurrentUser() user: User) {
    return this.agentsService.listForUser(user);
  }

  /** Run on Vertex AI (owner or marketplace listing); returns assistant text + token counts for chat UIs. */
  @Post(':id/run')
  run(@Param('id') id: string, @CurrentUser() user: User, @Body() body: unknown) {
    return this.agentsService.runVertex(id, user, body);
  }

  @Get(':id')
  get(@Param('id') id: string, @CurrentUser() user: User) {
    return this.agentsService.getForUser(id, user);
  }

  @Patch(':id')
  patch(@Param('id') id: string, @CurrentUser() user: User, @Body() body: unknown) {
    return this.agentsService.updateForUser(id, user, body);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @CurrentUser() user: User) {
    return this.agentsService.deleteForUser(id, user);
  }
}
