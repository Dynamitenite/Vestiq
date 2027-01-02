import { type DynamicModule, Module } from '@nestjs/common';
import type { Env } from '@vestiq/shared';
import { DatabaseModule } from './db/database.module.js';
import { EnvModule } from './env.module.js';
import { HealthController } from './health/health.controller.js';
import { ReadyController } from './health/ready.controller.js';
import { IamModule } from './modules/iam/iam.module.js';
import { StoresModule } from './modules/stores/stores.module.js';
import { VersionController } from './version/version.controller.js';

@Module({})
export class AppModule {
  static register(env: Env): DynamicModule {
    return {
      module: AppModule,
      imports: [EnvModule.register(env), DatabaseModule.register(env), IamModule, StoresModule],
      controllers: [HealthController, ReadyController, VersionController],
    };
  }
}
