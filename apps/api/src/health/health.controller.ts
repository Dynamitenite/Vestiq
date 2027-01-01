import { Controller, Get } from '@nestjs/common';
import { Public } from '../common/auth.js';

/** Liveness only: says the process is running. It must not touch the database. */
@Public()
@Controller('health')
export class HealthController {
  @Get()
  check() {
    return { status: 'ok' };
  }
}
