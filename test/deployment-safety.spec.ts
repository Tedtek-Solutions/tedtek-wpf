import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import request = require('supertest');

import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { WordpressService } from '../src/wordpress/wordpress.service';

describe('Deployment safety (application routes)', () => {
  let app: INestApplication;
  const previewRequest = JSON.parse(
    readFileSync(join(__dirname, 'fixtures/preview-request.json'), 'utf8'),
  );

  const prismaMock = {
    $queryRaw: jest.fn(),
    project: {
      create: jest.fn(),
      findUnique: jest.fn(),
    },
    websiteDraft: {
      create: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  };

  const wordpressMock = {
    configureSite: jest.fn(),
    syncPages: jest.fn(),
    syncProperties: jest.fn(),
    syncTestimonials: jest.fn(),
    syncTeam: jest.fn(),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prismaMock)
      .overrideProvider(WordpressService)
      .useValue(wordpressMock)
      .compile();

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
    prismaMock.$queryRaw.mockResolvedValue([{ '?column?': 1 }]);
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  it('does not mount legacy creation, detail or status routes', async () => {
    const server = app.getHttpServer();
    await request(server).post('/v1/projects').send(previewRequest).expect(404);
    await request(server).get('/v1/projects/example').expect(404);
    await request(server).get('/v1/projects/example/status').expect(404);

    expect(prismaMock.project.create).not.toHaveBeenCalled();
    expect(prismaMock.project.findUnique).not.toHaveBeenCalled();
    for (const operation of Object.values(wordpressMock)) {
      expect(operation).not.toHaveBeenCalled();
    }
  });

  it('keeps public website previews available without provisioning', async () => {
    const response = await request(app.getHttpServer())
      .post('/v1/generation/preview')
      .send(previewRequest)
      .expect(200);

    expect(response.body).toMatchObject({
      success: true,
      data: {
        offerSlug: 'get-online',
        html: expect.any(String),
      },
    });
    expect(response.body.data.html).toContain('Acme Solutions');
    expect(prismaMock.project.create).not.toHaveBeenCalled();
    for (const operation of Object.values(wordpressMock)) {
      expect(operation).not.toHaveBeenCalled();
    }
  });

  it('keeps catalog and templates available', async () => {
    await request(app.getHttpServer()).get('/v1/catalog').expect(200);
    await request(app.getHttpServer()).get('/v1/templates').expect(200);
  });

  it('keeps customer drafts and account details protected', async () => {
    const server = app.getHttpServer();
    await request(server).get('/v1/auth/me').expect(401);
    await request(server).get('/v1/website-drafts').expect(401);
    await request(server)
      .post('/v1/website-drafts')
      .send(previewRequest)
      .expect(401);
    await request(server).get('/v1/website-drafts/example').expect(401);
    await request(server)
      .put('/v1/website-drafts/example')
      .send(previewRequest)
      .expect(401);
    await request(server).delete('/v1/website-drafts/example').expect(401);

    for (const operation of Object.values(prismaMock.websiteDraft)) {
      expect(operation).not.toHaveBeenCalled();
    }
  });

  it('reports readiness only after a successful database query', async () => {
    const response = await request(app.getHttpServer())
      .get('/v1/health')
      .expect(200)
      .expect('Cache-Control', 'no-store');

    expect(response.body).toEqual({ status: 'ok', database: 'ok' });
    expect(prismaMock.$queryRaw).toHaveBeenCalledTimes(1);
  });

  it('reports unavailable without exposing database errors', async () => {
    prismaMock.$queryRaw.mockRejectedValueOnce(
      new Error('internal database connection details'),
    );

    const response = await request(app.getHttpServer())
      .get('/v1/health')
      .expect(503)
      .expect('Cache-Control', 'no-store');

    expect(response.body).toEqual({
      status: 'unavailable',
      database: 'unavailable',
    });
    expect(response.text).not.toContain('internal database connection details');
  });
});
