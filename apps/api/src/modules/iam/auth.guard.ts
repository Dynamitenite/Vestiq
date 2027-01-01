import { type CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { hasPermission, type Permission } from '@vestiq/shared';
import { IS_PUBLIC, PERMISSION, type SessionUser } from '../../common/auth.js';
import { AppError } from '../../common/errors.js';
import { type CookieRequest, SESSION_COOKIE } from './session-cookie.js';
import { SessionService } from './session.service.js';

/** Runs before every route of the API: is this person signed in, and may they do this? */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: SessionService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const route = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, route)) return true;

    const request = context.switchToHttp().getRequest<CookieRequest & { user?: SessionUser }>();
    const token = request.cookies[SESSION_COOKIE];
    const user = token ? await this.sessions.find(token) : undefined;
    if (!user) throw new AppError('UNAUTHENTICATED', 'Please sign in');

    const permission = this.reflector.getAllAndOverride<Permission>(PERMISSION, route);
    if (permission && !hasPermission(user.role, permission)) {
      throw new AppError('FORBIDDEN', 'You do not have permission to do this');
    }

    request.user = user;
    return true;
  }
}
