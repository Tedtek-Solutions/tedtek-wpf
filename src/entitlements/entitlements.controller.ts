import {
  BadRequestException,
  Controller,
  Get,
  Header,
  Param,
  UseGuards,
} from '@nestjs/common';

import {
  AuthGuard,
} from '../auth/guards/auth.guard';

import {
  CurrentCustomer,
} from '../auth/decorators/current-customer.decorator';

import type {
  AuthenticatedCustomer,
} from '../auth/types/authenticated-customer';

import {
  EntitlementsService,
} from './entitlements.service';

@Controller('website-drafts/:id')
@UseGuards(AuthGuard)
export class EntitlementsController {
  constructor(
    private readonly entitlementsService:
      EntitlementsService,
  ) {}

  @Get('entitlement')
  @Header('Cache-Control', 'no-store')
  async getEntitlement(
    @CurrentCustomer()
    customer: AuthenticatedCustomer,

    @Param('id')
    websiteDraftId: string,
  ) {
    if (
      !websiteDraftId ||
      websiteDraftId.length > 128 ||
      !/^[A-Za-z0-9_-]+$/.test(websiteDraftId)
    ) {
      throw new BadRequestException(
        'Invalid website draft ID.',
      );
    }

    const entitlement =
      await this.entitlementsService
        .getForCustomerWebsite(
          customer.id,
          websiteDraftId,
        );

    return {
      success: true,

      data: {
        websiteDraftId,

        tier: entitlement.tier,

        isPaid: entitlement.isPaid,

        features: entitlement.features,
      },
    };
  }
}