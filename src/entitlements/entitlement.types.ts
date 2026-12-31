import type {
  EntitlementStatus,
  WebsiteTier,
} from '@prisma/client';

export interface WebsiteFeatures {
  readonly maxPages: number;

  readonly canPublish: boolean;

  readonly canEditWebsite: boolean;

  readonly canUseTedtekSubdomain: boolean;

  readonly canUseWhatsApp: boolean;

  readonly canRemoveBranding: boolean;

  readonly canConnectCustomDomain: boolean;

  readonly canUseEnquiryForms: boolean;

  readonly canConfigureSeo: boolean;

  readonly canAccessAnalytics: boolean;

  readonly canUsePremiumTemplates: boolean;

  readonly canManageLeads: boolean;
}

export interface EntitlementRecord {
  tier: WebsiteTier;

  status: EntitlementStatus;

  startsAt: Date;

  expiresAt: Date | null;

  revokedAt: Date | null;
}

export interface ResolvedEntitlement {
  tier: WebsiteTier;

  isPaid: boolean;

  features: WebsiteFeatures;
}

export type WebsiteFeature = Exclude<
  keyof WebsiteFeatures,
  'maxPages'
>;