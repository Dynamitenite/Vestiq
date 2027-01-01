import { type DynamicModule, Module } from '@nestjs/common';
import type { Env } from '@storeflow/shared';
import { DatabaseModule } from './db/database.module.js';
import { ENV } from './env.token.js';
import { HealthController } from './health/health.controller.js';
import { ReadyController } from './health/ready.controller.js';
import { VersionController } from './version/version.controller.js';

@Module({})
export class AppModule {
  static register(env: Env): DynamicModule {
    return {
      module: AppModule,
      imports: [DatabaseModule.register(env)],
      controllers: [HealthController, ReadyController, VersionController],
      providers: [{ provide: ENV, useValue: env }],
    };
  }
}
