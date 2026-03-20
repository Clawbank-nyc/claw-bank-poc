import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api');
  // Allow the Next.js dev server to call this control-plane API from the browser.
  // Set `CORS_ORIGINS="http://localhost:3000,http://127.0.0.1:3000"` to restrict.
  const corsOrigins = process.env.CORS_ORIGINS;
  app.enableCors({
    origin: corsOrigins
      ? (origin, callback) => {
          // Allow non-browser/SSR requests (no Origin header).
          if (!origin) return callback(null, true);
          const allowed = corsOrigins
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);
          return allowed.includes(origin) ? callback(null, true) : callback(new Error('Not allowed by CORS'));
        }
      : true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });
  await app.listen(process.env.PORT ?? 4000);
}
bootstrap();
