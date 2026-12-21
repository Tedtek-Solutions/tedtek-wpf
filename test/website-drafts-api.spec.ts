import {
  ValidationPipe,
  type INestApplication,
} from '@nestjs/common';

import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';

import request = require('supertest');

import {
  WebsiteDraftsController,
} from '../src/website-drafts/website-drafts.controller';

import {
  WebsiteDraftsService,
} from '../src/website-drafts/website-drafts.service';

import {
  PrismaService,
} from '../src/common/prisma/prisma.service';

import {
  AuthGuard,
} from '../src/auth/guards/auth.guard';

import {
  SessionService,
} from '../src/auth/services/session.service';

describe('Website drafts API', () => {
  let app: INestApplication;

  const endpoint = '/v1/website-drafts';

  const customer = {
    id: 'customer-1',
    firstName: 'Example',
    lastName: 'Customer',
    email: 'customer@example.com',
    emailVerifiedAt: null,
  };

  const token = Buffer.alloc(32, 1)
    .toString('base64url');

  const authorization = `Bearer ${token}`;

  const input = {
    template: {
      id: 'business-modern',
      version: '1.0.0',
    },

    offerSlug: 'get-online',

    business: {
      name: 'Acme Solutions',
      industry: 'Professional Services',
      location: 'Lagos, Nigeria',
      description:
        'We provide professional consulting services to growing businesses.',
    },

    contact: {
      email: 'hello@example.com',
      phone: '',
      whatsapp: '',
    },

    branding: {
      primaryColor: '#2563eb',
      secondaryColor: '#0b1120',
    },

    services: [
      {
        name: 'Business consulting',
        description:
          'Professional consulting for growing businesses.',
      },
    ],
  };

  const websiteInput = {
    business: input.business,
    contact: input.contact,
    branding: input.branding,
    services: input.services,
  };

  const website = {
    id: 'website-draft-1',

    offerSlug: input.offerSlug,

    templateId: input.template.id,

    templateVersion: input.template.version,

    websiteInput,

    schemaVersion: 1,

    createdAt: new Date(
      '2026-12-16T09:00:00.000Z',
    ),

    updatedAt: new Date(
      '2026-12-16T09:00:00.000Z',
    ),
  };

  const sessionMock = {
    authenticate: jest.fn(),
  };

  const prismaMock = {
    websiteDraft: {
      create: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  };

  function createNotFoundError() {
    return new Prisma.PrismaClientKnownRequestError(
      'Record not found.',
      {
        code: 'P2025',
        clientVersion: '6.15.0',
      },
    );
  }

  beforeAll(async () => {
    const moduleRef =
      await Test.createTestingModule({
        controllers: [
          WebsiteDraftsController,
        ],

        providers: [
          WebsiteDraftsService,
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

    prismaMock.websiteDraft.create
      .mockResolvedValue(website);

    prismaMock.websiteDraft.findMany
      .mockResolvedValue([website]);

    prismaMock.websiteDraft.count
      .mockResolvedValue(1);

    prismaMock.websiteDraft.findUnique
      .mockResolvedValue(website);

    prismaMock.websiteDraft.update
      .mockResolvedValue(website);

    prismaMock.websiteDraft.delete
      .mockResolvedValue({
        id: website.id,
      });
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  describe('POST /v1/website-drafts', () => {
    it('creates a customer-owned website draft', async () => {
      const response = await request(
        app.getHttpServer(),
      )
        .post(endpoint)
        .set('Authorization', authorization)
        .send(input)
        .expect(201);

      expect(response.body).toMatchObject({
        success: true,

        data: {
          id: website.id,

          websiteInput,

          schemaVersion: 1,
        },
      });

      expect(
        prismaMock.websiteDraft.create,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          data: {
            customerId: customer.id,

            offerSlug: input.offerSlug,

            templateId: input.template.id,

            templateVersion:
              input.template.version,

            websiteInput,

            schemaVersion: 1,
          },
        }),
      );

      expect(
        response.headers['cache-control'],
      ).toBe('no-store');

      expect(response.body.data)
        .not.toHaveProperty('customerId');
    });

    it('supports phone-only contact information', async () => {
      const contact = {
        email: '',
        phone: '+2348012345678',
        whatsapp: '',
      };

      prismaMock.websiteDraft.create
        .mockResolvedValueOnce({
          ...website,

          websiteInput: {
            ...websiteInput,
            contact,
          },
        });

      await request(app.getHttpServer())
        .post(endpoint)
        .set('Authorization', authorization)
        .send({
          ...input,
          contact,
        })
        .expect(201);

      expect(
        prismaMock.websiteDraft.create,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            websiteInput: {
              ...websiteInput,
              contact,
            },
          }),
        }),
      );
    });

    it.each([
      [
        'empty services',
        {
          ...input,
          services: [],
        },
      ],

      [
        'unsupported template',
        {
          ...input,
          template: {
            id: 'unknown-template',
            version: '1.0.0',
          },
        },
      ],

      [
        'unsupported offer',
        {
          ...input,
          offerSlug: 'unknown-offer',
        },
      ],

      [
        'customer ownership manipulation',
        {
          ...input,
          customerId: 'another-customer',
        },
      ],

      [
        'unsupported contact fields',
        {
          ...input,
          contact: {
            ...input.contact,
            fullName: 'Example Customer',
          },
        },
      ],

      [
        'missing contact methods',
        {
          ...input,
          contact: {
            email: '',
            phone: '',
            whatsapp: '',
          },
        },
      ],
    ])(
      'rejects %s',
      async (_description, body) => {
        await request(app.getHttpServer())
          .post(endpoint)
          .set('Authorization', authorization)
          .send(body)
          .expect(400);

        expect(
          prismaMock.websiteDraft.create,
        ).not.toHaveBeenCalled();
      },
    );
  });

  describe('GET /v1/website-drafts', () => {
    it('lists only the authenticated customer drafts', async () => {
      const response = await request(
        app.getHttpServer(),
      )
        .get(endpoint)
        .set('Authorization', authorization)
        .expect(200);

      expect(response.body.meta).toEqual({
        page: 1,
        limit: 20,
        total: 1,
        totalPages: 1,
      });

      expect(
        prismaMock.websiteDraft.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            customerId: customer.id,
          },

          skip: 0,

          take: 20,
        }),
      );

      expect(
        prismaMock.websiteDraft.count,
      ).toHaveBeenCalledWith({
        where: {
          customerId: customer.id,
        },
      });
    });

    it('supports pagination', async () => {
      prismaMock.websiteDraft.count
        .mockResolvedValueOnce(25);

      const response = await request(
        app.getHttpServer(),
      )
        .get(`${endpoint}?page=2&limit=12`)
        .set('Authorization', authorization)
        .expect(200);

      expect(response.body.meta).toEqual({
        page: 2,
        limit: 12,
        total: 25,
        totalPages: 3,
      });

      expect(
        prismaMock.websiteDraft.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 12,
          take: 12,
        }),
      );
    });

    it('returns an empty collection for new customers', async () => {
      prismaMock.websiteDraft.findMany
        .mockResolvedValueOnce([]);

      prismaMock.websiteDraft.count
        .mockResolvedValueOnce(0);

      const response = await request(
        app.getHttpServer(),
      )
        .get(endpoint)
        .set('Authorization', authorization)
        .expect(200);

      expect(response.body.data).toEqual([]);

      expect(response.body.meta).toEqual({
        page: 1,
        limit: 20,
        total: 0,
        totalPages: 0,
      });
    });

    it('rejects invalid pagination', async () => {
      await request(app.getHttpServer())
        .get(`${endpoint}?page=0&limit=100`)
        .set('Authorization', authorization)
        .expect(400);

      expect(
        prismaMock.websiteDraft.findMany,
      ).not.toHaveBeenCalled();
    });
  });

  describe('GET /v1/website-drafts/:id', () => {
    it('retrieves a customer-owned website', async () => {
      const response = await request(
        app.getHttpServer(),
      )
        .get(`${endpoint}/${website.id}`)
        .set('Authorization', authorization)
        .expect(200);

      expect(response.body.data.id)
        .toBe(website.id);

      expect(
        prismaMock.websiteDraft.findUnique,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: website.id,

            customerId: customer.id,
          },
        }),
      );
    });

    it('returns not found for an inaccessible website', async () => {
      prismaMock.websiteDraft.findUnique
        .mockResolvedValueOnce(null);

      await request(app.getHttpServer())
        .get(`${endpoint}/${website.id}`)
        .set('Authorization', authorization)
        .expect(404);
    });
  });

  describe('PUT /v1/website-drafts/:id', () => {
    it('updates an existing customer-owned website', async () => {
      const updatedInput = {
        ...input,

        business: {
          ...input.business,
          name: 'Acme Digital Solutions',
        },
      };

      const updatedWebsiteInput = {
        ...websiteInput,

        business: updatedInput.business,
      };

      prismaMock.websiteDraft.update
        .mockResolvedValueOnce({
          ...website,

          websiteInput: updatedWebsiteInput,
        });

      const response = await request(
        app.getHttpServer(),
      )
        .put(`${endpoint}/${website.id}`)
        .set('Authorization', authorization)
        .send(updatedInput)
        .expect(200);

      expect(response.body.data.id)
        .toBe(website.id);

      expect(
        response.body.data.websiteInput.business.name,
      ).toBe('Acme Digital Solutions');

      expect(
        prismaMock.websiteDraft.update,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: website.id,

            customerId: customer.id,
          },

          data: expect.objectContaining({
            websiteInput: updatedWebsiteInput,
          }),
        }),
      );

      expect(
        prismaMock.websiteDraft.create,
      ).not.toHaveBeenCalled();
    });

    it('rejects updates to inaccessible websites', async () => {
      prismaMock.websiteDraft.update
        .mockRejectedValueOnce(
          createNotFoundError(),
        );

      await request(app.getHttpServer())
        .put(`${endpoint}/${website.id}`)
        .set('Authorization', authorization)
        .send(input)
        .expect(404);
    });
  });

  describe('DELETE /v1/website-drafts/:id', () => {
    it('deletes a customer-owned website', async () => {
      const response = await request(
        app.getHttpServer(),
      )
        .delete(`${endpoint}/${website.id}`)
        .set('Authorization', authorization)
        .expect(200);

      expect(response.body).toEqual({
        success: true,

        message:
          'Website draft deleted successfully.',

        data: null,
      });

      expect(
        prismaMock.websiteDraft.delete,
      ).toHaveBeenCalledWith({
        where: {
          id: website.id,

          customerId: customer.id,
        },

        select: {
          id: true,
        },
      });
    });

    it('rejects deletion of inaccessible websites', async () => {
      prismaMock.websiteDraft.delete
        .mockRejectedValueOnce(
          createNotFoundError(),
        );

      await request(app.getHttpServer())
        .delete(`${endpoint}/${website.id}`)
        .set('Authorization', authorization)
        .expect(404);
    });
  });

  describe('Authentication enforcement', () => {
    it.each([
      ['post', endpoint],
      ['get', endpoint],
      ['get', `${endpoint}/${website.id}`],
      ['put', `${endpoint}/${website.id}`],
      ['delete', `${endpoint}/${website.id}`],
    ] as const)(
      'rejects anonymous %s requests to %s',
      async (method, path) => {
        const httpRequest =
          request(app.getHttpServer())[method](path);

        if (
          method === 'post' ||
          method === 'put'
        ) {
          httpRequest.send(input);
        }

        await httpRequest.expect(401);

        expect(
          sessionMock.authenticate,
        ).not.toHaveBeenCalled();

        expect(
          prismaMock.websiteDraft.create,
        ).not.toHaveBeenCalled();

        expect(
          prismaMock.websiteDraft.findMany,
        ).not.toHaveBeenCalled();

        expect(
          prismaMock.websiteDraft.count,
        ).not.toHaveBeenCalled();

        expect(
          prismaMock.websiteDraft.findUnique,
        ).not.toHaveBeenCalled();

        expect(
          prismaMock.websiteDraft.update,
        ).not.toHaveBeenCalled();

        expect(
          prismaMock.websiteDraft.delete,
        ).not.toHaveBeenCalled();
      },
    );

    it('rejects expired or revoked sessions', async () => {
      sessionMock.authenticate
        .mockResolvedValueOnce(null);

      await request(app.getHttpServer())
        .get(endpoint)
        .set('Authorization', authorization)
        .expect(401);

      expect(
        prismaMock.websiteDraft.findMany,
      ).not.toHaveBeenCalled();
    });
  });
});