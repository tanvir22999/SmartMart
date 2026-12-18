import { INestApplication, ValidationPipe } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

/** Settings shared by the server entry point and the end-to-end tests. */
export function configureApp(app: INestApplication) {
  // Trust one forwarding proxy only when deployment infrastructure is known
  // and controlled; never trust client-supplied X-Forwarded-For by default.
  if (process.env.TRUST_PROXY === '1') {
    app.getHttpAdapter().getInstance().set('trust proxy', 1);
  }

  // The SRS base path is /api/v1. Unprefixed paths keep working.
  app.use((request: Request, _response: Response, next: NextFunction) => {
    request.url = request.url.replace(/^\/api\/v1(?=\/|\?|$)/, '') || '/';
    next();
  });

  const allowedOrigins = (process.env.WEB_ORIGIN ?? 'http://localhost:3000')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  // Cookie-authenticated state changes must originate from an explicitly
  // allowed web origin (SRS §12.4 CSRF requirement). Non-browser clients that
  // send a refresh token in the request body are not relying on this cookie.
  app.use((_request: Request, response: Response, next: NextFunction) => {
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('X-Frame-Options', 'DENY');
    response.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    response.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(self)');
    response.setHeader('Content-Security-Policy', "object-src 'none'; base-uri 'self'; frame-ancestors 'none'");
    return next();
  });

  const cookieUsingAuthPaths = new Set(['/auth/refresh', '/auth/logout']);
  app.use((request: Request, response: Response, next: NextFunction) => {
    if (request.method !== 'POST' || !cookieUsingAuthPaths.has(request.path)) {
      return next();
    }
    const hasRefreshCookie = (request.headers.cookie ?? '')
      .split(';')
      .some((part) => part.trim().startsWith('smartmart_refresh='));
    if (!hasRefreshCookie) return next();

    const origin = request.headers.origin;
    if (!origin || !allowedOrigins.includes(origin)) {
      return response.status(403).json({
        statusCode: 403,
        message: 'Request origin is not allowed.',
      });
    }
    return next();
  });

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
