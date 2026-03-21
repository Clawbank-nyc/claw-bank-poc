import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { createClient } from '@supabase/supabase-js';
import type { User } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { IS_PUBLIC_KEY } from './public.decorator';

@Injectable()
export class SupabaseAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const req = context.switchToHttp().getRequest<{
      headers: { authorization?: string };
      prismaUser?: User;
    }>();

    // TEMP: local DB dev — skip Supabase JWT; impersonate a Prisma user (never use in production).
    if (this.isLocalDatabaseEnv()) {
      req.prismaUser = await this.resolveLocalDevUser();
      return true;
    }

    const auth = req.headers.authorization;
    if (!auth?.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing Bearer token');
    }
    const token = auth.slice('Bearer '.length).trim();
    if (!token) throw new UnauthorizedException('Missing Bearer token');

    const url = this.config.get<string>('SUPABASE_URL') ?? this.config.get<string>('NEXT_PUBLIC_SUPABASE_URL');
    const serviceKey = this.config.get<string>('SUPABASE_SERVICE_ROLE_KEY');
    if (!url || !serviceKey) {
      throw new UnauthorizedException('Server auth is not configured');
    }

    const supabase = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data.user?.email) {
      throw new UnauthorizedException('Invalid or expired session');
    }

    const authSub = data.user.id;
    const email = data.user.email;

    let prismaUser = await this.prisma.user.findFirst({ where: { authSub } });
    if (!prismaUser) {
      const byEmail = await this.prisma.user.findUnique({ where: { email } });
      if (byEmail) {
        prismaUser = await this.prisma.user.update({
          where: { id: byEmail.id },
          data: { authSub },
        });
      } else {
        const metaName = data.user.user_metadata?.full_name;
        const nameFromMeta =
          typeof metaName === 'string' && metaName.trim() ? metaName.trim() : null;
        prismaUser = await this.prisma.user.create({
          data: {
            email,
            name: nameFromMeta ?? email.split('@')[0] ?? 'User',
            authSub,
          },
        });
      }
    }

    req.prismaUser = prismaUser;
    return true;
  }

  private isLocalDatabaseEnv(): boolean {
    return (
      this.config.get<string>('DATABASE_ENV')?.trim().toLowerCase() === 'local'
    );
  }

  /** First existing user, optional LOCAL_DEV_USER_ID, or auto-created local-dev@clawbank.internal */
  private async resolveLocalDevUser(): Promise<User> {
    const explicitId = this.config.get<string>('LOCAL_DEV_USER_ID')?.trim();
    if (explicitId) {
      const byId = await this.prisma.user.findUnique({ where: { id: explicitId } });
      if (!byId) {
        throw new BadRequestException(
          `LOCAL_DEV_USER_ID=${explicitId} not found in database`,
        );
      }
      return byId;
    }

    const existing = await this.prisma.user.findFirst({
      orderBy: { createdAt: 'asc' },
    });
    if (existing) return existing;

    return this.prisma.user.create({
      data: {
        email: 'local-dev@clawbank.internal',
        name: 'Local Dev',
      },
    });
  }
}
