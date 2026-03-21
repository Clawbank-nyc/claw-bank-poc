import { Body, Controller, Delete, Get, Param, Post, Put } from '@nestjs/common';
import type { User } from '@prisma/client';
import { CurrentUser } from '../auth/current-user.decorator';
import { WorkflowsService } from './workflows.service';

@Controller('workflows')
export class WorkflowsController {
  constructor(private readonly workflowsService: WorkflowsService) {}

  @Get()
  list(@CurrentUser() user: User) {
    return this.workflowsService.list(user);
  }

  @Post()
  create(@CurrentUser() user: User, @Body() body: unknown) {
    return this.workflowsService.create(user, body);
  }

  @Get(':id')
  get(@Param('id') id: string, @CurrentUser() user: User) {
    return this.workflowsService.get(id, user);
  }

  @Put(':id')
  put(@Param('id') id: string, @CurrentUser() user: User, @Body() body: unknown) {
    return this.workflowsService.update(id, user, body);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @CurrentUser() user: User) {
    return this.workflowsService.remove(id, user);
  }
}
