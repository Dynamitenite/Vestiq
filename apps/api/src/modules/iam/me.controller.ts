import { Body, Controller, Get, Patch } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { type Me, type ProfileInput, profileSchema } from '@vestiq/shared';
import { CurrentUser, RequirePermission, type SessionUser } from '../../common/auth.js';
import { ProfileService } from './profile.service.js';

@ApiTags('iam')
@Controller('me')
export class MeController {
  constructor(private readonly profiles: ProfileService) {}

  /** The web app calls this to find out who is signed in. */
  @Get()
  @ApiOperation({ summary: 'The signed-in user (US-01)' })
  get(@CurrentUser() user: SessionUser): Me {
    return toMe(user);
  }

  @Patch()
  @RequirePermission('profile.edit')
  @ApiOperation({ summary: 'Change your own name and phone number (US-04)' })
  async update(
    @CurrentUser() user: SessionUser,
    @Body({ schema: profileSchema }) input: ProfileInput,
  ): Promise<Me> {
    await this.profiles.update(user, input);
    return toMe({ ...user, ...input });
  }
}

/** Leaves out the retailer, which the browser does not need. */
function toMe({ id, email, name, phone, role, storeIds }: SessionUser): Me {
  return { id, email, name, phone, role, storeIds };
}
