import {
  Test,
  type TestingModule,
} from '@nestjs/testing';

import {
  BadRequestException,
} from '@nestjs/common';

import {
  createHash,
  randomBytes,
} from 'node:crypto';

import {
  PasswordResetService,
} from '../src/auth/services/password-reset.service';

import {
  PasswordService,
} from '../src/auth/services/password.service';

import {
  PrismaService,
} from '../src/common/prisma/prisma.service';

describe('PasswordResetService', () => {
  let service: PasswordResetService;
  let moduleRef: TestingModule;

  const customer = {
    id: 'customer-1',
    email: 'customer@example.com',
    passwordReset: null,
  };

  const password =
    'A-new-secure-password-2026!';

  const passwordHash =
    'new-secure-password-hash';

  const tx = {
    $queryRaw: jest.fn(),

    customer: {
      findUnique: jest.fn(),
      updateMany: jest.fn(),
    },

    passwordReset: {
      upsert: jest.fn(),
      deleteMany: jest.fn(),
    },

    authSession: {
      deleteMany: jest.fn(),
    },
  };

  const prismaMock = {
    $transaction: jest.fn(),

    passwordReset: {
      findUnique: jest.fn(),
      deleteMany: jest.fn(),
    },
  };

  const passwordMock = {
    hash: jest.fn(),
  };

  function generateToken(): string {
    return randomBytes(32)
      .toString('base64url');
  }

  function hashToken(token: string): string {
    return createHash('sha256')
      .update(token, 'utf8')
      .digest('hex');
  }

  function validReset() {
    return {
      id: 'reset-1',
      customerId: customer.id,
      email: customer.email,
      expiresAt: new Date(
        Date.now() + 30 * 60 * 1000,
      ),
    };
  }

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({
      providers: [
        PasswordResetService,

        {
          provide: PrismaService,
          useValue: prismaMock,
        },

        {
          provide: PasswordService,
          useValue: passwordMock,
        },
      ],
    }).compile();

    service = moduleRef.get(
      PasswordResetService,
    );
  });

  beforeEach(() => {
    jest.resetAllMocks();

    jest.useFakeTimers({
      now: new Date(
        '2026-12-29T12:00:00.000Z',
      ),
    });

    prismaMock.$transaction.mockImplementation(
      async (
        operation: (
          client: typeof tx,
        ) => Promise<unknown>,
      ) => operation(tx),
    );

    tx.$queryRaw.mockResolvedValue([
      { id: customer.id },
    ]);

    tx.customer.findUnique
      .mockResolvedValue(customer);

    tx.customer.updateMany
      .mockResolvedValue({ count: 1 });

    tx.passwordReset.upsert
      .mockResolvedValue({});

    tx.passwordReset.deleteMany
      .mockResolvedValue({ count: 1 });

    tx.authSession.deleteMany
      .mockResolvedValue({ count: 3 });

    prismaMock.passwordReset.findUnique
      .mockResolvedValue(validReset());

    passwordMock.hash
      .mockResolvedValue(passwordHash);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  afterAll(async () => {
    await moduleRef.close();
  });

  describe('create', () => {
    it('creates a secure password reset token', async () => {
      const result = await service.create(
        customer.email,
      );

      expect(result).not.toBeNull();

      expect(result?.email).toBe(
        customer.email,
      );

      expect(result?.token).toMatch(
        /^[A-Za-z0-9_-]{43}$/,
      );

      expect(
        Buffer.from(
          result!.token,
          'base64url',
        ),
      ).toHaveLength(32);
    });

    it('normalizes email addresses', async () => {
      await service.create(
        ' CUSTOMER@EXAMPLE.COM ',
      );

      expect(
        tx.customer.findUnique,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            email: customer.email,
          },
        }),
      );
    });

    it('sets a 30-minute expiration', async () => {
      const result = await service.create(
        customer.email,
      );

      expect(
        result?.expiresAt.getTime(),
      ).toBe(
        Date.now() + 30 * 60 * 1000,
      );
    });

    it('stores only the reset token hash', async () => {
      const result = await service.create(
        customer.email,
      );

      const tokenHash = hashToken(
        result!.token,
      );

      expect(
        tx.passwordReset.upsert,
      ).toHaveBeenCalledWith({
        where: {
          customerId: customer.id,
        },

        create: {
          customerId: customer.id,
          email: customer.email,
          tokenHash,
          expiresAt: result!.expiresAt,
        },

        update: {
          email: customer.email,
          tokenHash,
          expiresAt: result!.expiresAt,
        },
      });

      expect(tokenHash).not.toBe(
        result!.token,
      );
    });

    it('generates different tokens for different requests', async () => {
      const first = await service.create(
        customer.email,
      );

      jest.advanceTimersByTime(60_000);

      const second = await service.create(
        customer.email,
      );

      expect(first?.token).not.toBe(
        second?.token,
      );
    });

    it('returns null for unknown customers', async () => {
      tx.customer.findUnique
        .mockResolvedValueOnce(null);

      await expect(
        service.create(
          'unknown@example.com',
        ),
      ).resolves.toBeNull();

      expect(
        tx.passwordReset.upsert,
      ).not.toHaveBeenCalled();
    });

    it('enforces the resend cooldown', async () => {
      tx.customer.findUnique
        .mockResolvedValueOnce({
          ...customer,

          passwordReset: {
            updatedAt: new Date(
              Date.now() - 59_999,
            ),
          },
        });

      await expect(
        service.create(customer.email),
      ).resolves.toBeNull();

      expect(
        tx.passwordReset.upsert,
      ).not.toHaveBeenCalled();
    });

    it('allows resending after exactly 60 seconds', async () => {
      tx.customer.findUnique
        .mockResolvedValueOnce({
          ...customer,

          passwordReset: {
            updatedAt: new Date(
              Date.now() - 60_000,
            ),
          },
        });

      const result = await service.create(
        customer.email,
      );

      expect(result).not.toBeNull();

      expect(
        tx.passwordReset.upsert,
      ).toHaveBeenCalledTimes(1);
    });

    it('requests a customer row lock before creating a token', async () => {
      await service.create(customer.email);

      expect(
        tx.$queryRaw,
      ).toHaveBeenCalledTimes(1);

      expect(
        tx.$queryRaw.mock.invocationCallOrder[0],
      ).toBeLessThan(
        tx.customer.findUnique.mock
          .invocationCallOrder[0],
      );
    });

    it('creates the reset inside a transaction', async () => {
      await service.create(customer.email);

      expect(
        prismaMock.$transaction,
      ).toHaveBeenCalledTimes(1);
    });
  });

  describe('reset', () => {
    it('resets a password successfully', async () => {
      const token = generateToken();

      await expect(
        service.reset(token, password),
      ).resolves.toEqual({
        email: customer.email,
      });

      expect(
        passwordMock.hash,
      ).toHaveBeenCalledWith(password);

      expect(
        tx.customer.updateMany,
      ).toHaveBeenCalledWith({
        where: {
          id: customer.id,
          email: customer.email,
        },

        data: {
          passwordHash,
        },
      });
    });

    it('looks up the reset using the token hash', async () => {
      const token = generateToken();

      await service.reset(token, password);

      expect(
        prismaMock.passwordReset.findUnique,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tokenHash: hashToken(token),
          },
        }),
      );
    });

    it('consumes the reset token atomically', async () => {
      const token = generateToken();

      await service.reset(token, password);

      expect(
        tx.passwordReset.deleteMany,
      ).toHaveBeenCalledWith({
        where: {
          id: 'reset-1',
          customerId: customer.id,
          tokenHash: hashToken(token),
          email: customer.email,

          expiresAt: {
            gt: new Date(),
          },
        },
      });
    });

    it('revokes all existing customer sessions', async () => {
      await service.reset(
        generateToken(),
        password,
      );

      expect(
        tx.authSession.deleteMany,
      ).toHaveBeenCalledWith({
        where: {
          customerId: customer.id,
        },
      });
    });

    it('does not modify email verification status', async () => {
      await service.reset(
        generateToken(),
        password,
      );

      const update =
        tx.customer.updateMany.mock.calls[0][0];

      expect(update.data).not.toHaveProperty(
        'emailVerifiedAt',
      );
    });

    it('rejects malformed tokens without querying the database', async () => {
      await expect(
        service.reset(
          'invalid-token',
          password,
        ),
      ).rejects.toThrow(BadRequestException);

      expect(
        prismaMock.passwordReset.findUnique,
      ).not.toHaveBeenCalled();

      expect(
        passwordMock.hash,
      ).not.toHaveBeenCalled();
    });

    it('rejects non-canonical base64url tokens', async () => {
      const token =
        'A'.repeat(42) + 'B';

      await expect(
        service.reset(token, password),
      ).rejects.toThrow(BadRequestException);

      expect(
        prismaMock.passwordReset.findUnique,
      ).not.toHaveBeenCalled();
    });

    it('rejects unknown reset tokens', async () => {
      prismaMock.passwordReset.findUnique
        .mockResolvedValueOnce(null);

      await expect(
        service.reset(
          generateToken(),
          password,
        ),
      ).rejects.toThrow(BadRequestException);

      expect(
        passwordMock.hash,
      ).not.toHaveBeenCalled();

      expect(
        tx.customer.updateMany,
      ).not.toHaveBeenCalled();
    });

    it('rejects expired reset tokens', async () => {
      prismaMock.passwordReset.findUnique
        .mockResolvedValueOnce({
          ...validReset(),

          expiresAt: new Date(
            Date.now() - 1,
          ),
        });

      await expect(
        service.reset(
          generateToken(),
          password,
        ),
      ).rejects.toThrow(BadRequestException);

      expect(
        passwordMock.hash,
      ).not.toHaveBeenCalled();
    });

    it('rejects tokens at the exact expiration time', async () => {
      prismaMock.passwordReset.findUnique
        .mockResolvedValueOnce({
          ...validReset(),
          expiresAt: new Date(),
        });

      await expect(
        service.reset(
          generateToken(),
          password,
        ),
      ).rejects.toThrow(BadRequestException);

      expect(
        passwordMock.hash,
      ).not.toHaveBeenCalled();
    });

    it('rejects previously consumed or replaced tokens', async () => {
      tx.passwordReset.deleteMany
        .mockResolvedValueOnce({
          count: 0,
        });

      await expect(
        service.reset(
          generateToken(),
          password,
        ),
      ).rejects.toThrow(BadRequestException);

      expect(
        tx.customer.updateMany,
      ).not.toHaveBeenCalled();

      expect(
        tx.authSession.deleteMany,
      ).not.toHaveBeenCalled();
    });

    it('rejects a reset when the customer email has changed', async () => {
      tx.customer.updateMany
        .mockResolvedValueOnce({
          count: 0,
        });

      await expect(
        service.reset(
          generateToken(),
          password,
        ),
      ).rejects.toThrow(BadRequestException);

      expect(
        tx.authSession.deleteMany,
      ).not.toHaveBeenCalled();
    });

    it('does not start a transaction if password hashing fails', async () => {
      passwordMock.hash.mockRejectedValueOnce(
        new Error('Hashing failed.'),
      );

      await expect(
        service.reset(
          generateToken(),
          password,
        ),
      ).rejects.toThrow('Hashing failed.');

      expect(
        prismaMock.$transaction,
      ).not.toHaveBeenCalled();

      expect(
        tx.passwordReset.deleteMany,
      ).not.toHaveBeenCalled();
    });

    it('propagates session revocation failures', async () => {
      tx.authSession.deleteMany
        .mockRejectedValueOnce(
          new Error('Session revocation failed.'),
        );

      await expect(
        service.reset(
          generateToken(),
          password,
        ),
      ).rejects.toThrow(
        'Session revocation failed.',
      );
    });

    it('executes password replacement inside a transaction', async () => {
      await service.reset(
        generateToken(),
        password,
      );

      expect(
        prismaMock.$transaction,
      ).toHaveBeenCalledTimes(1);

      expect(
        tx.$queryRaw,
      ).toHaveBeenCalledTimes(1);
    });

    it('consumes the token before updating the password', async () => {
      await service.reset(
        generateToken(),
        password,
      );

      expect(
        tx.passwordReset.deleteMany.mock
          .invocationCallOrder[0],
      ).toBeLessThan(
        tx.customer.updateMany.mock
          .invocationCallOrder[0],
      );

      expect(
        tx.customer.updateMany.mock
          .invocationCallOrder[0],
      ).toBeLessThan(
        tx.authSession.deleteMany.mock
          .invocationCallOrder[0],
      );
    });
  });

  describe('deleteExpired', () => {
    it('removes expired password reset records', async () => {
      prismaMock.passwordReset.deleteMany
        .mockResolvedValueOnce({
          count: 5,
        });

      await expect(
        service.deleteExpired(),
      ).resolves.toBe(5);

      expect(
        prismaMock.passwordReset.deleteMany,
      ).toHaveBeenCalledWith({
        where: {
          expiresAt: {
            lte: new Date(),
          },
        },
      });
    });
  });
});