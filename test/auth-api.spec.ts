import {
  ConflictException,
  UnauthorizedException,
  ValidationPipe,
  type INestApplication,
} from '@nestjs/common';

import {
  Test,
} from '@nestjs/testing';

import request = require('supertest');

import {
  AuthController,
} from '../src/auth/auth.controller';

import {
  AuthService,
} from '../src/auth/auth.service';

import {
  AuthGuard,
} from '../src/auth/guards/auth.guard';

import {
  SessionService,
} from '../src/auth/services/session.service';

describe('Authentication API', () => {
  let app: INestApplication;

  const customer = {
    id: 'customer-1',
    firstName: 'Example',
    lastName: 'Customer',
    email: 'customer@example.com',
    emailVerifiedAt: null,
  };

  const registration = {
    firstName: customer.firstName,
    lastName: customer.lastName,
    email: customer.email,
    password: 'An-example-password-2026!',
  };

  const login = {
    email: registration.email,
    password: registration.password,
  };

  const token = Buffer.alloc(32, 1)
    .toString('base64url');

  const session = {
    token,
    expiresAt: new Date(
      Date.now() + 60_000,
    ),
  };

  const authenticatedSession = {
    sessionId: 'session-1',
    customer,
    expiresAt: session.expiresAt,
  };

  const authMock = {
    register: jest.fn(),
    login: jest.fn(),
    logout: jest.fn(),
  };

  const sessionMock = {
    authenticate: jest.fn(),
  };

  beforeAll(async () => {
    const moduleRef =
      await Test.createTestingModule({
        controllers: [
          AuthController,
        ],

        providers: [
          AuthGuard,

          {
            provide: AuthService,
            useValue: authMock,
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

    authMock.register.mockResolvedValue({
      customer,
      session,
    });

    authMock.login.mockResolvedValue({
      customer,
      session,
    });

    authMock.logout.mockResolvedValue(
      undefined,
    );

    sessionMock.authenticate.mockResolvedValue(
      authenticatedSession,
    );
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  describe('POST /v1/auth/register', () => {
    it('registers a customer successfully', async () => {
      const response =
        await request(app.getHttpServer())
          .post('/v1/auth/register')
          .send(registration)
          .expect(201);

      expect(response.body).toEqual({
        success: true,
        message: 'Account created successfully.',

        data: {
          customer,

          session: {
            token,
            expiresAt:
              session.expiresAt.toISOString(),
          },
        },
      });

      expect(
        response.headers['cache-control'],
      ).toBe('no-store');
    });

    it('normalizes registration emails', async () => {
      await request(app.getHttpServer())
        .post('/v1/auth/register')
        .send({
          ...registration,
          email: ' CUSTOMER@EXAMPLE.COM ',
        })
        .expect(201);

      expect(
        authMock.register,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          email: 'customer@example.com',
        }),
      );
    });

    it('rejects invalid registration information', async () => {
      await request(app.getHttpServer())
        .post('/v1/auth/register')
        .send({
          ...registration,
          password: 'short',
        })
        .expect(400);

      expect(
        authMock.register,
      ).not.toHaveBeenCalled();
    });

    it('rejects unexpected registration properties', async () => {
      await request(app.getHttpServer())
        .post('/v1/auth/register')
        .send({
          ...registration,
          role: 'ADMIN',
        })
        .expect(400);

      expect(
        authMock.register,
      ).not.toHaveBeenCalled();
    });

    it('handles duplicate email addresses', async () => {
      authMock.register.mockRejectedValueOnce(
        new ConflictException(
          'An account with this email already exists.',
        ),
      );

      await request(app.getHttpServer())
        .post('/v1/auth/register')
        .send(registration)
        .expect(409);
    });
  });

  describe('POST /v1/auth/login', () => {
    it('logs in successfully', async () => {
      const response =
        await request(app.getHttpServer())
          .post('/v1/auth/login')
          .send(login)
          .expect(200);

      expect(response.body).toMatchObject({
        success: true,

        data: {
          customer,

          session: {
            token,
          },
        },
      });

      expect(
        response.headers['cache-control'],
      ).toBe('no-store');
    });

    it('rejects invalid credentials', async () => {
      authMock.login.mockRejectedValueOnce(
        new UnauthorizedException(
          'Invalid email or password.',
        ),
      );

      await request(app.getHttpServer())
        .post('/v1/auth/login')
        .send(login)
        .expect(401);
    });

    it('rejects missing login passwords', async () => {
      await request(app.getHttpServer())
        .post('/v1/auth/login')
        .send({
          email: login.email,
        })
        .expect(400);

      expect(
        authMock.login,
      ).not.toHaveBeenCalled();
    });
  });

  describe('GET /v1/auth/me', () => {
    it('returns the authenticated customer', async () => {
      const response =
        await request(app.getHttpServer())
          .get('/v1/auth/me')
          .set(
            'Authorization',
            `Bearer ${token}`,
          )
          .expect(200);

      expect(
        sessionMock.authenticate,
      ).toHaveBeenCalledWith(token);

      expect(response.body.data).toEqual({
        customer,
      });

      expect(
        response.headers['cache-control'],
      ).toBe('no-store');
    });

    it('does not expose session tokens or password hashes', async () => {
      const response =
        await request(app.getHttpServer())
          .get('/v1/auth/me')
          .set(
            'Authorization',
            `Bearer ${token}`,
          )
          .expect(200);

      expect(
        response.body.data,
      ).not.toHaveProperty('session');

      expect(
        response.body.data.customer,
      ).not.toHaveProperty('passwordHash');
    });

    it('rejects unauthenticated requests', async () => {
      await request(app.getHttpServer())
        .get('/v1/auth/me')
        .expect(401);

      expect(
        sessionMock.authenticate,
      ).not.toHaveBeenCalled();
    });

    it('rejects malformed bearer tokens', async () => {
      await request(app.getHttpServer())
        .get('/v1/auth/me')
        .set(
          'Authorization',
          'Bearer invalid-token',
        )
        .expect(401);

      expect(
        sessionMock.authenticate,
      ).not.toHaveBeenCalled();
    });

    it('rejects unsupported authorization schemes', async () => {
      await request(app.getHttpServer())
        .get('/v1/auth/me')
        .set(
          'Authorization',
          `Basic ${token}`,
        )
        .expect(401);
    });

    it('rejects expired or revoked sessions', async () => {
      sessionMock.authenticate
        .mockResolvedValueOnce(null);

      await request(app.getHttpServer())
        .get('/v1/auth/me')
        .set(
          'Authorization',
          `Bearer ${token}`,
        )
        .expect(401);
    });
  });

  describe('POST /v1/auth/logout', () => {
    it('revokes the authenticated session', async () => {
      const response =
        await request(app.getHttpServer())
          .post('/v1/auth/logout')
          .set(
            'Authorization',
            `Bearer ${token}`,
          )
          .expect(200);

      expect(
        authMock.logout,
      ).toHaveBeenCalledWith(token);

      expect(response.body).toEqual({
        success: true,
        message: 'Logged out successfully.',
        data: null,
      });
    });

    it('rejects unauthenticated logout requests', async () => {
      await request(app.getHttpServer())
        .post('/v1/auth/logout')
        .expect(401);

      expect(
        authMock.logout,
      ).not.toHaveBeenCalled();
    });
  });
});