import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { AuthController } from './auth.controller.js';
import { AuthGuard } from './auth.guard.js';
import { AuthService } from './auth.service.js';
import { LoginLimiter } from './login-limiter.js';
import { MeController } from './me.controller.js';
import { OriginGuard } from './origin.guard.js';
import { PasswordLimiter } from './password-limiter.js';
import { PasswordResetService } from './password-reset.service.js';
import { ProfileService } from './profile.service.js';
import { RegisterLimiter } from './register-limiter.js';
import { SessionService } from './session.service.js';

@Module({
  imports: [NotificationsModule],
  controllers: [AuthController, MeController],
  providers: [
    AuthService,
    SessionService,
    ProfileService,
    PasswordResetService,
    LoginLimiter,
    RegisterLimiter,
    PasswordLimiter,
    // APP_GUARD puts a guard on every route of the whole API, in this order.
    { provide: APP_GUARD, useClass: OriginGuard },
    { provide: APP_GUARD, useClass: AuthGuard },
  ],
  exports: [SessionService],
})
export class IamModule {}
