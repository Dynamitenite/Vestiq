import { type CanActivate, type ExecutionContext, Inject, Injectable } from '@nestjs/common';
import type { Env } from '@vestiq/shared';
import { AppError } from '../../common/errors.js';
import { ENV } from '../../env.token.js';

const READ_ONLY = ['GET', 'HEAD', 'OPTIONS'];

/** Stops other websites from sending changes in the name of a signed-in user. */
@Injectable()
export class OriginGuard implements CanActivate {
  constructor(@Inject(ENV) private readonly env: Env) {}

  canActivate(context: ExecutionContext): boolean {
    const { method, headers } = context
      .switchToHttp()
      .getRequest<{ method: string; headers: { origin?: string } }>();
    // Browsers always send Origin with a change. Without one it is a tool such as curl,
    // which has no cookies of a user to misuse.
    if (READ_ONLY.includes(method) || headers.origin === undefined) return true;
    if (headers.origin === this.env.WEB_ORIGIN) return true;
    throw new AppError('FORBIDDEN', 'This request came from another website');
  }
}
