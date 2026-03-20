import { Controller, Get, Param, Query } from '@nestjs/common';
import { BillingService } from './billing.service';

@Controller('organizations/:organizationId/billing')
export class BillingController {
  constructor(private readonly billingService: BillingService) {}

  @Get('events')
  async events(
    @Param('organizationId') organizationId: string,
    @Query('runId') runId?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.billingService.getEvents(organizationId, { runId, from, to });
  }

  @Get('usage')
  async usage(
    @Param('organizationId') organizationId: string,
    @Query('periodStart') periodStart: string,
    @Query('periodEnd') periodEnd: string,
  ) {
    return this.billingService.getUsage(organizationId, periodStart, periodEnd);
  }

  @Get('summary')
  async summary(@Param('organizationId') organizationId: string) {
    return this.billingService.getSummary(organizationId);
  }
}
