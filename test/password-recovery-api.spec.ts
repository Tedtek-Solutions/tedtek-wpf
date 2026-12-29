import {
  BadRequestException,
  ServiceUnavailableException,
  ValidationPipe,
  type INestApplication,
} from '@nestjs/common';

import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';

import request = require('supertest');

import {
  PasswordRecoveryController,
} from '../src/auth/password-recovery.controller';

import {
  PasswordResetService,
} from '../src/auth/services/password-reset.service';

import {
  EmailService,
} from '../src/common/email/email.service';

import {
  PublicRequestLimiter,
} from '../src/common/request-safety/public-request-limiter';

import {
  PublicRequestLimitGuard,
} from '../src/common/request-safety/public-request-limit.guard';

describe('Password recovery API', () => {
  let app: INestApplication;
  let limiter: PublicRequestLimiter;

  const forgotEndpoint =
    '/v1/auth/forgot-password';

  const resetEndpoint =
    '/v1/auth/reset-password';

  const email = 'customer@example.com';

  const password =
    'A-new-secure-password-2026!';

  const token = Buffer.alloc(32, 2)
    .toString('base64url');

  const resetMock = {
    create: jest.fn(),
    reset: jest.fn(),
  };

  const emailMock = {
    sendPasswordResetEmail: jest.fn(),
    sendPasswordChangedEmail: jest.fn(),
  };

  const genericResponse = {
    success: true,

    message:
      'If an account exists with this email address, you will receive a password reset link shortly.',

    data: null,
  };

  // Allow the controller's setImmediate callbacks
  // and resolved mock promises to complete.
  async function flushBackgroundTasks() {
    await new Promise<void>((resolve) => {
      setImmediate(resolve);
    });
  }

  beforeEach(async () => {
    jest.resetAllMocks();

    limiter = new PublicRequestLimiter();

    const moduleRef =
      await Test.createTestingModule({
        controllers: [
          PasswordRecoveryController,
        ],

        providers: [
          {
            provide: APP_GUARD,
            useClass: PublicRequestLimitGuard,
          },

          {
            provide: PublicRequestLimiter,
            useValue: limiter,
          },

          {
            provide: PasswordResetService,
            useValue: resetMock,
          },

          {
            provide: EmailService,
            useValue: emailMock,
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

    resetMock.create.mockResolvedValue({
      email,
      token,
      expiresAt: new Date(
        Date.now() + 30 * 60_000,
      ),
    });

    resetMock.reset.mockResolvedValue({
      email,
    });

    emailMock.sendPasswordResetEmail
      .mockResolvedValue({
        messageId: 'message-1',
      });

    emailMock.sendPasswordChangedEmail
      .mockResolvedValue({
        messageId: 'message-2',
      });
  });

  afterEach(async () => {
    await flushBackgroundTasks();

    if (app) {
      await app.close();
    }
  });

  describe('POST /v1/auth/forgot-password', () => {
    it('accepts a password recovery request', async () => {
      const response =
        await request(app.getHttpServer())
          .post(forgotEndpoint)
          .send({ email })
          .expect(202);

      expect(response.body).toEqual(
        genericResponse,
      );

      expect(
        response.headers['cache-control'],
      ).toBe('no-store');
    });

    it('normalizes email addresses', async () => {
      await request(app.getHttpServer())
        .post(forgotEndpoint)
        .send({
          email: ' CUSTOMER@EXAMPLE.COM ',
        })
        .expect(202);

      await flushBackgroundTasks();

      expect(
        resetMock.create,
      ).toHaveBeenCalledWith(email);
    });

    it('sends a password reset email', async () => {
      await request(app.getHttpServer())
        .post(forgotEndpoint)
        .send({ email })
        .expect(202);

      await flushBackgroundTasks();

      expect(
        emailMock.sendPasswordResetEmail,
      ).toHaveBeenCalledWith({
        email,
        token,
      });
    });

    it('returns the same response for unknown accounts', async () => {
      resetMock.create
        .mockResolvedValueOnce(null);

      const response =
        await request(app.getHttpServer())
          .post(forgotEndpoint)
          .send({
            email: 'unknown@example.com',
          })
          .expect(202);

      await flushBackgroundTasks();

      expect(response.body).toEqual(
        genericResponse,
      );

      expect(
        emailMock.sendPasswordResetEmail,
      ).not.toHaveBeenCalled();
    });

    it('returns the same response during the resend cooldown', async () => {
      resetMock.create
        .mockResolvedValueOnce(null);

      const response =
        await request(app.getHttpServer())
          .post(forgotEndpoint)
          .send({ email })
          .expect(202);

      await flushBackgroundTasks();

      expect(response.body).toEqual(
        genericResponse,
      );

      expect(
        emailMock.sendPasswordResetEmail,
      ).not.toHaveBeenCalled();
    });

    it('does not expose account information', async () => {
      const response =
        await request(app.getHttpServer())
          .post(forgotEndpoint)
          .send({ email })
          .expect(202);

      expect(response.text).not.toContain(email);
      expect(response.text).not.toContain(token);

      expect(response.body.data).toBeNull();

      expect(
        response.headers['set-cookie'],
      ).toBeUndefined();
    });

    it('rejects invalid email addresses', async () => {
      await request(app.getHttpServer())
        .post(forgotEndpoint)
        .send({
          email: 'invalid-email',
        })
        .expect(400);

      await flushBackgroundTasks();

      expect(
        resetMock.create,
      ).not.toHaveBeenCalled();
    });

    it('rejects missing emails', async () => {
      await request(app.getHttpServer())
        .post(forgotEndpoint)
        .send({})
        .expect(400);

      expect(
        resetMock.create,
      ).not.toHaveBeenCalled();
    });

    it('rejects unexpected request properties', async () => {
      await request(app.getHttpServer())
        .post(forgotEndpoint)
        .send({
          email,
          customerId: 'another-customer',
        })
        .expect(400);

      expect(
        resetMock.create,
      ).not.toHaveBeenCalled();
    });

    it('rejects customer-supplied redirect URLs', async () => {
      await request(app.getHttpServer())
        .post(forgotEndpoint)
        .send({
          email,
          redirectUrl: 'https://example.com',
        })
        .expect(400);

      expect(
        resetMock.create,
      ).not.toHaveBeenCalled();
    });

    it('handles email delivery failures without exposing them', async () => {
      emailMock.sendPasswordResetEmail
        .mockRejectedValueOnce(
          new ServiceUnavailableException(
            'Email provider unavailable.',
          ),
        );

      const response =
        await request(app.getHttpServer())
          .post(forgotEndpoint)
          .send({ email })
          .expect(202);

      await flushBackgroundTasks();

      expect(
        emailMock.sendPasswordResetEmail,
      ).toHaveBeenCalledTimes(1);

      expect(response.body).toEqual(
        genericResponse,
      );

      expect(response.text).not.toContain(
        'Email provider unavailable.',
      );
    });

    it('handles database failures without exposing them', async () => {
      resetMock.create.mockRejectedValueOnce(
        new Error('Database unavailable.'),
      );

      const response =
        await request(app.getHttpServer())
          .post(forgotEndpoint)
          .send({ email })
          .expect(202);

      await flushBackgroundTasks();

      expect(response.body).toEqual(
        genericResponse,
      );

      expect(
        emailMock.sendPasswordResetEmail,
      ).not.toHaveBeenCalled();
    });

    it('limits recovery requests per email address', async () => {
      for (let i = 0; i < 3; i++) {
        await request(app.getHttpServer())
          .post(forgotEndpoint)
          .send({ email })
          .expect(202);
      }

      const response =
        await request(app.getHttpServer())
          .post(forgotEndpoint)
          .send({ email })
          .expect(429);

      expect(
        Number(response.headers['retry-after']),
      ).toBeGreaterThan(0);

      expect(
        response.headers['cache-control'],
      ).toBe('no-store');

      await flushBackgroundTasks();

      expect(
        resetMock.create,
      ).toHaveBeenCalledTimes(3);
    });

    it('applies email limits across different casing', async () => {
      for (let i = 0; i < 3; i++) {
        await request(app.getHttpServer())
          .post(forgotEndpoint)
          .send({ email })
          .expect(202);
      }

      await request(app.getHttpServer())
        .post(forgotEndpoint)
        .send({
          email: ' CUSTOMER@EXAMPLE.COM ',
        })
        .expect(429);
    });

    it('limits aggregate password recovery requests', async () => {
      for (let i = 0; i < 20; i++) {
        expect(
          limiter.consume(
            'forgotPassword',
            `customer${i}@example.com`,
          ),
        ).toBe(0);
      }

      await request(app.getHttpServer())
        .post(forgotEndpoint)
        .send({ email })
        .expect(429);

      expect(
        resetMock.create,
      ).not.toHaveBeenCalled();
    });
  });

  describe('POST /v1/auth/reset-password', () => {
    it('resets a password successfully', async () => {
      const response =
        await request(app.getHttpServer())
          .post(resetEndpoint)
          .send({
            token,
            password,
          })
          .expect(200);

      expect(
        resetMock.reset,
      ).toHaveBeenCalledWith(
        token,
        password,
      );

      expect(response.body).toEqual({
        success: true,

        message:
          'Your password has been reset successfully. Please sign in with your new password.',

        data: null,
      });

      expect(
        response.headers['cache-control'],
      ).toBe('no-store');
    });

    it('sends a password changed notification', async () => {
      await request(app.getHttpServer())
        .post(resetEndpoint)
        .send({
          token,
          password,
        })
        .expect(200);

      await flushBackgroundTasks();

      expect(
        emailMock.sendPasswordChangedEmail,
      ).toHaveBeenCalledWith({
        email,
      });
    });

    it('does not automatically authenticate the customer', async () => {
      const response =
        await request(app.getHttpServer())
          .post(resetEndpoint)
          .send({
            token,
            password,
          })
          .expect(200);

      expect(
        response.headers['set-cookie'],
      ).toBeUndefined();

      expect(
        response.body,
      ).not.toHaveProperty('session');

      expect(response.body.data).toBeNull();
    });

    it('does not expose sensitive information', async () => {
      const response =
        await request(app.getHttpServer())
          .post(resetEndpoint)
          .send({
            token,
            password,
          })
          .expect(200);

      expect(response.text).not.toContain(
        password,
      );

      expect(response.text).not.toContain(token);
      expect(response.text).not.toContain(email);
    });

    it('rejects malformed reset tokens', async () => {
      await request(app.getHttpServer())
        .post(resetEndpoint)
        .send({
          token: 'invalid-token',
          password,
        })
        .expect(400);

      expect(
        resetMock.reset,
      ).not.toHaveBeenCalled();
    });

    it('rejects missing reset tokens', async () => {
      await request(app.getHttpServer())
        .post(resetEndpoint)
        .send({ password })
        .expect(400);

      expect(
        resetMock.reset,
      ).not.toHaveBeenCalled();
    });

    it('rejects missing passwords', async () => {
      await request(app.getHttpServer())
        .post(resetEndpoint)
        .send({ token })
        .expect(400);

      expect(
        resetMock.reset,
      ).not.toHaveBeenCalled();
    });

    it('rejects passwords shorter than 15 characters', async () => {
      await request(app.getHttpServer())
        .post(resetEndpoint)
        .send({
          token,
          password: 'a'.repeat(14),
        })
        .expect(400);

      expect(
        resetMock.reset,
      ).not.toHaveBeenCalled();
    });

    it('accepts passwords with exactly 15 characters', async () => {
      await request(app.getHttpServer())
        .post(resetEndpoint)
        .send({
          token,
          password: 'a'.repeat(15),
        })
        .expect(200);
    });

    it('rejects passwords longer than 128 characters', async () => {
      await request(app.getHttpServer())
        .post(resetEndpoint)
        .send({
          token,
          password: 'a'.repeat(129),
        })
        .expect(400);

      expect(
        resetMock.reset,
      ).not.toHaveBeenCalled();
    });

    it('accepts passwords with exactly 128 characters', async () => {
      await request(app.getHttpServer())
        .post(resetEndpoint)
        .send({
          token,
          password: 'a'.repeat(128),
        })
        .expect(200);
    });

    it('rejects customer identity manipulation', async () => {
      await request(app.getHttpServer())
        .post(resetEndpoint)
        .send({
          token,
          password,
          customerId: 'another-customer',
          email: 'another@example.com',
        })
        .expect(400);

      expect(
        resetMock.reset,
      ).not.toHaveBeenCalled();
    });

    it('rejects expired or previously used tokens', async () => {
      resetMock.reset.mockRejectedValueOnce(
        new BadRequestException(
          'This password reset link is invalid or has expired.',
        ),
      );

      const response =
        await request(app.getHttpServer())
          .post(resetEndpoint)
          .send({
            token,
            password,
          })
          .expect(400);

      await flushBackgroundTasks();

      expect(response.body.message).toBe(
        'This password reset link is invalid or has expired.',
      );

      expect(
        emailMock.sendPasswordChangedEmail,
      ).not.toHaveBeenCalled();
    });

    it('preserves successful resets when notifications fail', async () => {
      emailMock.sendPasswordChangedEmail
        .mockRejectedValueOnce(
          new ServiceUnavailableException(),
        );

      const response =
        await request(app.getHttpServer())
          .post(resetEndpoint)
          .send({
            token,
            password,
          })
          .expect(200);

      await flushBackgroundTasks();

      expect(response.body.success).toBe(true);

      expect(
        emailMock.sendPasswordChangedEmail,
      ).toHaveBeenCalledTimes(1);
    });

    it('limits password reset attempts', async () => {
      for (let i = 0; i < 30; i++) {
        expect(
          limiter.consume('resetPassword'),
        ).toBe(0);
      }

      const response =
        await request(app.getHttpServer())
          .post(resetEndpoint)
          .send({
            token,
            password,
          })
          .expect(429);

      expect(
        Number(response.headers['retry-after']),
      ).toBeGreaterThan(0);

      expect(
        response.headers['cache-control'],
      ).toBe('no-store');

      expect(
        resetMock.reset,
      ).not.toHaveBeenCalled();
    });
  });
});