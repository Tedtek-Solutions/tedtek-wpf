import {
  BadRequestException,
  HttpException,
  HttpStatus,
  ServiceUnavailableException,
  ValidationPipe,
  type INestApplication,
} from '@nestjs/common';

import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';

import request = require('supertest');

import {
  EmailVerificationController,
} from '../src/auth/email-verification.controller';

import {
  EmailVerificationService,
} from '../src/auth/services/email-verification.service';

import {
  EmailService,
} from '../src/common/email/email.service';

import {
  AuthGuard,
} from '../src/auth/guards/auth.guard';

import {
  SessionService,
} from '../src/auth/services/session.service';

import {
  PublicRequestLimiter,
} from '../src/common/request-safety/public-request-limiter';

import {
  PublicRequestLimitGuard,
} from '../src/common/request-safety/public-request-limit.guard';

describe('Email verification API', () => {
  let app: INestApplication;
  let limiter: PublicRequestLimiter;

  const requestEndpoint =
    '/v1/auth/request-email-verification';

  const verifyEndpoint =
    '/v1/auth/verify-email';

  const customer = {
    id: 'customer-1',
    firstName: 'Example',
    lastName: 'Customer',
    email: 'customer@example.com',
    emailVerifiedAt: null,
  };

  const sessionToken = Buffer.alloc(32, 1)
    .toString('base64url');

  const verificationToken = Buffer.alloc(32, 2)
    .toString('base64url');

  const authorization = `Bearer ${sessionToken}`;

  const verificationMock = {
    create: jest.fn(),
    verify: jest.fn(),
  };

  const emailMock = {
    sendVerificationEmail: jest.fn(),
  };

  const sessionMock = {
    authenticate: jest.fn(),
  };

  beforeEach(async () => {
    jest.resetAllMocks();

    limiter = new PublicRequestLimiter();

    const moduleRef =
      await Test.createTestingModule({
        controllers: [
          EmailVerificationController,
        ],

        providers: [
          AuthGuard,

          {
            provide: APP_GUARD,
            useClass: PublicRequestLimitGuard,
          },

          {
            provide: PublicRequestLimiter,
            useValue: limiter,
          },

          {
            provide: EmailVerificationService,
            useValue: verificationMock,
          },

          {
            provide: EmailService,
            useValue: emailMock,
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

    sessionMock.authenticate.mockResolvedValue({
      sessionId: 'session-1',
      customer,
      expiresAt: new Date(Date.now() + 60_000),
    });

    verificationMock.create.mockResolvedValue({
      email: customer.email,
      token: verificationToken,
      expiresAt: new Date(
        Date.now() + 30 * 60_000,
      ),
    });

    verificationMock.verify.mockResolvedValue(
      undefined,
    );

    emailMock.sendVerificationEmail
      .mockResolvedValue({
        messageId: 'message-1',
      });
  });

  afterEach(async () => {
    if (app) {
      await app.close();
    }
  });

  describe(
    'POST /v1/auth/request-email-verification',
    () => {
      it('sends verification email to an authenticated customer', async () => {
        const response =
          await request(app.getHttpServer())
            .post(requestEndpoint)
            .set('Authorization', authorization)
            .expect(200);

        expect(response.body).toEqual({
          success: true,

          message:
            'Verification email sent. Please check your inbox.',

          data: {
            alreadyVerified: false,
          },
        });

        expect(
          verificationMock.create,
        ).toHaveBeenCalledWith(customer.id);

        expect(
          emailMock.sendVerificationEmail,
        ).toHaveBeenCalledWith({
          email: customer.email,
          token: verificationToken,
        });

        expect(
          response.headers['cache-control'],
        ).toBe('no-store');
      });

      it('rejects unauthenticated requests', async () => {
        await request(app.getHttpServer())
          .post(requestEndpoint)
          .expect(401);

        expect(
          verificationMock.create,
        ).not.toHaveBeenCalled();

        expect(
          emailMock.sendVerificationEmail,
        ).not.toHaveBeenCalled();
      });

      it('rejects malformed session tokens', async () => {
        await request(app.getHttpServer())
          .post(requestEndpoint)
          .set('Authorization', 'Bearer invalid')
          .expect(401);

        expect(
          sessionMock.authenticate,
        ).not.toHaveBeenCalled();
      });

      it('rejects expired sessions', async () => {
        sessionMock.authenticate
          .mockResolvedValueOnce(null);

        await request(app.getHttpServer())
          .post(requestEndpoint)
          .set('Authorization', authorization)
          .expect(401);

        expect(
          verificationMock.create,
        ).not.toHaveBeenCalled();
      });

      it('does not expose verification tokens or provider identifiers', async () => {
        const response =
          await request(app.getHttpServer())
            .post(requestEndpoint)
            .set('Authorization', authorization)
            .expect(200);

        expect(response.text).not.toContain(
          verificationToken,
        );

        expect(response.text).not.toContain(
          sessionToken,
        );

        expect(response.text).not.toContain(
          'message-1',
        );

        expect(response.body.data)
          .not.toHaveProperty('token');
      });

      it('ignores customer-supplied destination emails and ownership identifiers', async () => {
        await request(app.getHttpServer())
          .post(requestEndpoint)
          .set('Authorization', authorization)
          .send({
            email: 'another@example.com',
            customerId: 'another-customer',
          })
          .expect(200);

        expect(
          verificationMock.create,
        ).toHaveBeenCalledWith(customer.id);

        expect(
          emailMock.sendVerificationEmail,
        ).toHaveBeenCalledWith({
          email: customer.email,
          token: verificationToken,
        });
      });

      it('skips customers already verified in the session', async () => {
        sessionMock.authenticate
          .mockResolvedValueOnce({
            sessionId: 'session-1',

            customer: {
              ...customer,
              emailVerifiedAt: new Date(),
            },

            expiresAt: new Date(
              Date.now() + 60_000,
            ),
          });

        const response =
          await request(app.getHttpServer())
            .post(requestEndpoint)
            .set('Authorization', authorization)
            .expect(200);

        expect(response.body.data).toEqual({
          alreadyVerified: true,
        });

        expect(
          verificationMock.create,
        ).not.toHaveBeenCalled();

        expect(
          emailMock.sendVerificationEmail,
        ).not.toHaveBeenCalled();
      });

      it('handles customers verified since session retrieval', async () => {
        verificationMock.create
          .mockResolvedValueOnce(null);

        const response =
          await request(app.getHttpServer())
            .post(requestEndpoint)
            .set('Authorization', authorization)
            .expect(200);

        expect(response.body.data).toEqual({
          alreadyVerified: true,
        });

        expect(
          emailMock.sendVerificationEmail,
        ).not.toHaveBeenCalled();
      });

      it('handles the database resend cooldown', async () => {
        verificationMock.create
          .mockRejectedValueOnce(
            new HttpException(
              'Please wait before requesting another verification email.',
              HttpStatus.TOO_MANY_REQUESTS,
            ),
          );

        await request(app.getHttpServer())
          .post(requestEndpoint)
          .set('Authorization', authorization)
          .expect(429);

        expect(
          emailMock.sendVerificationEmail,
        ).not.toHaveBeenCalled();
      });

      it('enforces the hourly customer request limit', async () => {
        for (let i = 0; i < 5; i++) {
          await request(app.getHttpServer())
            .post(requestEndpoint)
            .set('Authorization', authorization)
            .expect(200);
        }

        const response =
          await request(app.getHttpServer())
            .post(requestEndpoint)
            .set('Authorization', authorization)
            .expect(429);

        expect(
          Number(response.headers['retry-after']),
        ).toBeGreaterThan(0);

        expect(
          response.headers['cache-control'],
        ).toBe('no-store');

        expect(
          emailMock.sendVerificationEmail,
        ).toHaveBeenCalledTimes(5);
      });

      it('enforces the aggregate verification request limit', async () => {
        for (let i = 0; i < 10; i++) {
          limiter.consume(
            'requestEmailVerification',
          );
        }

        const response =
          await request(app.getHttpServer())
            .post(requestEndpoint)
            .set('Authorization', authorization)
            .expect(429);

        expect(
          Number(response.headers['retry-after']),
        ).toBeGreaterThan(0);

        expect(
          verificationMock.create,
        ).not.toHaveBeenCalled();
      });

      it('handles email provider failures', async () => {
        emailMock.sendVerificationEmail
          .mockRejectedValueOnce(
            new ServiceUnavailableException(
              'Email delivery is temporarily unavailable.',
            ),
          );

        const response =
          await request(app.getHttpServer())
            .post(requestEndpoint)
            .set('Authorization', authorization)
            .expect(503);

        expect(response.text).not.toContain(
          verificationToken,
        );

        expect(response.text).not.toContain(
          sessionToken,
        );
      });
    },
  );

  describe('POST /v1/auth/verify-email', () => {
    it('verifies a valid token', async () => {
      const response =
        await request(app.getHttpServer())
          .post(verifyEndpoint)
          .send({
            token: verificationToken,
          })
          .expect(200);

      expect(response.body).toEqual({
        success: true,

        message:
          'Your email has been verified successfully.',

        data: null,
      });

      expect(
        verificationMock.verify,
      ).toHaveBeenCalledWith(
        verificationToken,
      );

      expect(
        response.headers['cache-control'],
      ).toBe('no-store');
    });

    it('allows verification without an authenticated session', async () => {
      await request(app.getHttpServer())
        .post(verifyEndpoint)
        .send({
          token: verificationToken,
        })
        .expect(200);

      expect(
        sessionMock.authenticate,
      ).not.toHaveBeenCalled();
    });

    it('rejects missing verification tokens', async () => {
      await request(app.getHttpServer())
        .post(verifyEndpoint)
        .send({})
        .expect(400);

      expect(
        verificationMock.verify,
      ).not.toHaveBeenCalled();
    });

    it('rejects malformed verification tokens', async () => {
      await request(app.getHttpServer())
        .post(verifyEndpoint)
        .send({
          token: 'invalid-token',
        })
        .expect(400);

      expect(
        verificationMock.verify,
      ).not.toHaveBeenCalled();
    });

    it('rejects unexpected verification properties', async () => {
      await request(app.getHttpServer())
        .post(verifyEndpoint)
        .send({
          token: verificationToken,
          customerId: 'another-customer',
          emailVerifiedAt: new Date(),
        })
        .expect(400);

      expect(
        verificationMock.verify,
      ).not.toHaveBeenCalled();
    });

    it('rejects expired verification links', async () => {
      verificationMock.verify
        .mockRejectedValueOnce(
          new BadRequestException(
            'This verification link is invalid or has expired.',
          ),
        );

      await request(app.getHttpServer())
        .post(verifyEndpoint)
        .send({
          token: verificationToken,
        })
        .expect(400);
    });

    it('handles previously consumed tokens', async () => {
      verificationMock.verify
        .mockResolvedValueOnce(undefined)
        .mockRejectedValueOnce(
          new BadRequestException(
            'This verification link is invalid or has expired.',
          ),
        );

      await request(app.getHttpServer())
        .post(verifyEndpoint)
        .send({
          token: verificationToken,
        })
        .expect(200);

      await request(app.getHttpServer())
        .post(verifyEndpoint)
        .send({
          token: verificationToken,
        })
        .expect(400);
    });

    it('limits aggregate confirmation attempts', async () => {
      for (let i = 0; i < 30; i++) {
        limiter.consume('verifyEmail');
      }

      const response =
        await request(app.getHttpServer())
          .post(verifyEndpoint)
          .send({
            token: verificationToken,
          })
          .expect(429);

      expect(
        Number(response.headers['retry-after']),
      ).toBeGreaterThan(0);

      expect(
        verificationMock.verify,
      ).not.toHaveBeenCalled();
    });

    it('does not return authentication credentials after verification', async () => {
      const response =
        await request(app.getHttpServer())
          .post(verifyEndpoint)
          .send({
            token: verificationToken,
          })
          .expect(200);

      expect(response.text).not.toContain(
        verificationToken,
      );

      expect(response.body.data).toBeNull();

      expect(
        response.headers['set-cookie'],
      ).toBeUndefined();
    });
  });
});