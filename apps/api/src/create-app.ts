import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import type { Env } from '@storeflow/shared';
import { AppModule } from './app.module.js';

/** Builds the app without listening, so main.ts and the tests configure it the same way. */
export async function createApp(env: Env): Promise<NestFastifyApplication> {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule.register(env),
    new FastifyAdapter(),
  );
  // Everything lives under /api/v1 except /health and /ready, which Kubernetes calls directly.
  app.setGlobalPrefix('api/v1', { exclude: ['health', 'ready'] });
  return app;
}
