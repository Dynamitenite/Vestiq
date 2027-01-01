import { createParamDecorator, type ExecutionContext, SetMetadata } from '@nestjs/common';
import { canAccessStore, type Me, type Permission } from '@vestiq/shared';
import { AppError } from './errors.js';

/** Who is making the request. `retailerId` is the one to give to `tenantDb`. */
export interface SessionUser extends Me {
  retailerId: string;
}

export const IS_PUBLIC = 'isPublic';
export const PERMISSION = 'permission';

/** Opens a route or controller to everyone. Without it, a route needs a signed-in user. */
export const Public = () => SetMetadata(IS_PUBLIC, true);

/** Only roles with this permission may call the route. Without it, any signed-in user may. */
export const RequirePermission = (permission: Permission) => SetMetadata(PERMISSION, permission);

/** Gives a controller method the signed-in user: `@CurrentUser() user: SessionUser`. */
export const CurrentUser = createParamDecorator((_data: unknown, context: ExecutionContext) => {
  const { user } = context.switchToHttp().getRequest<{ user?: SessionUser }>();
  if (!user) throw new Error('@CurrentUser() was used on a route marked @Public()');
  return user;
});

/** The second half of the permission check, for anything that happens at one store. */
export function assertStoreAccess(user: SessionUser, storeId: string): void {
  if (!canAccessStore(user, storeId)) {
    throw new AppError('FORBIDDEN', 'You do not have access to this store');
  }
}
