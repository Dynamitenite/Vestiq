import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Me } from '@vestiq/shared';
import { CurrentUser, type SessionUser } from '../../common/auth.js';

@ApiTags('iam')
@Controller('me')
export class MeController {
  /** The web app calls this to find out who is signed in. */
  @Get()
  @ApiOperation({ summary: 'The signed-in user (US-01)' })
  get(@CurrentUser() { id, email, name, role, storeIds }: SessionUser): Me {
    return { id, email, name, role, storeIds };
  }
}
