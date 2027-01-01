import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { SESSION_COOKIE } from './modules/iam/session-cookie.js';

/** Serves a page that lists every route at /api/docs, and the same as JSON at /api/docs/json. */
export function addApiDocs(app: NestFastifyApplication): void {
  const config = new DocumentBuilder()
    .setTitle('Vestiq API')
    .setDescription(
      'Sign in with POST /auth/login first. The browser then sends the cookie itself.',
    )
    .addCookieAuth(SESSION_COOKIE)
    .build();
  SwaggerModule.setup('api/docs', app, () => SwaggerModule.createDocument(app, config), {
    jsonDocumentUrl: 'api/docs/json',
  });
}
