import { INestApplication, ValidationPipe } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

/** Settings shared by the server entry point and the end-to-end tests. */
export function configureApp(app: INestApplication) {
  // The SRS base path is /api/v1. Unprefixed paths keep working.
  app.use((request: Request, _response: Response, next: NextFunction) => {
    request.url = request.url.replace(/^\/api\/v1(?=\/|\?|$)/, '') || '/';
    next();
  });

  const allowedOrigins = (process.env.WEB_ORIGIN ?? 'http://localhost:3000')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  app.enableCors({
    origin: allowedOrigins,
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
}
