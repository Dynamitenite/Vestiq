import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { type Store, type StoreInput, storeSchema } from '@vestiq/shared';
import { CurrentUser, RequirePermission, type SessionUser } from '../../common/auth.js';
import { StoresService } from './stores.service.js';

@ApiTags('stores')
@RequirePermission('settings.manage')
@Controller('stores')
export class StoresController {
  constructor(private readonly stores: StoresService) {}

  /** Not in pages: a retailer has about 20 stores at most. */
  @Get()
  @ApiOperation({ summary: 'All stores and warehouses, sorted by code (US-08)' })
  async list(@CurrentUser() user: SessionUser): Promise<{ items: Store[]; total: number }> {
    const items = await this.stores.list(user);
    return { items, total: items.length };
  }

  @Post()
  @ApiOperation({ summary: 'Add a store or warehouse (US-08)' })
  create(
    @CurrentUser() user: SessionUser,
    @Body({ schema: storeSchema }) input: StoreInput,
  ): Promise<Store> {
    return this.stores.create(user, input);
  }
}
