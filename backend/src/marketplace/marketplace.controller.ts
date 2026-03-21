import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import {
  PrismaClientInitializationError,
  PrismaClientKnownRequestError,
} from '@prisma/client/runtime/library';
import { PrismaService } from '../prisma/prisma.service';
import { Public } from '../auth/public.decorator';

@Controller('marketplace')
export class MarketplaceController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get()
  async list() {
    try {
      const listings = await this.prisma.marketplaceListing.findMany({
        include: {
          agent: {
            select: {
              id: true,
              name: true,
              description: true,
              owner: { select: { name: true } },
            },
          },
        },
        orderBy: { publishedAt: 'desc' },
      });
      return listings;
    } catch (e: unknown) {
      if (e instanceof PrismaClientKnownRequestError && e.code === 'P2021') {
        throw new ServiceUnavailableException({
          error:
            'Table missing — apply the schema with `npm run db:push` and valid DATABASE_URL.',
          code: e.code,
        });
      }
      if (e instanceof PrismaClientInitializationError) {
        throw new ServiceUnavailableException({
          error: 'Cannot reach the database. Check DATABASE_URL / PROD_DATABASE_URL.',
          code: e.errorCode ?? 'P1000',
        });
      }
      throw e;
    }
  }
}
