import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import type { Env } from '@storeflow/shared';
import { AppModule } from './app.module.js';
import { ErrorFilter } from './common/error.filter.js';
import { AppLogger, createAdapter, type LogStream } from './common/logging.js';

/** Builds the app without listening, so main.ts and the tests configure it the same way. */
export function createApp(env: Env): Promise<NestFastifyApplication> {
  return buildApp(AppModule.register(env), env.LOG_LEVEL);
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
  app.useGlobalFilters(new ErrorFilter());
  return app;
}
