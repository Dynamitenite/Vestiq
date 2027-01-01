import 'reflect-metadata';
import cookie from '@fastify/cookie';
import { NestFactory } from '@nestjs/core';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import type { Env } from '@vestiq/shared';
import { addApiDocs } from './api-docs.js';
import { AppModule } from './app.module.js';
import { ErrorFilter } from './common/error.filter.js';
import { InputPipe } from './common/input.pipe.js';
import { AppLogger, createAdapter, type LogStream } from './common/logging.js';

/** Builds the app without listening, so main.ts and the tests configure it the same way. */
export async function createApp(env: Env): Promise<NestFastifyApplication> {
  const app = await buildApp(AppModule.register(env), env.LOG_LEVEL);
  addApiDocs(app);
  return app;
}

/** Takes the module separately, so a test can use the same setup with its own controllers. */
export async function buildApp(
  module: Parameters<typeof NestFactory.create>[0],
  logLevel: Env['LOG_LEVEL'],
  logStream?: LogStream,
): Promise<NestFastifyApplication> {
  const adapter = createAdapter(logLevel, logStream);
  const app = await NestFactory.create<NestFastifyApplication>(module, adapter, {
    logger: new AppLogger(adapter.getInstance().log),
  });
  // Everything lives under /api/v1 except /health and /ready, which Kubernetes calls directly.
  app.setGlobalPrefix('api/v1', { exclude: ['health', 'ready'] });
  app.useGlobalPipes(new InputPipe());
  app.useGlobalFilters(new ErrorFilter());
  await app.register(cookie);
  return app;
}
