import { Body, Controller, Delete, Get, Param, Post } from '@nestjs/common';
import { SecretsService } from './secrets.service';

@Controller('organizations/:organizationId/secrets')
export class SecretsController {
  constructor(private readonly secretsService: SecretsService) {}

  @Post()
  async create(
    @Param('organizationId') organizationId: string,
    @Body() body: { key: string; value: string },
  ) {
    return this.secretsService.create(organizationId, body.key, body.value);
  }

  @Get()
  async list(@Param('organizationId') organizationId: string) {
    return this.secretsService.list(organizationId);
  }

  @Delete(':id')
  async delete(@Param('organizationId') organizationId: string, @Param('id') id: string) {
    return this.secretsService.delete(organizationId, id);
  }
}
