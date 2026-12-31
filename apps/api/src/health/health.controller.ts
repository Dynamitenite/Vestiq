import { Controller, Get } from '@nestjs/common';

/** Liveness only: says the process is running. It must not touch the database. */
@Controller('health')
export class HealthController {
  @Get()
  check() {
    return { status: 'ok' };
  }
}
