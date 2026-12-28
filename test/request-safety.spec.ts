import { UnauthorizedException, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request = require('supertest');

import { AppModule } from '../src/app.module';
import { AuthService } from '../src/auth/auth.service';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { PublicRequestLimiter } from '../src/common/request-safety/public-request-limiter';
import {
  configureRequestBody,
  MAX_JSON_REQUEST_BYTES,
} from '../src/common/request-safety/request-body';

describe('Public request budgets', () => {
  it('denies the exhausted aggregate budget, then resets it', () => {
    const limiter = new PublicRequestLimiter();

    for (let i = 0; i < 20; i++) {
      expect(limiter.consume('preview', undefined, 0)).toBe(0);
    }
    expect(limiter.consume('preview', undefined, 0)).toBe(10);
    expect(limiter.consume('preview', undefined, 9_001)).toBe(1);
    expect(limiter.consume('preview', undefined, 10_000)).toBe(0);
    expect(limiter.consume('register', 'new@example.com', 0)).toBe(0);
  });

  it('shares an email budget across normalized spelling and reset windows', () => {
    const limiter = new PublicRequestLimiter();
    for (let i = 0; i < 8; i++) {
      expect(limiter.consume('login', ' PERSON@Example.com ', i * 10_000)).toBe(
        0,
      );
    }
    expect(limiter.consume('login', 'person@example.com', 80_000)).toBe(820);
    expect(limiter.consume('login', 'other@example.com', 80_000)).toBe(0);
    expect(limiter.consume('login', 'person@example.com', 900_000)).toBe(0);
  });

  it('accounts for invalid or absent emails in the global budget', () => {
    const limiter = new PublicRequestLimiter();
    for (let i = 0; i < 5; i++) {
      expect(limiter.consume('register', { arbitrary: 'input' }, 0)).toBe(0);
    }
    expect(limiter.consume('register', 'different@example.com', 0)).toBe(10);
  });
});

describe('Request safety (application routes)', () => {
  let app: NestExpressApplication;
  const authMock = {
    login: jest.fn(),
    register: jest.fn(),
  };

  beforeEach(async () => {
    jest.resetAllMocks();
    authMock.login.mockRejectedValue(
      new UnauthorizedException('Invalid email or password.'),
    );
    authMock.register.mockResolvedValue({
      customer: { id: 'test-customer', email: 'user@example.com' },
      session: { token: 'test-token', expiresAt: new Date(0) },
    });

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue({ $queryRaw: jest.fn().mockResolvedValue([{ ok: 1 }]) })
      .overrideProvider(AuthService)
      .useValue(authMock)
      .compile();

    app = moduleRef.createNestApplication<NestExpressApplication>({
      bodyParser: false,
    });
    configureRequestBody(app);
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

  afterEach(async () => {
    await app?.close();
  });

  it('limits repeated failed logins without trusting forwarded headers', async () => {
    const server = app.getHttpServer();
    for (let i = 0; i < 8; i++) {
      await request(server)
        .post('/v1/auth/login')
        .set('X-Forwarded-For', `203.0.113.${i + 1}`)
        .send({ email: ' USER@example.com ', password: 'wrong-password' })
        .expect(401);
    }
    const response = await request(server)
      .post('/v1/auth/login')
      .set('X-Forwarded-For', '198.51.100.1')
      .send({ email: 'user@example.com', password: 'wrong-password' })
      .expect(429)
      .expect('Cache-Control', 'no-store');

    expect(Number(response.headers['retry-after'])).toBeGreaterThan(0);
    expect(authMock.login).toHaveBeenCalledTimes(8);
    expect(response.text).not.toContain('user@example.com');
  });

  it('limits repeated registrations before calling the service', async () => {
    const server = app.getHttpServer();
    const registration = {
      firstName: 'Test',
      lastName: 'Customer',
      email: 'user@example.com',
      password: 'safe-example-password-2026',
    };
    for (let i = 0; i < 3; i++) {
      await request(server)
        .post('/v1/auth/register')
        .send(registration)
        .expect(201);
    }
    await request(server)
      .post('/v1/auth/register')
      .send(registration)
      .expect(429);
    expect(authMock.register).toHaveBeenCalledTimes(3);
  });

  it('counts invalid previews, and leaves health and catalog available', async () => {
    const server = app.getHttpServer();
    for (let i = 0; i < 20; i++) {
      await request(server).post('/v1/generation/preview').send({}).expect(400);
    }
    await request(server).post('/v1/generation/preview').send({}).expect(429);
    await request(server).get('/v1/health').expect(200);
    await request(server).get('/v1/catalog').expect(200);
    await request(server).get('/v1/templates').expect(200);
  });

  it('rejects oversized JSON before auth and still accepts valid small JSON', async () => {
    const server = app.getHttpServer();
    await request(server)
      .post('/v1/auth/login')
      .send({
        email: 'user@example.com',
        password: 'x'.repeat(MAX_JSON_REQUEST_BYTES),
      })
      .expect(413);
    expect(authMock.login).not.toHaveBeenCalled();

    await request(server)
      .post('/v1/auth/login')
      .send({ email: 'user@example.com', password: 'x' })
      .expect(401);
    expect(authMock.login).toHaveBeenCalledTimes(1);
  });
});
