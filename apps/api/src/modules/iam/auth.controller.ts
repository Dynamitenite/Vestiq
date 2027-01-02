import { Body, Controller, HttpCode, Inject, Ip, Post, Req, Res } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  type Env,
  type LoginInput,
  loginSchema,
  type RegisterInput,
  registerSchema,
  type UserRole,
} from '@vestiq/shared';
import { Public } from '../../common/auth.js';
import { ENV } from '../../env.token.js';
import { AuthService } from './auth.service.js';
import { LoginLimiter } from './login-limiter.js';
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
  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionService,
    private readonly limiter: LoginLimiter,
    private readonly registerLimiter: RegisterLimiter,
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
