import { setTimeout as sleep } from 'node:timers/promises';
import { Controller, Get, Inject, Logger, Res } from '@nestjs/common';
import { Public } from '../common/auth.js';
import { DB, type Database } from '../db/database.module.js';

const TIMEOUT_MS = 2000;
// query_timeout drops a connection that stops answering, so repeated checks cannot use up the pool.
const PROBE = { text: 'select 1', query_timeout: TIMEOUT_MS };

/** Readiness: can this process serve requests right now? It needs Postgres for that. */
@Public()
@Controller('ready')
export class ReadyController {
  private readonly logger = new Logger(ReadyController.name);

  constructor(@Inject(DB) private readonly db: Database) {}

  @Get()
  async check(@Res({ passthrough: true }) reply: { status(code: number): unknown }) {
    try {
      await Promise.race([
        this.db.$client.query(PROBE),
        // Also covers waiting for a connection, which query_timeout does not.
        sleep(TIMEOUT_MS, undefined, { ref: false }).then(() => {
          throw new Error(`no answer within ${TIMEOUT_MS} ms`);
        }),
      ]);
    } catch (error) {
      // The reason goes to the log only; callers must not learn database details.
      const { code, message } = error as Error & { code?: string };
      this.logger.warn(`Database check failed: ${message || code}`);
      // Not thrown: Kubernetes calls this, so it does not use the API error shape.
      reply.status(503);
      return { status: 'unavailable' };
    }
    return { status: 'ok' };
  }
}
