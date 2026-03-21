import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

function resolveDatabaseUrl(): string {
  const env = (process.env.DATABASE_ENV ?? 'local').toLowerCase();
  if (env === 'production') {
    return process.env.PROD_DATABASE_URL ?? process.env.DATABASE_URL ?? '';
  }
  return process.env.LOCAL_DATABASE_URL ?? process.env.DATABASE_URL ?? '';
}

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor() {
    const url = resolveDatabaseUrl();
    if (!url || !url.startsWith('postgresql://')) {
      throw new Error(
        'Missing valid database URL. Set DATABASE_ENV and PROD_DATABASE_URL / LOCAL_DATABASE_URL (or DATABASE_URL).',
      );
    }
    super({
      datasources: { db: { url } },
      log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
    });
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
