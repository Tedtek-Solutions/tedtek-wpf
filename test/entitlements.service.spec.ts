import {
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';

import {
  Test,
  type TestingModule,
} from '@nestjs/testing';

import {
  EntitlementStatus,
  WebsiteTier,
  type Prisma,
} from '@prisma/client';

import {
  EntitlementsService,
  entitlementSelect,
} from '../src/entitlements/entitlements.service';

import {
  PrismaService,
} from '../src/common/prisma/prisma.service';

describe('EntitlementsService', () => {
  let service: EntitlementsService;
  let moduleRef: TestingModule;

  const customerId = 'customer-1';
  const websiteDraftId = 'draft-1';

  const prismaMock = {
    websiteDraft: {
      findUnique: jest.fn(),
    },
  };

  function activeEntitlement(
    tier: WebsiteTier = WebsiteTier.GET_ONLINE,
  ) {
    return {
      tier,
      status: EntitlementStatus.ACTIVE,

      startsAt: new Date(
        Date.now() - 60_000,
      ),

      expiresAt: new Date(
        Date.now() + 86_400_000,
      ),

      revokedAt: null,
    };
  }

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({
      providers: [
        EntitlementsService,

        {
          provide: PrismaService,
          useValue: prismaMock,
        },
      ],
    }).compile();

    service = moduleRef.get(
      EntitlementsService,
    );
  });

  beforeEach(() => {
    jest.resetAllMocks();

    prismaMock.websiteDraft.findUnique
      .mockResolvedValue({
        entitlement: null,
      });
  });

  afterAll(async () => {
    await moduleRef.close();
  });

  describe('getForCustomerWebsite', () => {
    it('resolves websites without entitlements as FREE', async () => {
      const result =
        await service.getForCustomerWebsite(
          customerId,
          websiteDraftId,
        );

      expect(result.tier).toBe(
        WebsiteTier.FREE,
      );

      expect(result.isPaid).toBe(false);
    });

    it('enforces customer ownership', async () => {
      await service.getForCustomerWebsite(
        customerId,
        websiteDraftId,
      );

      expect(
        prismaMock.websiteDraft.findUnique,
      ).toHaveBeenCalledWith({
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
    });

    it('rejects websites owned by another customer', async () => {
      prismaMock.websiteDraft.findUnique
        .mockResolvedValueOnce(null);

      await expect(
        service.getForCustomerWebsite(
          customerId,
          websiteDraftId,
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('rejects missing customer identifiers', async () => {
      await expect(
        service.getForCustomerWebsite(
          '',
          websiteDraftId,
        ),
      ).rejects.toThrow(NotFoundException);

      expect(
        prismaMock.websiteDraft.findUnique,
      ).not.toHaveBeenCalled();
    });

    it('rejects missing website identifiers', async () => {
      await expect(
        service.getForCustomerWebsite(
          customerId,
          '',
        ),
      ).rejects.toThrow(NotFoundException);

      expect(
        prismaMock.websiteDraft.findUnique,
      ).not.toHaveBeenCalled();
    });

    it.each([
      WebsiteTier.GET_ONLINE,
      WebsiteTier.BUSINESS_PRO,
      WebsiteTier.BUSINESS_GROWTH,
    ])(
      'resolves active %s entitlements',
      async (tier) => {
        prismaMock.websiteDraft.findUnique
          .mockResolvedValueOnce({
            entitlement:
              activeEntitlement(tier),
          });

        const result =
          await service.getForCustomerWebsite(
            customerId,
            websiteDraftId,
          );

        expect(result.tier).toBe(tier);
        expect(result.isPaid).toBe(true);
      },
    );

    it.each([
      EntitlementStatus.EXPIRED,
      EntitlementStatus.SUSPENDED,
      EntitlementStatus.REVOKED,
    ])(
      'falls back to FREE for %s records',
      async (status) => {
        prismaMock.websiteDraft.findUnique
          .mockResolvedValueOnce({
            entitlement: {
              ...activeEntitlement(),
              status,
            },
          });

        const result =
          await service.getForCustomerWebsite(
            customerId,
            websiteDraftId,
          );

        expect(result.tier).toBe(
          WebsiteTier.FREE,
        );

        expect(result.isPaid).toBe(false);
      },
    );

    it('evaluates expiration dynamically', async () => {
      prismaMock.websiteDraft.findUnique
        .mockResolvedValueOnce({
          entitlement: {
            ...activeEntitlement(),

            expiresAt: new Date(
              Date.now() - 1,
            ),
          },
        });

      const result =
        await service.getForCustomerWebsite(
          customerId,
          websiteDraftId,
        );

      expect(result.tier).toBe(
        WebsiteTier.FREE,
      );
    });

    it('supports existing database transactions', async () => {
      const transaction = {
        websiteDraft: {
          findUnique: jest.fn()
            .mockResolvedValue({
              entitlement:
                activeEntitlement(),
            }),
        },
      };

      const result =
        await service.getForCustomerWebsite(
          customerId,
          websiteDraftId,
          transaction as unknown as Prisma.TransactionClient,
        );

      expect(result.isPaid).toBe(true);

      expect(
        transaction.websiteDraft.findUnique,
      ).toHaveBeenCalledTimes(1);

      expect(
        prismaMock.websiteDraft.findUnique,
      ).not.toHaveBeenCalled();
    });

    it('propagates database failures', async () => {
      prismaMock.websiteDraft.findUnique
        .mockRejectedValueOnce(
          new Error('Database unavailable'),
        );

      await expect(
        service.getForCustomerWebsite(
          customerId,
          websiteDraftId,
        ),
      ).rejects.toThrow('Database unavailable');
    });
  });

  describe('hasFeature', () => {
    it('allows free website editing', async () => {
      await expect(
        service.hasFeature(
          customerId,
          websiteDraftId,
          'canEditWebsite',
        ),
      ).resolves.toBe(true);
    });

    it('restricts free branding removal', async () => {
      await expect(
        service.hasFeature(
          customerId,
          websiteDraftId,
          'canRemoveBranding',
        ),
      ).resolves.toBe(false);
    });

    it('allows custom domains for Get Online', async () => {
      prismaMock.websiteDraft.findUnique
        .mockResolvedValueOnce({
          entitlement: activeEntitlement(),
        });

      await expect(
        service.hasFeature(
          customerId,
          websiteDraftId,
          'canConnectCustomDomain',
        ),
      ).resolves.toBe(true);
    });

    it('allows Business Pro analytics', async () => {
      prismaMock.websiteDraft.findUnique
        .mockResolvedValueOnce({
          entitlement: activeEntitlement(
            WebsiteTier.BUSINESS_PRO,
          ),
        });

      await expect(
        service.hasFeature(
          customerId,
          websiteDraftId,
          'canAccessAnalytics',
        ),
      ).resolves.toBe(true);
    });

    it('removes access after revocation', async () => {
      prismaMock.websiteDraft.findUnique
        .mockResolvedValueOnce({
          entitlement: {
            ...activeEntitlement(),
            revokedAt: new Date(),
          },
        });

      await expect(
        service.hasFeature(
          customerId,
          websiteDraftId,
          'canRemoveBranding',
        ),
      ).resolves.toBe(false);
    });
  });

  describe('requireFeature', () => {
    it('allows permitted features', async () => {
      await expect(
        service.requireFeature(
          customerId,
          websiteDraftId,
          'canPublish',
        ),
      ).resolves.toBeUndefined();
    });

    it('rejects unavailable features', async () => {
      await expect(
        service.requireFeature(
          customerId,
          websiteDraftId,
          'canConnectCustomDomain',
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('returns a stable upgrade error code', async () => {
      await expect(
        service.requireFeature(
          customerId,
          websiteDraftId,
          'canRemoveBranding',
        ),
      ).rejects.toMatchObject({
        response: {
          statusCode: 403,
          code: 'WEBSITE_UPGRADE_REQUIRED',
        },
      });
    });

    it('preserves ownership restrictions', async () => {
      prismaMock.websiteDraft.findUnique
        .mockResolvedValueOnce(null);

      await expect(
        service.requireFeature(
          customerId,
          websiteDraftId,
          'canPublish',
        ),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('requirePageAllowance', () => {
    it('allows one page on the free tier', async () => {
      await expect(
        service.requirePageAllowance(
          customerId,
          websiteDraftId,
          1,
        ),
      ).resolves.toBeUndefined();
    });

    it('rejects additional free pages', async () => {
      await expect(
        service.requirePageAllowance(
          customerId,
          websiteDraftId,
          2,
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('allows five pages on Business Pro', async () => {
      prismaMock.websiteDraft.findUnique
        .mockResolvedValueOnce({
          entitlement: activeEntitlement(
            WebsiteTier.BUSINESS_PRO,
          ),
        });

      await expect(
        service.requirePageAllowance(
          customerId,
          websiteDraftId,
          5,
        ),
      ).resolves.toBeUndefined();
    });

    it('rejects six pages on Business Pro', async () => {
      prismaMock.websiteDraft.findUnique
        .mockResolvedValueOnce({
          entitlement: activeEntitlement(
            WebsiteTier.BUSINESS_PRO,
          ),
        });

      await expect(
        service.requirePageAllowance(
          customerId,
          websiteDraftId,
          6,
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('allows ten pages on Business Growth', async () => {
      prismaMock.websiteDraft.findUnique
        .mockResolvedValueOnce({
          entitlement: activeEntitlement(
            WebsiteTier.BUSINESS_GROWTH,
          ),
        });

      await expect(
        service.requirePageAllowance(
          customerId,
          websiteDraftId,
          10,
        ),
      ).resolves.toBeUndefined();
    });

    it.each([
      0,
      -1,
      1.5,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.MAX_SAFE_INTEGER + 1,
    ])(
      'rejects invalid page count %s',
      async (count) => {
        await expect(
          service.requirePageAllowance(
            customerId,
            websiteDraftId,
            count,
          ),
        ).rejects.toThrow(ForbiddenException);
      },
    );

    it('returns a stable page limit error code', async () => {
      await expect(
        service.requirePageAllowance(
          customerId,
          websiteDraftId,
          2,
        ),
      ).rejects.toMatchObject({
        response: {
          statusCode: 403,
          code: 'WEBSITE_PAGE_LIMIT_EXCEEDED',
        },
      });
    });
  });
});