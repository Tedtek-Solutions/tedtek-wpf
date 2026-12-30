import {
  EntitlementStatus,
  WebsiteTier,
} from '@prisma/client';

import {
  isEntitlementActive,
  resolveWebsiteEntitlement,
} from '../src/entitlements/entitlement-policy';

import type {
  EntitlementRecord,
} from '../src/entitlements/entitlement.types';

describe('Website entitlement policy', () => {
  const now = new Date(
    '2026-12-30T12:00:00.000Z',
  );

  function createEntitlement(
    overrides: Partial<EntitlementRecord> = {},
  ): EntitlementRecord {
    return {
      tier: WebsiteTier.GET_ONLINE,
      status: EntitlementStatus.ACTIVE,

      startsAt: new Date(
        '2026-12-01T00:00:00.000Z',
      ),

      expiresAt: new Date(
        '2027-12-01T00:00:00.000Z',
      ),

      revokedAt: null,

      ...overrides,
    };
  }

  describe('Free tier', () => {
    it('defaults websites without entitlements to FREE', () => {
      const result =
        resolveWebsiteEntitlement(null, now);

      expect(result.tier).toBe(
        WebsiteTier.FREE,
      );

      expect(result.isPaid).toBe(false);
    });

    it('allows free website publishing', () => {
      const { features } =
        resolveWebsiteEntitlement(null, now);

      expect(features.canPublish).toBe(true);

      expect(
        features.canUseTedtekSubdomain,
      ).toBe(true);
    });

    it('allows free website editing', () => {
      const { features } =
        resolveWebsiteEntitlement(null, now);

      expect(features.canEditWebsite).toBe(true);
    });

    it('limits free websites to one page', () => {
      const { features } =
        resolveWebsiteEntitlement(null, now);

      expect(features.maxPages).toBe(1);
    });

    it('allows WhatsApp integration', () => {
      const { features } =
        resolveWebsiteEntitlement(null, now);

      expect(features.canUseWhatsApp).toBe(true);
    });

    it('requires Tedtek branding', () => {
      const { features } =
        resolveWebsiteEntitlement(null, now);

      expect(
        features.canRemoveBranding,
      ).toBe(false);
    });

    it('restricts paid features', () => {
      const { features } =
        resolveWebsiteEntitlement(null, now);

      expect(features).toMatchObject({
        canConnectCustomDomain: false,
        canUseEnquiryForms: false,
        canConfigureSeo: false,
        canAccessAnalytics: false,
        canUsePremiumTemplates: false,
        canManageLeads: false,
      });
    });

    it('treats explicit FREE records as free', () => {
      const result = resolveWebsiteEntitlement(
        createEntitlement({
          tier: WebsiteTier.FREE,
        }),
        now,
      );

      expect(result).toEqual(
        resolveWebsiteEntitlement(null, now),
      );
    });
  });

  describe('Get Online tier', () => {
    it('recognizes an active paid entitlement', () => {
      const result = resolveWebsiteEntitlement(
        createEntitlement(),
        now,
      );

      expect(result.tier).toBe(
        WebsiteTier.GET_ONLINE,
      );

      expect(result.isPaid).toBe(true);
    });

    it('allows branding removal', () => {
      const { features } =
        resolveWebsiteEntitlement(
          createEntitlement(),
          now,
        );

      expect(
        features.canRemoveBranding,
      ).toBe(true);
    });

    it('allows custom domain connections', () => {
      const { features } =
        resolveWebsiteEntitlement(
          createEntitlement(),
          now,
        );

      expect(
        features.canConnectCustomDomain,
      ).toBe(true);
    });

    it('enables enquiry forms and SEO configuration', () => {
      const { features } =
        resolveWebsiteEntitlement(
          createEntitlement(),
          now,
        );

      expect(features.canUseEnquiryForms)
        .toBe(true);

      expect(features.canConfigureSeo)
        .toBe(true);
    });

    it('retains the one-page limit', () => {
      const { features } =
        resolveWebsiteEntitlement(
          createEntitlement(),
          now,
        );

      expect(features.maxPages).toBe(1);
    });

    it('restricts higher-tier features', () => {
      const { features } =
        resolveWebsiteEntitlement(
          createEntitlement(),
          now,
        );

      expect(features).toMatchObject({
        canAccessAnalytics: false,
        canUsePremiumTemplates: false,
        canManageLeads: false,
      });
    });
  });

  describe('Business Pro tier', () => {
    it('supports up to five pages', () => {
      const { features } =
        resolveWebsiteEntitlement(
          createEntitlement({
            tier: WebsiteTier.BUSINESS_PRO,
          }),
          now,
        );

      expect(features.maxPages).toBe(5);
    });

    it('enables analytics and premium templates', () => {
      const { features } =
        resolveWebsiteEntitlement(
          createEntitlement({
            tier: WebsiteTier.BUSINESS_PRO,
          }),
          now,
        );

      expect(features.canAccessAnalytics)
        .toBe(true);

      expect(features.canUsePremiumTemplates)
        .toBe(true);
    });

    it('inherits Get Online capabilities', () => {
      const { features } =
        resolveWebsiteEntitlement(
          createEntitlement({
            tier: WebsiteTier.BUSINESS_PRO,
          }),
          now,
        );

      expect(features).toMatchObject({
        canPublish: true,
        canEditWebsite: true,
        canRemoveBranding: true,
        canConnectCustomDomain: true,
        canUseEnquiryForms: true,
        canConfigureSeo: true,
      });
    });

    it('restricts lead management', () => {
      const { features } =
        resolveWebsiteEntitlement(
          createEntitlement({
            tier: WebsiteTier.BUSINESS_PRO,
          }),
          now,
        );

      expect(features.canManageLeads)
        .toBe(false);
    });
  });

  describe('Business Growth tier', () => {
    it('supports up to ten pages', () => {
      const { features } =
        resolveWebsiteEntitlement(
          createEntitlement({
            tier: WebsiteTier.BUSINESS_GROWTH,
          }),
          now,
        );

      expect(features.maxPages).toBe(10);
    });

    it('enables lead management', () => {
      const { features } =
        resolveWebsiteEntitlement(
          createEntitlement({
            tier: WebsiteTier.BUSINESS_GROWTH,
          }),
          now,
        );

      expect(features.canManageLeads)
        .toBe(true);
    });

    it('inherits all lower-tier capabilities', () => {
      const { features } =
        resolveWebsiteEntitlement(
          createEntitlement({
            tier: WebsiteTier.BUSINESS_GROWTH,
          }),
          now,
        );

      expect(features).toMatchObject({
        canPublish: true,
        canEditWebsite: true,
        canUseTedtekSubdomain: true,
        canUseWhatsApp: true,
        canRemoveBranding: true,
        canConnectCustomDomain: true,
        canUseEnquiryForms: true,
        canConfigureSeo: true,
        canAccessAnalytics: true,
        canUsePremiumTemplates: true,
        canManageLeads: true,
      });
    });
  });

  describe('Entitlement lifecycle', () => {
    it('recognizes valid active entitlements', () => {
      expect(
        isEntitlementActive(
          createEntitlement(),
          now,
        ),
      ).toBe(true);
    });

    it('supports entitlements without expiration', () => {
      const entitlement = createEntitlement({
        expiresAt: null,
      });

      expect(
        isEntitlementActive(entitlement, now),
      ).toBe(true);
    });

    it('activates at the exact start time', () => {
      const entitlement = createEntitlement({
        startsAt: now,
      });

      expect(
        isEntitlementActive(entitlement, now),
      ).toBe(true);
    });

    it('rejects future activation dates', () => {
      const entitlement = createEntitlement({
        startsAt: new Date(
          now.getTime() + 1,
        ),
      });

      expect(
        isEntitlementActive(entitlement, now),
      ).toBe(false);
    });

    it('rejects expired entitlements', () => {
      const entitlement = createEntitlement({
        expiresAt: new Date(
          now.getTime() - 1,
        ),
      });

      expect(
        isEntitlementActive(entitlement, now),
      ).toBe(false);
    });

    it('expires at the exact expiration time', () => {
      const entitlement = createEntitlement({
        expiresAt: now,
      });

      expect(
        isEntitlementActive(entitlement, now),
      ).toBe(false);
    });

    it('remains active immediately before expiration', () => {
      const entitlement = createEntitlement({
        expiresAt: new Date(
          now.getTime() + 1,
        ),
      });

      expect(
        isEntitlementActive(entitlement, now),
      ).toBe(true);
    });

    it.each([
      EntitlementStatus.EXPIRED,
      EntitlementStatus.SUSPENDED,
      EntitlementStatus.REVOKED,
    ])(
      'falls back to FREE for %s entitlements',
      (status) => {
        const result = resolveWebsiteEntitlement(
          createEntitlement({ status }),
          now,
        );

        expect(result).toEqual(
          resolveWebsiteEntitlement(null, now),
        );
      },
    );

    it('rejects revoked records despite an ACTIVE status', () => {
      const entitlement = createEntitlement({
        revokedAt: new Date(
          now.getTime() - 1,
        ),
      });

      expect(
        isEntitlementActive(entitlement, now),
      ).toBe(false);
    });

    it('removes paid features after expiration', () => {
      const result = resolveWebsiteEntitlement(
        createEntitlement({
          tier: WebsiteTier.BUSINESS_GROWTH,

          expiresAt: new Date(
            now.getTime() - 1,
          ),
        }),
        now,
      );

      expect(result.isPaid).toBe(false);

      expect(result.features).toMatchObject({
        maxPages: 1,
        canRemoveBranding: false,
        canConnectCustomDomain: false,
        canManageLeads: false,
      });
    });
  });

  describe('Invalid entitlement data', () => {
    it('rejects invalid start dates', () => {
      const entitlement = createEntitlement({
        startsAt: new Date("invalid"),
      });

      expect(
        isEntitlementActive(entitlement, now),
      ).toBe(false);
    });

    it('rejects invalid expiration dates', () => {
      const entitlement = createEntitlement({
        expiresAt: new Date("invalid"),
      });

      expect(
        isEntitlementActive(entitlement, now),
      ).toBe(false);
    });

    it('rejects invalid evaluation dates', () => {
      expect(
        isEntitlementActive(
          createEntitlement(),
          new Date("invalid"),
        ),
      ).toBe(false);
    });

    it('falls back to FREE for unknown tiers', () => {
      const result = resolveWebsiteEntitlement(
        createEntitlement({
          tier: 'UNKNOWN' as WebsiteTier,
        }),
        now,
      );

      expect(result.tier).toBe(
        WebsiteTier.FREE,
      );

      expect(result.isPaid).toBe(false);
    });

    it('rejects unknown entitlement statuses', () => {
      const entitlement = createEntitlement({
        status: 'UNKNOWN' as EntitlementStatus,
      });

      expect(
        isEntitlementActive(entitlement, now),
      ).toBe(false);
    });
  });

  describe('Policy immutability', () => {
    it.each([
      WebsiteTier.FREE,
      WebsiteTier.GET_ONLINE,
      WebsiteTier.BUSINESS_PRO,
      WebsiteTier.BUSINESS_GROWTH,
    ])(
      'prevents modification of %s feature definitions',
      (tier) => {
        const result = resolveWebsiteEntitlement(
          createEntitlement({ tier }),
          now,
        );

        expect(
          Object.isFrozen(result.features),
        ).toBe(true);
      },
    );
  });
});