import { Body, Controller, HttpCode, Inject, Ip, Logger, Post, Req, Res } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  type Env,
  type ForgotPasswordInput,
  forgotPasswordSchema,
  type LoginInput,
  loginSchema,
  type RegisterInput,
  registerSchema,
  type ResetPasswordInput,
  resetPasswordSchema,
  type UserRole,
} from '@vestiq/shared';
import { Public } from '../../common/auth.js';
import { describeError } from '../../common/errors.js';
import { ENV } from '../../env.token.js';
import { AuthService } from './auth.service.js';
import { LoginLimiter } from './login-limiter.js';
import { PasswordLimiter } from './password-limiter.js';
import { PasswordResetService } from './password-reset.service.js';
import { RegisterLimiter } from './register-limiter.js';
import {
  type CookieReply,
  type CookieRequest,
  SESSION_COOKIE,
  sessionCookieOptions,
} from './session-cookie.js';
import { SessionService } from './session.service.js';

@ApiTags('iam')
@Public()
@Controller('auth')
export class AuthController {
  private readonly logger = new Logger(AuthController.name);

  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionService,
    private readonly limiter: LoginLimiter,
    private readonly registerLimiter: RegisterLimiter,
    private readonly passwordResets: PasswordResetService,
    private readonly passwordLimiter: PasswordLimiter,
    @Inject(ENV) private readonly env: Env,
  ) {}

  @Post('login')
  @ApiOperation({ summary: 'Sign in. Sets the session cookie and returns the role (US-01)' })
  @HttpCode(200)
  async login(
    @Body({ schema: loginSchema }) input: LoginInput,
    @Ip() address: string,
    @Res({ passthrough: true }) reply: CookieReply,
  ): Promise<{ role: UserRole }> {
    const { token, role } = await this.limiter.run(address, input.email, () =>
      this.auth.login(input),
    );
    reply.setCookie(SESSION_COOKIE, token, sessionCookieOptions(this.env));
    return { role };
  }

  /** Does not sign in: the web app sends the new customer to the login page. */
  @Post('register')
  @ApiOperation({ summary: 'Create a customer account (US-02)' })
  async register(
    @Body({ schema: registerSchema }) input: RegisterInput,
    @Ip() address: string,
  ): Promise<void> {
    this.registerLimiter.take(address);
    await this.auth.register(input);
  }

  /** Answers the same for every email, so nobody can find out which ones have an account. */
  @Post('password/forgot')
  @ApiOperation({ summary: 'Send a password reset link, if the email has an account (US-03)' })
  @HttpCode(204)
  forgotPassword(
    @Body({ schema: forgotPasswordSchema }) { email }: ForgotPasswordInput,
    @Ip() address: string,
  ): void {
    this.passwordLimiter.takeLink(address, email);
    // Not awaited: a slower answer or an error would also show that the account exists.
    this.passwordResets.request(email).catch((error: unknown) => {
      this.logger.error(`Could not send a reset link. ${describeError(error)}`);
    });
  }

  /** Does not sign in: the web app sends the user to the login page. */
  @Post('password/reset')
  @ApiOperation({ summary: 'Set a new password with the token from a reset link (US-03)' })
  @HttpCode(204)
  async resetPassword(
    @Body({ schema: resetPasswordSchema }) input: ResetPasswordInput,
    @Ip() address: string,
  ): Promise<void> {
    this.passwordLimiter.takeReset(address);
    await this.passwordResets.reset(input);
  }

  /** Also succeeds without a session: the result the user wants is already there. */
  @Post('logout')
  @ApiOperation({ summary: 'Sign out: ends the session and removes the cookie (US-01)' })
  @HttpCode(204)
  async logout(
    @Req() request: CookieRequest,
    @Res({ passthrough: true }) reply: CookieReply,
  ): Promise<void> {
    const token = request.cookies[SESSION_COOKIE];
    if (token) await this.sessions.revoke(token);
    reply.clearCookie(SESSION_COOKIE, sessionCookieOptions(this.env));
  }
}
