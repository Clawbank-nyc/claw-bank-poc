import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AgentsModule } from './agents/agents.module';
import { AuthModule } from './auth/auth.module';
import { MarketplaceModule } from './marketplace/marketplace.module';
import { PrismaModule } from './prisma/prisma.module';
import { WorkflowsModule } from './workflows/workflows.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      // `npm run start:dev` from `backend/` only loaded `backend/.env`; root `.env` is the monorepo norm.
      envFilePath: ['.env', '../.env'],
    }),
    PrismaModule,
    AuthModule,
    AgentsModule,
    WorkflowsModule,
    MarketplaceModule,
  ],
})
export class AppModule {}
