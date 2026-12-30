import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import type {
  Prisma,
} from '@prisma/client';

import {
  PrismaService,
} from '../common/prisma/prisma.service';

import {
  resolveWebsiteEntitlement,
} from './entitlement-policy';

import type {
  ResolvedEntitlement,
  WebsiteFeature,
} from './entitlement.types';

export const entitlementSelect = {
  tier: true,
  status: true,
  startsAt: true,
  expiresAt: true,
  revokedAt: true,
} satisfies Prisma.WebsiteEntitlementSelect;

@Injectable()
export class EntitlementsService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  async getForCustomerWebsite(
    customerId: string,
    websiteDraftId: string,
    client: Prisma.TransactionClient = this.prisma,
    now: Date = new Date(),
  ): Promise<ResolvedEntitlement> {
    if (!customerId || !websiteDraftId) {
      throw new NotFoundException(
        'Website draft not found.',
      );
    }

    const draft =
      await client.websiteDraft.findUnique({
        where: {
          id: websiteDraftId,
          customerId,
        },

        select: {
          entitlement: {
            select: entitlementSelect,
          },
        },
      });

    if (!draft) {
      throw new NotFoundException(
        'Website draft not found.',
      );
    }

    return resolveWebsiteEntitlement(
      draft.entitlement,
      now,
    );
  }

  async hasFeature(
    customerId: string,
    websiteDraftId: string,
    feature: WebsiteFeature,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<boolean> {
    const entitlement =
      await this.getForCustomerWebsite(
        customerId,
        websiteDraftId,
        client,
      );

    return entitlement.features[feature] === true;
  }

  async requireFeature(
    customerId: string,
    websiteDraftId: string,
    feature: WebsiteFeature,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<void> {
    const allowed = await this.hasFeature(
      customerId,
      websiteDraftId,
      feature,
      client,
    );

    if (!allowed) {
      throw new ForbiddenException({
        statusCode: 403,
        code: 'WEBSITE_UPGRADE_REQUIRED',

        message:
          'Upgrade your website to access this feature.',
      });
    }
  }

  async requirePageAllowance(
    customerId: string,
    websiteDraftId: string,
    requestedPages: number,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<void> {
    const entitlement =
      await this.getForCustomerWebsite(
        customerId,
        websiteDraftId,
        client,
      );

    if (
      !Number.isSafeInteger(requestedPages) ||
      requestedPages < 1 ||
      requestedPages >
        entitlement.features.maxPages
    ) {
      throw new ForbiddenException({
        statusCode: 403,
        code: 'WEBSITE_PAGE_LIMIT_EXCEEDED',

        message:
          'The requested page count exceeds your website allowance.',
      });
    }
  }
}