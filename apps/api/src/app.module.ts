import { type DynamicModule, Module } from '@nestjs/common';
import type { Env } from '@storeflow/shared';
import { ENV } from './env.token.js';
import { HealthController } from './health/health.controller.js';
import { VersionController } from './version/version.controller.js';

@Module({})
export class AppModule {
  static register(env: Env): DynamicModule {
    return {
      module: AppModule,
      controllers: [HealthController, VersionController],
      providers: [{ provide: ENV, useValue: env }],
    };
  }
}
