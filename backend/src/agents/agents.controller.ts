import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AgentsService } from './agents.service';

// Placeholder: in production use JWT guard and extract orgId from token
// @UseGuards(JwtAuthGuard)

@Controller('agents')
export class AgentsController {
  constructor(private readonly agentsService: AgentsService) {}

  @Post()
  async create(
    @Body() body: { organizationId: string; name: string; description?: string; spec: unknown },
  ) {
    return this.agentsService.create(body.organizationId, body.name, body.description, body.spec);
  }

  @Put(':id')
  async update(
    @Param('id') id: string,
    @Body() body: { name?: string; description?: string; spec?: unknown },
  ) {
    return this.agentsService.update(id, body);
  }

  @Get()
  async list(@Query('organizationId') organizationId: string) {
    return this.agentsService.list(organizationId);
  }

  @Get(':id')
  async get(@Param('id') id: string) {
    return this.agentsService.get(id);
  }

  @Post(':id/versions')
  async createVersion(
    @Param('id') id: string,
    @Body() body: { spec: unknown; updateNotes?: string },
  ) {
    return this.agentsService.createVersion(id, body.spec, body.updateNotes);
  }

  @Post('validate-spec')
  async validateSpec(@Body() body: { spec: unknown }) {
    return this.agentsService.validateSpec(body.spec);
  }
}
