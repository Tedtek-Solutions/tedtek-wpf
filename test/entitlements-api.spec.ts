import {
  ValidationPipe,
  type INestApplication,
} from '@nestjs/common';

import {
  Test,
} from '@nestjs/testing';

import {
  EntitlementStatus,
  WebsiteTier,
} from '@prisma/client';

import request = require('supertest');

import {
  EntitlementsController,
} from '../src/entitlements/entitlements.controller';

import {
  EntitlementsService,
  entitlementSelect,
} from '../src/entitlements/entitlements.service';

import {
  PrismaService,
} from '../src/common/prisma/prisma.service';

import {
  AuthGuard,
} from '../src/auth/guards/auth.guard';

import {
  SessionService,
} from '../src/auth/services/session.service';

describe('Website entitlement API', () => {
  let app: INestApplication;

  const websiteDraftId = 'draft-1';

  const endpoint =
    `/v1/website-drafts/${websiteDraftId}/entitlement`;

  const token = Buffer.alloc(32, 1)
    .toString('base64url');

  const authorization = `Bearer ${token}`;

  const customer = {
    id: 'customer-1',
    firstName: 'Test',
    lastName: 'Customer',
    email: 'customer@example.com',
    emailVerifiedAt: null,
  };

  const prismaMock = {
    websiteDraft: {
      findUnique: jest.fn(),
    },
  };

  const sessionMock = {
    authenticate: jest.fn(),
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
    const moduleRef =
      await Test.createTestingModule({
        controllers: [
          EntitlementsController,
        ],

        providers: [
          EntitlementsService,
          AuthGuard,

          {
            provide: PrismaService,
            useValue: prismaMock,
          },

          {
            provide: SessionService,
            useValue: sessionMock,
          },
        ],
      }).compile();

    app = moduleRef.createNestApplication();

    app.setGlobalPrefix('v1');

    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
        forbidNonWhitelisted: true,
      }),
    );

    await app.init();
  });

  beforeEach(() => {
    jest.resetAllMocks();

    sessionMock.authenticate.mockResolvedValue({
      sessionId: 'session-1',
      customer,

      expiresAt: new Date(
        Date.now() + 60_000,
      ),
    });

    prismaMock.websiteDraft.findUnique
      .mockResolvedValue({
        entitlement: null,
      });
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it('requires authentication', async () => {
    await request(app.getHttpServer())
      .get(endpoint)
      .expect(401);

    expect(
      prismaMock.websiteDraft.findUnique,
    ).not.toHaveBeenCalled();
  });

  it('rejects expired sessions', async () => {
    sessionMock.authenticate
      .mockResolvedValueOnce(null);

    await request(app.getHttpServer())
      .get(endpoint)
      .set('Authorization', authorization)
      .expect(401);

    expect(
      prismaMock.websiteDraft.findUnique,
    ).not.toHaveBeenCalled();
  });

  it('rejects malformed authorization tokens', async () => {
    await request(app.getHttpServer())
      .get(endpoint)
      .set('Authorization', 'Bearer invalid')
      .expect(401);

    expect(
      sessionMock.authenticate,
    ).not.toHaveBeenCalled();
  });

  it('retrieves a free website entitlement', async () => {
    const response =
      await request(app.getHttpServer())
        .get(endpoint)
        .set('Authorization', authorization)
        .expect(200)
        .expect('Cache-Control', 'no-store');

    expect(response.body).toEqual({
      success: true,

      data: {
        websiteDraftId,

        tier: WebsiteTier.FREE,

        isPaid: false,

        features: {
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
        },
      },
    });
  });

  it('enforces website ownership', async () => {
    await request(app.getHttpServer())
      .get(endpoint)
      .set('Authorization', authorization)
      .expect(200);

    expect(
      prismaMock.websiteDraft.findUnique,
    ).toHaveBeenCalledWith({
      where: {
        id: websiteDraftId,
        customerId: customer.id,
      },

      select: {
        entitlement: {
          select: entitlementSelect,
        },
      },
    });
  });

  it('rejects websites belonging to another customer', async () => {
    prismaMock.websiteDraft.findUnique
      .mockResolvedValueOnce(null);

    await request(app.getHttpServer())
      .get(endpoint)
      .set('Authorization', authorization)
      .expect(404);
  });

  it('rejects invalid website identifiers', async () => {
    await request(app.getHttpServer())
      .get('/v1/website-drafts/invalid.id/entitlement')
      .set('Authorization', authorization)
      .expect(400);

    expect(
      prismaMock.websiteDraft.findUnique,
    ).not.toHaveBeenCalled();
  });

  it('rejects excessively long website identifiers', async () => {
    const invalidId = 'a'.repeat(129);

    await request(app.getHttpServer())
      .get(
        `/v1/website-drafts/${invalidId}/entitlement`,
      )
      .set('Authorization', authorization)
      .expect(400);

    expect(
      prismaMock.websiteDraft.findUnique,
    ).not.toHaveBeenCalled();
  });

  it.each([
    WebsiteTier.GET_ONLINE,
    WebsiteTier.BUSINESS_PRO,
    WebsiteTier.BUSINESS_GROWTH,
  ])(
    'returns active %s entitlements',
    async (tier) => {
      prismaMock.websiteDraft.findUnique
        .mockResolvedValueOnce({
          entitlement: activeEntitlement(tier),
        });

      const response =
        await request(app.getHttpServer())
          .get(endpoint)
          .set('Authorization', authorization)
          .expect(200);

      expect(response.body.data).toMatchObject({
        websiteDraftId,
        tier,
        isPaid: true,

        features: {
          canRemoveBranding: true,
          canConnectCustomDomain: true,
        },
      });
    },
  );

  it.each([
    EntitlementStatus.SUSPENDED,
    EntitlementStatus.REVOKED,
    EntitlementStatus.EXPIRED,
  ])(
    'returns free permissions for %s entitlements',
    async (status) => {
      prismaMock.websiteDraft.findUnique
        .mockResolvedValueOnce({
          entitlement: {
            ...activeEntitlement(),
            status,
          },
        });

      const response =
        await request(app.getHttpServer())
          .get(endpoint)
          .set('Authorization', authorization)
          .expect(200);

      expect(response.body.data).toMatchObject({
        tier: WebsiteTier.FREE,
        isPaid: false,

        features: {
          canRemoveBranding: false,
          canConnectCustomDomain: false,
        },
      });
    },
  );

  it('resolves expired access dynamically', async () => {
    prismaMock.websiteDraft.findUnique
      .mockResolvedValueOnce({
        entitlement: {
          ...activeEntitlement(),

          expiresAt: new Date(
            Date.now() - 1,
          ),
        },
      });

    const response =
      await request(app.getHttpServer())
        .get(endpoint)
        .set('Authorization', authorization)
        .expect(200);

    expect(response.body.data.tier).toBe(
      WebsiteTier.FREE,
    );
  });

  it('does not expose internal entitlement records', async () => {
    prismaMock.websiteDraft.findUnique
      .mockResolvedValueOnce({
        entitlement: {
          ...activeEntitlement(),

          id: 'entitlement-1',
          source: 'MANUAL',
        },
      });

    const response =
      await request(app.getHttpServer())
        .get(endpoint)
        .set('Authorization', authorization)
        .expect(200);

    const data = response.body.data;

    expect(data).not.toHaveProperty('id');
    expect(data).not.toHaveProperty('source');
    expect(data).not.toHaveProperty('customerId');
    expect(data).not.toHaveProperty('revokedAt');
    expect(data).not.toHaveProperty('token');
    expect(data).not.toHaveProperty('email');
  });

  it('ignores customer-supplied tier overrides', async () => {
    const response =
      await request(app.getHttpServer())
        .get(
          `${endpoint}?tier=BUSINESS_GROWTH`,
        )
        .set('Authorization', authorization)
        .expect(200);

    expect(response.body.data.tier).toBe(
      WebsiteTier.FREE,
    );

    expect(response.body.data.isPaid).toBe(
      false,
    );
  });

  it('allows unverified customers to inspect their plan', async () => {
    await request(app.getHttpServer())
      .get(endpoint)
      .set('Authorization', authorization)
      .expect(200);
  });
});