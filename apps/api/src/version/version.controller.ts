import { readFileSync } from 'node:fs';
import { Controller, Get, Inject } from '@nestjs/common';
import type { Env } from '@storeflow/shared';
import { ENV } from '../env.token.js';

const pkg = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')) as {
  version: string;
};

@Controller('version')
export class VersionController {
  constructor(@Inject(ENV) private readonly env: Env) {}

  @Get()
  get() {
    return { version: pkg.version, commit: this.env.GIT_SHA || 'dev' };
  }
}
