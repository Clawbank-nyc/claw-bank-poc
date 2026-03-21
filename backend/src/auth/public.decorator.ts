import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/** Skip Supabase auth for this route (e.g. public marketplace listing). */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
