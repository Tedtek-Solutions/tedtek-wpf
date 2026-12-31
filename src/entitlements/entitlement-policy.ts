import {
  EntitlementStatus,
  WebsiteTier,
} from '@prisma/client';

import type {
  EntitlementRecord,
  ResolvedEntitlement,
  WebsiteFeatures,
} from './entitlement.types';

const FREE_FEATURES: WebsiteFeatures =
  Object.freeze({
    maxPages: 1,

    canPublish: true,
    canEditWebsite: true,
    canUseTedtekSubdomain: true,
    canUseWhatsApp: true,

    canRemoveBranding: false,
    canConnectCustomDomain: false,
    canUseEnquiryForms: false,
    canConfigureSeo: false,
    canAccessAnalytics: false,
    canUsePremiumTemplates: false,
    canManageLeads: false,
  });

const GET_ONLINE_FEATURES: WebsiteFeatures =
  Object.freeze({
    ...FREE_FEATURES,

    canRemoveBranding: true,
    canConnectCustomDomain: true,
    canUseEnquiryForms: true,
    canConfigureSeo: true,
  });

const BUSINESS_PRO_FEATURES: WebsiteFeatures =
  Object.freeze({
    ...GET_ONLINE_FEATURES,

    maxPages: 5,

    canAccessAnalytics: true,
    canUsePremiumTemplates: true,
  });

const BUSINESS_GROWTH_FEATURES: WebsiteFeatures =
  Object.freeze({
    ...BUSINESS_PRO_FEATURES,

    maxPages: 10,

    canManageLeads: true,
  });

const TIER_FEATURES: Readonly<
  Record<WebsiteTier, WebsiteFeatures>
> = Object.freeze({
  [WebsiteTier.FREE]: FREE_FEATURES,

  [WebsiteTier.GET_ONLINE]:
    GET_ONLINE_FEATURES,

  [WebsiteTier.BUSINESS_PRO]:
    BUSINESS_PRO_FEATURES,

  [WebsiteTier.BUSINESS_GROWTH]:
    BUSINESS_GROWTH_FEATURES,
});

function freeEntitlement(): ResolvedEntitlement {
  return {
    tier: WebsiteTier.FREE,
    isPaid: false,
    features: FREE_FEATURES,
  };
}

export function isEntitlementActive(
  entitlement: EntitlementRecord,
  now: Date = new Date(),
): boolean {
  if (
    entitlement.status !==
    EntitlementStatus.ACTIVE
  ) {
    return false;
  }

  if (entitlement.revokedAt !== null) {
    return false;
  }

  const currentTime = now.getTime();

  const startsAt =
    entitlement.startsAt.getTime();

  if (
    !Number.isFinite(currentTime) ||
    !Number.isFinite(startsAt) ||
    startsAt > currentTime
  ) {
    return false;
  }

  if (entitlement.expiresAt !== null) {
    const expiresAt =
      entitlement.expiresAt.getTime();

    if (
      !Number.isFinite(expiresAt) ||
      expiresAt <= currentTime
    ) {
      return false;
    }
  }

  return true;
}

export function resolveWebsiteEntitlement(
  entitlement: EntitlementRecord | null,
  now: Date = new Date(),
): ResolvedEntitlement {
  if (!entitlement) {
    return freeEntitlement();
  }

  if (!isEntitlementActive(entitlement, now)) {
    return freeEntitlement();
  }

  if (entitlement.tier === WebsiteTier.FREE) {
    return freeEntitlement();
  }

  if (
    !Object.prototype.hasOwnProperty.call(
      TIER_FEATURES,
      entitlement.tier,
    )
  ) {
    return freeEntitlement();
  }

  return {
    tier: entitlement.tier,

    isPaid: true,

    features: TIER_FEATURES[entitlement.tier],
  };
}