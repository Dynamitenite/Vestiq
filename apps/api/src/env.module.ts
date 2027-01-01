import { type DynamicModule, Module } from '@nestjs/common';
import type { Env } from '@vestiq/shared';
import { ENV } from './env.token.js';

/** Lets every module ask for the validated settings with `@Inject(ENV)`. */
@Module({})
export class EnvModule {
  static register(env: Env): DynamicModule {
    return {
      module: EnvModule,
      global: true,
      providers: [{ provide: ENV, useValue: env }],
      exports: [ENV],
    };
  }
}
