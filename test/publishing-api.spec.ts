import {
  ValidationPipe,
  type INestApplication,
} from '@nestjs/common';

import { Test } from '@nestjs/testing';
import {
  Prisma,
  PublicationStatus,
  EntitlementStatus,
  WebsiteTier,
} from '@prisma/client';

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import request = require('supertest');

import { PublishingController } from '../src/publishing/publishing.controller';
import { PublicWebsitesController } from '../src/publishing/public-websites.controller';
import { PublishingService } from '../src/publishing/publishing.service';

import { PrismaService } from '../src/common/prisma/prisma.service';
import { PreviewService } from '../src/generation/preview/preview.service';

import { AuthGuard } from '../src/auth/guards/auth.guard';
import { SessionService } from '../src/auth/services/session.service';

describe('Publishing API', () => {
  let app: INestApplication;

  const flag = 'REQUIRE_VERIFIED_EMAIL_TO_PUBLISH';
  const originalFlag = process.env[flag];

  afterEach(() => {
    if (originalFlag === undefined) {
      delete process.env[flag];
    } else {
      process.env[flag] = originalFlag;
    }
  });

  const endpoint = '/v1/website-drafts/draft-1';

  const authorization =
    `Bearer ${Buffer.alloc(32, 1).toString('base64url')}`;

  const customer = {
    id: 'customer-1',
    firstName: 'Test',
    lastName: 'Customer',
    email: 'customer@example.com',
    emailVerifiedAt: null,
  };

  const input = JSON.parse(
    readFileSync(
      join(__dirname, 'fixtures/preview-request.json'),
      'utf8',
    ),
  );

  const draft = {
    id: 'draft-1',
    customerId: customer.id,
    customer: { emailVerifiedAt: new Date() },
    offerSlug: input.offerSlug,
    templateId: input.template.id,
    templateVersion: input.template.version,
    schemaVersion: 1,
    publication: null,
    entitlement: null,

    websiteInput: {
      business: input.business,
      contact: input.contact,
      branding: input.branding,
      services: input.services,
    },
  };

  const publication = {
    id: 'publication-1',
    websiteDraftId: draft.id,
    slug: 'acme-solutions',
    status: PublicationStatus.PUBLISHED,
    templateId: draft.templateId,
    templateVersion: draft.templateVersion,
    publishedAt: new Date(),
    createdAt: new Date(),
    updatedAt: new Date(),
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

  const tx = {
    websiteDraft: {
      findUnique: jest.fn(),
    },

    publishedWebsite: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      upsert: jest.fn(),
      update: jest.fn(),
    },
  };

  const prismaMock = {
    ...tx,

    $transaction: jest.fn(),
  };

  const sessionMock = {
    authenticate: jest.fn(),
  };

  const previewMock = {
    generate: jest.fn(),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [
        PublishingController,
        PublicWebsitesController,
      ],

      providers: [
        PublishingService,
        AuthGuard,

        {
          provide: PrismaService,
          useValue: prismaMock,
        },

        {
          provide: PreviewService,
          useValue: previewMock,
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
    process.env[flag] = 'true';

    sessionMock.authenticate.mockResolvedValue({
      sessionId: 'session-1',
      customer,
      expiresAt: new Date(Date.now() + 60_000),
    });

    prismaMock.$transaction.mockImplementation(
      async (
        operation: (client: typeof tx) => Promise<unknown>,
      ) => operation(tx),
    );

    tx.websiteDraft.findUnique.mockResolvedValue(draft);

    tx.publishedWebsite.findMany.mockResolvedValue([]);

    tx.publishedWebsite.findUnique.mockResolvedValue(null);

    tx.publishedWebsite.upsert.mockResolvedValue(publication);

    previewMock.generate.mockReturnValue({
      success: true,

      data: {
        html: '<!DOCTYPE html><html>Website</html>',
      },
    });
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  describe('Authenticated publication endpoints', () => {
    it('protects all publication endpoints', async () => {
      await request(app.getHttpServer())
        .get(`${endpoint}/publication`)
        .expect(401);

      await request(app.getHttpServer())
        .post(`${endpoint}/publish`)
        .send({ slug: 'acme-solutions' })
        .expect(401);

      await request(app.getHttpServer())
        .post(`${endpoint}/unpublish`)
        .expect(401);
    });

    it('publishes when the database confirms verification despite a stale session', async () => {
      const response = await request(app.getHttpServer())
        .post(`${endpoint}/publish`)
        .set('Authorization', authorization)
        .send({ slug: 'Acme-Solutions' })
        .expect(200)
        .expect('Cache-Control', 'no-store');

      expect(response.body.data).toMatchObject({
        slug: 'acme-solutions',
        status: 'PUBLISHED',
      });

      expect(response.body.data).not.toHaveProperty('html');

      expect(
        tx.websiteDraft.findUnique,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          include: expect.objectContaining({
            customer: { select: { emailVerifiedAt: true } },
          }),
          where: {
            id: 'draft-1',
            customerId: 'customer-1',
          },
        }),
      );

      expect(previewMock.generate).toHaveBeenCalledWith(
        expect.objectContaining({
          offerSlug: 'get-online',
        }),
        'published',
        {
          removeTedtekBranding: false,
        },
      );

      expect(
        tx.publishedWebsite.upsert,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          create: expect.objectContaining({
            websiteDraftId: 'draft-1',
            slug: 'acme-solutions',
            status: PublicationStatus.PUBLISHED,
            html: '<!DOCTYPE html><html>Website</html>',
          }),
        }),
      );
    });

    it.each([
      { action: 'publish', existing: null },
      { action: 'republish', existing: { slug: publication.slug } },
    ])('blocks $action when the database email is unverified', async ({ existing }) => {
      // Even a stale verified session must not override current database state.
      sessionMock.authenticate.mockResolvedValueOnce({
        sessionId: 'session-1',
        customer: { ...customer, emailVerifiedAt: new Date() },
        expiresAt: new Date(Date.now() + 60_000),
      });

      tx.websiteDraft.findUnique.mockResolvedValueOnce({
        ...draft,
        customer: { emailVerifiedAt: null },
        publication: existing,
      });

      const response = await request(app.getHttpServer())
        .post(`${endpoint}/publish`)
        .set('Authorization', authorization)
        .send({ slug: publication.slug })
        .expect(403);

      expect(response.body).toMatchObject({
        statusCode: 403,
        code: 'EMAIL_VERIFICATION_REQUIRED',
      });
      expect(previewMock.generate).not.toHaveBeenCalled();
      expect(tx.publishedWebsite.upsert).not.toHaveBeenCalled();
      expect(tx.publishedWebsite.update).not.toHaveBeenCalled();
    });

    it.each(['false', 'unset'])(
      'allows unverified publishing during rollout with the flag %s',
      async (setting) => {
        if (setting === 'unset') {
          delete process.env[flag];
        } else {
          process.env[flag] = setting;
        }

        tx.websiteDraft.findUnique.mockResolvedValueOnce({
          ...draft,
          customer: { emailVerifiedAt: null },
        });

        await request(app.getHttpServer())
          .post(`${endpoint}/publish`)
          .set('Authorization', authorization)
          .send({ slug: publication.slug })
          .expect(200);

        expect(tx.publishedWebsite.upsert).toHaveBeenCalledTimes(1);
      },
    );

    it('rejects reserved subdomains', async () => {
      await request(app.getHttpServer())
        .post(`${endpoint}/publish`)
        .set('Authorization', authorization)
        .send({ slug: 'admin' })
        .expect(400);

      expect(
        prismaMock.$transaction,
      ).not.toHaveBeenCalled();
    });

    it('rejects customer-supplied HTML', async () => {
      await request(app.getHttpServer())
        .post(`${endpoint}/publish`)
        .set('Authorization', authorization)
        .send({
          slug: 'acme-solutions',
          html: '<script>alert(1)</script>',
        })
        .expect(400);

      expect(previewMock.generate).not.toHaveBeenCalled();
    });

    it('rejects drafts not owned by the customer', async () => {
      tx.websiteDraft.findUnique.mockResolvedValue(null);

      await request(app.getHttpServer())
        .post(`${endpoint}/publish`)
        .set('Authorization', authorization)
        .send({ slug: 'acme-solutions' })
        .expect(404);

      expect(
        tx.publishedWebsite.upsert,
      ).not.toHaveBeenCalled();
    });

    it('enforces the free publication limit', async () => {
      tx.publishedWebsite.findMany.mockResolvedValue([
        {
          websiteDraft: {
            entitlement: null,
          },
        },
      ]);

      const response =
        await request(app.getHttpServer())
          .post(`${endpoint}/publish`)
          .set('Authorization', authorization)
          .send({
            slug: 'acme-solutions',
          })
          .expect(409);

      expect(response.body).toMatchObject({
        code: 'FREE_WEBSITE_LIMIT_REACHED',
      });

      expect(
        tx.publishedWebsite.upsert,
      ).not.toHaveBeenCalled();

      expect(
        previewMock.generate,
      ).not.toHaveBeenCalled();
    });

    it('allows free publishing when only paid websites exist', async () => {
      tx.publishedWebsite.findMany.mockResolvedValue([
        {
          websiteDraft: {
            entitlement: activeEntitlement(),
          },
        },

        {
          websiteDraft: {
            entitlement: activeEntitlement(
              WebsiteTier.BUSINESS_PRO,
            ),
          },
        },
      ]);

      await request(app.getHttpServer())
        .post(`${endpoint}/publish`)
        .set('Authorization', authorization)
        .send({
          slug: 'acme-solutions',
        })
        .expect(200);

      expect(
        tx.publishedWebsite.upsert,
      ).toHaveBeenCalledTimes(1);
    });

    it.each([
      WebsiteTier.GET_ONLINE,
      WebsiteTier.BUSINESS_PRO,
      WebsiteTier.BUSINESS_GROWTH,
    ])(
      'allows %s publishing without consuming the free allowance',
      async (tier) => {
        tx.websiteDraft.findUnique.mockResolvedValue({
          ...draft,
          entitlement: activeEntitlement(tier),
        });

        tx.publishedWebsite.findMany.mockResolvedValue([
          {
            websiteDraft: {
              entitlement: null,
            },
          },
        ]);

        await request(app.getHttpServer())
          .post(`${endpoint}/publish`)
          .set('Authorization', authorization)
          .send({
            slug: 'acme-solutions',
          })
          .expect(200);

        expect(previewMock.generate).toHaveBeenCalledWith(
          expect.anything(),
          'published',
          {
            removeTedtekBranding: true,
          },
        );

        expect(
          tx.publishedWebsite.findMany,
        ).not.toHaveBeenCalled();

        expect(
          tx.publishedWebsite.upsert,
        ).toHaveBeenCalledTimes(1);
      },
    );

    it('rejects additional free websites alongside paid websites', async () => {
      tx.publishedWebsite.findMany.mockResolvedValue([
        {
          websiteDraft: {
            entitlement: activeEntitlement(),
          },
        },

        {
          websiteDraft: {
            entitlement: null,
          },
        },
      ]);

      await request(app.getHttpServer())
        .post(`${endpoint}/publish`)
        .set('Authorization', authorization)
        .send({
          slug: 'acme-solutions',
        })
        .expect(409);

      expect(
        tx.publishedWebsite.upsert,
      ).not.toHaveBeenCalled();
    });

    it('excludes the current website from the free publication check', async () => {
      tx.websiteDraft.findUnique.mockResolvedValue({
        ...draft,

        publication: {
          slug: 'acme-solutions',
        },
      });

      await request(app.getHttpServer())
        .post(`${endpoint}/publish`)
        .set('Authorization', authorization)
        .send({
          slug: 'acme-solutions',
        })
        .expect(200);

      expect(
        tx.publishedWebsite.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            status: PublicationStatus.PUBLISHED,

            websiteDraftId: {
              not: draft.id,
            },

            websiteDraft: {
              customerId: customer.id,
            },
          },
        }),
      );
    });

    it('retrieves entitlement information during publishing', async () => {
      await request(app.getHttpServer())
        .post(`${endpoint}/publish`)
        .set('Authorization', authorization)
        .send({
          slug: 'acme-solutions',
        })
        .expect(200);

      expect(
        tx.websiteDraft.findUnique,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          include: expect.objectContaining({
            entitlement: {
              select: {
                tier: true,
                status: true,
                startsAt: true,
                expiresAt: true,
                revokedAt: true,
              },
            },
          }),
        }),
      );
    });

    it.each([
      EntitlementStatus.EXPIRED,
      EntitlementStatus.SUSPENDED,
      EntitlementStatus.REVOKED,
    ])(
      'enforces free limits for %s entitlements',
      async (status) => {
        tx.websiteDraft.findUnique.mockResolvedValue({
          ...draft,

          entitlement: {
            ...activeEntitlement(),
            status,
          },
        });

        tx.publishedWebsite.findMany.mockResolvedValue([
          {
            websiteDraft: {
              entitlement: null,
            },
          },
        ]);

        await request(app.getHttpServer())
          .post(`${endpoint}/publish`)
          .set('Authorization', authorization)
          .send({
            slug: 'acme-solutions',
          })
          .expect(409);

        expect(
          tx.publishedWebsite.upsert,
        ).not.toHaveBeenCalled();
      },
    );

    it('enforces free limits after automatic expiration', async () => {
      tx.websiteDraft.findUnique.mockResolvedValue({
        ...draft,

        entitlement: {
          ...activeEntitlement(),

          expiresAt: new Date(
            Date.now() - 1,
          ),
        },
      });

      tx.publishedWebsite.findMany.mockResolvedValue([
        {
          websiteDraft: {
            entitlement: null,
          },
        },
      ]);

      await request(app.getHttpServer())
        .post(`${endpoint}/publish`)
        .set('Authorization', authorization)
        .send({
          slug: 'acme-solutions',
        })
        .expect(409);

      expect(
        tx.publishedWebsite.upsert,
      ).not.toHaveBeenCalled();
    });

    it('counts expired published websites against the free allowance', async () => {
      tx.publishedWebsite.findMany.mockResolvedValue([
        {
          websiteDraft: {
            entitlement: {
              ...activeEntitlement(),

              expiresAt: new Date(
                Date.now() - 1,
              ),
            },
          },
        },
      ]);

      await request(app.getHttpServer())
        .post(`${endpoint}/publish`)
        .set('Authorization', authorization)
        .send({
          slug: 'acme-solutions',
        })
        .expect(409);

      expect(
        tx.publishedWebsite.upsert,
      ).not.toHaveBeenCalled();
    });

    it('rejects customer-supplied entitlement manipulation', async () => {
      await request(app.getHttpServer())
        .post(`${endpoint}/publish`)
        .set('Authorization', authorization)
        .send({
          slug: 'acme-solutions',

          entitlement: {
            tier: 'BUSINESS_GROWTH',
            status: 'ACTIVE',
          },
        })
        .expect(400);

      expect(
        tx.publishedWebsite.upsert,
      ).not.toHaveBeenCalled();
    });

    it('requires email verification even for paid websites', async () => {
      process.env[flag] = 'true';

      tx.websiteDraft.findUnique.mockResolvedValue({
        ...draft,

        customer: {
          emailVerifiedAt: null,
        },

        entitlement: activeEntitlement(
          WebsiteTier.BUSINESS_GROWTH,
        ),
      });

      await request(app.getHttpServer())
        .post(`${endpoint}/publish`)
        .set('Authorization', authorization)
        .send({
          slug: 'acme-solutions',
        })
        .expect(403);

      expect(
        tx.publishedWebsite.upsert,
      ).not.toHaveBeenCalled();
    });

    it('rejects duplicate subdomains', async () => {
      tx.publishedWebsite.upsert.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError(
          'Unique constraint failed.',
          {
            code: 'P2002',
            clientVersion: '6.19.3',
          },
        ),
      );

      await request(app.getHttpServer())
        .post(`${endpoint}/publish`)
        .set('Authorization', authorization)
        .send({ slug: 'acme-solutions' })
        .expect(409);
    });

    it('does not allow subdomain renaming', async () => {
      tx.websiteDraft.findUnique.mockResolvedValue({
        ...draft,

        publication: {
          slug: 'existing-site',
        },
      });

      await request(app.getHttpServer())
        .post(`${endpoint}/publish`)
        .set('Authorization', authorization)
        .send({ slug: 'new-site' })
        .expect(409);
    });

    it('allows an unverified owner to retrieve publication metadata', async () => {
      tx.websiteDraft.findUnique.mockResolvedValue({
        publication,
      });

      const response = await request(app.getHttpServer())
        .get(`${endpoint}/publication`)
        .set('Authorization', authorization)
        .expect(200);

      expect(response.body.data.slug).toBe('acme-solutions');
      expect(response.body.data).not.toHaveProperty('html');
    });

    it('allows an unverified owner to unpublish', async () => {
      tx.publishedWebsite.update.mockResolvedValue({
        ...publication,
        status: PublicationStatus.UNPUBLISHED,
      });

      const response = await request(app.getHttpServer())
        .post(`${endpoint}/unpublish`)
        .set('Authorization', authorization)
        .expect(200);

      expect(response.body.data.status).toBe('UNPUBLISHED');

      expect(
        tx.publishedWebsite.update,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            websiteDraftId: 'draft-1',

            websiteDraft: {
              customerId: 'customer-1',
            },
          },

          data: {
            status: PublicationStatus.UNPUBLISHED,
          },
        }),
      );
    });
  });

  describe('Public website delivery', () => {
    it('serves published websites without authentication', async () => {
      tx.publishedWebsite.findUnique.mockResolvedValue({
        slug: 'acme-solutions',
        html: '<!DOCTYPE html><html>Website</html>',
        publishedAt: new Date(),
      });

      const response = await request(app.getHttpServer())
        .get('/v1/public-websites/acme-solutions')
        .expect(200)
        .expect('Cache-Control', 'no-store')
        .expect('X-Content-Type-Options', 'nosniff')
        .expect('X-Robots-Tag', 'noindex');

      expect(response.body).toMatchObject({
        success: true,

        data: {
          slug: 'acme-solutions',
          html: '<!DOCTYPE html><html>Website</html>',
        },
      });

      expect(
        tx.publishedWebsite.findUnique,
      ).toHaveBeenCalledWith({
        where: {
          slug: 'acme-solutions',
          status: PublicationStatus.PUBLISHED,
        },

        select: {
          slug: true,
          html: true,
          publishedAt: true,
        },
      });

      expect(
        sessionMock.authenticate,
      ).not.toHaveBeenCalled();
    });

    it('returns 404 for unavailable websites', async () => {
      tx.publishedWebsite.findUnique.mockResolvedValue(null);

      await request(app.getHttpServer())
        .get('/v1/public-websites/unavailable-site')
        .expect(404);
    });

    it('does not resolve reserved subdomains', async () => {
      await request(app.getHttpServer())
        .get('/v1/public-websites/admin')
        .expect(404);

      expect(
        tx.publishedWebsite.findUnique,
      ).not.toHaveBeenCalled();
    });
  });
});