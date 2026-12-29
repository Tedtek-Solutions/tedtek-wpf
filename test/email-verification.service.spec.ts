import {
  Test,
  type TestingModule,
} from '@nestjs/testing';

import {
  BadRequestException,
  HttpStatus,
  NotFoundException,
} from '@nestjs/common';

import {
  createHash,
  randomBytes,
} from 'node:crypto';

import {
  EmailVerificationService,
} from '../src/auth/services/email-verification.service';

import {
  PrismaService,
} from '../src/common/prisma/prisma.service';

describe('EmailVerificationService', () => {
  let service: EmailVerificationService;
  let moduleRef: TestingModule;

  const customer = {
    id: 'customer-1',
    email: 'customer@example.com',
    emailVerifiedAt: null,
    emailVerification: null,
  };

  const tx = {
    $queryRaw: jest.fn(),

    customer: {
      findUnique: jest.fn(),
      updateMany: jest.fn(),
    },

    emailVerification: {
      upsert: jest.fn(),
      findUnique: jest.fn(),
      deleteMany: jest.fn(),
    },
  };

  const prismaMock = {
    $transaction: jest.fn(),

    emailVerification: {
      deleteMany: jest.fn(),
    },
  };

  function generateToken(): string {
    return randomBytes(32).toString('base64url');
  }

  function hashToken(token: string): string {
    return createHash('sha256')
      .update(token, 'utf8')
      .digest('hex');
  }

  function validVerification() {
    return {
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
        EmailVerificationService,

        {
          provide: PrismaService,
          useValue: prismaMock,
        },
      ],
    }).compile();

    service = moduleRef.get(
      EmailVerificationService,
    );
  });

  beforeEach(() => {
    jest.resetAllMocks();

    jest.useFakeTimers({
      now: new Date('2026-12-29T10:00:00.000Z'),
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

    tx.customer.findUnique.mockResolvedValue(
      customer,
    );

    tx.customer.updateMany.mockResolvedValue({
      count: 1,
    });

    tx.emailVerification.upsert
      .mockResolvedValue({});

    tx.emailVerification.findUnique
      .mockResolvedValue(validVerification());

    tx.emailVerification.deleteMany
      .mockResolvedValue({
        count: 1,
      });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  afterAll(async () => {
    await moduleRef.close();
  });

  describe('create', () => {
    it('creates a verification token', async () => {
      const result = await service.create(
        customer.id,
      );

      expect(result).not.toBeNull();

      if (!result) {
        throw new Error('Expected verification.');
      }

      expect(result.email).toBe(customer.email);

      expect(result.token).toMatch(
        /^[A-Za-z0-9_-]{43}$/,
      );

      expect(
        Buffer.from(result.token, 'base64url'),
      ).toHaveLength(32);
    });

    it('sets a 30-minute expiration', async () => {
      const result = await service.create(
        customer.id,
      );

      expect(result?.expiresAt).toEqual(
        new Date(Date.now() + 30 * 60 * 1000),
      );
    });

    it('stores only the verification token hash', async () => {
      const result = await service.create(
        customer.id,
      );

      if (!result) {
        throw new Error('Expected verification.');
      }

      const tokenHash = hashToken(result.token);

      expect(
        tx.emailVerification.upsert,
      ).toHaveBeenCalledWith({
        where: {
          customerId: customer.id,
        },

        create: {
          customerId: customer.id,
          email: customer.email,
          tokenHash,
          expiresAt: result.expiresAt,
        },

        update: {
          email: customer.email,
          tokenHash,
          expiresAt: result.expiresAt,
        },
      });

      expect(tokenHash).not.toBe(result.token);

      expect(
        JSON.stringify(
          tx.emailVerification.upsert.mock.calls,
        ),
      ).not.toContain(result.token);
    });

    it('generates different tokens for different requests', async () => {
      const first = await service.create(
        customer.id,
      );

      jest.advanceTimersByTime(60_000);

      const second = await service.create(
        customer.id,
      );

      expect(first?.token).toBeDefined();
      expect(second?.token).toBeDefined();

      expect(first?.token).not.toBe(
        second?.token,
      );
    });

    it('rejects missing customers', async () => {
      tx.customer.findUnique
        .mockResolvedValueOnce(null);

      await expect(
        service.create(customer.id),
      ).rejects.toBeInstanceOf(
        NotFoundException,
      );

      expect(
        tx.emailVerification.upsert,
      ).not.toHaveBeenCalled();
    });

    it('skips customers whose email is already verified', async () => {
      tx.customer.findUnique
        .mockResolvedValueOnce({
          ...customer,
          emailVerifiedAt: new Date(),
        });

      await expect(
        service.create(customer.id),
      ).resolves.toBeNull();

      expect(
        tx.emailVerification.upsert,
      ).not.toHaveBeenCalled();
    });

    it('enforces the resend cooldown', async () => {
      tx.customer.findUnique
        .mockResolvedValueOnce({
          ...customer,

          emailVerification: {
            updatedAt: new Date(
              Date.now() - 30_000,
            ),
          },
        });

      await expect(
        service.create(customer.id),
      ).rejects.toMatchObject({
        status: HttpStatus.TOO_MANY_REQUESTS,
      });

      expect(
        tx.emailVerification.upsert,
      ).not.toHaveBeenCalled();
    });

    it('allows resending after exactly 60 seconds', async () => {
      tx.customer.findUnique
        .mockResolvedValueOnce({
          ...customer,

          emailVerification: {
            updatedAt: new Date(
              Date.now() - 60_000,
            ),
          },
        });

      const result = await service.create(
        customer.id,
      );

      expect(result).not.toBeNull();

      expect(
        tx.emailVerification.upsert,
      ).toHaveBeenCalledTimes(1);
    });

    it('requests a customer row lock before creating a token', async () => {
      await service.create(customer.id);

      expect(tx.$queryRaw).toHaveBeenCalledTimes(1);

      expect(
        tx.$queryRaw.mock.invocationCallOrder[0],
      ).toBeLessThan(
        tx.emailVerification.upsert.mock
          .invocationCallOrder[0],
      );
    });
  });

  describe('verify', () => {
    it('verifies a valid email address', async () => {
      const token = generateToken();

      await expect(
        service.verify(token),
      ).resolves.toBeUndefined();

      expect(
        tx.emailVerification.findUnique,
      ).toHaveBeenCalledWith({
        where: {
          tokenHash: hashToken(token),
        },

        select: {
          customerId: true,
          email: true,
          expiresAt: true,
        },
      });

      expect(
        tx.customer.updateMany,
      ).toHaveBeenCalledWith({
        where: {
          id: customer.id,
          email: customer.email,
          emailVerifiedAt: null,
        },

        data: {
          emailVerifiedAt: expect.any(Date),
        },
      });
    });

    it('consumes a verification token during verification', async () => {
      const token = generateToken();

      await service.verify(token);

      expect(
        tx.emailVerification.deleteMany,
      ).toHaveBeenCalledWith({
        where: {
          customerId: customer.id,
          tokenHash: hashToken(token),

          expiresAt: {
            gt: expect.any(Date),
          },
        },
      });
    });

    it('rejects malformed tokens without querying the database', async () => {
      await expect(
        service.verify('invalid-token'),
      ).rejects.toBeInstanceOf(
        BadRequestException,
      );

      expect(
        prismaMock.$transaction,
      ).not.toHaveBeenCalled();
    });

    it('rejects unknown verification tokens', async () => {
      tx.emailVerification.findUnique
        .mockResolvedValueOnce(null);

      await expect(
        service.verify(generateToken()),
      ).rejects.toBeInstanceOf(
        BadRequestException,
      );

      expect(
        tx.customer.updateMany,
      ).not.toHaveBeenCalled();
    });

    it('rejects expired verification tokens', async () => {
      tx.emailVerification.findUnique
        .mockResolvedValueOnce({
          ...validVerification(),

          expiresAt: new Date(
            Date.now() - 1_000,
          ),
        });

      await expect(
        service.verify(generateToken()),
      ).rejects.toBeInstanceOf(
        BadRequestException,
      );

      expect(
        tx.customer.updateMany,
      ).not.toHaveBeenCalled();
    });

    it('rejects tokens at the exact expiration time', async () => {
      tx.emailVerification.findUnique
        .mockResolvedValueOnce({
          ...validVerification(),
          expiresAt: new Date(Date.now()),
        });

      await expect(
        service.verify(generateToken()),
      ).rejects.toBeInstanceOf(
        BadRequestException,
      );

      expect(
        tx.emailVerification.deleteMany,
      ).not.toHaveBeenCalled();
    });

    it('rejects previously consumed or replaced tokens', async () => {
      tx.emailVerification.deleteMany
        .mockResolvedValueOnce({
          count: 0,
        });

      await expect(
        service.verify(generateToken()),
      ).rejects.toBeInstanceOf(
        BadRequestException,
      );

      expect(
        tx.customer.updateMany,
      ).not.toHaveBeenCalled();
    });

    it('rejects verification when the customer email no longer matches', async () => {
      tx.customer.updateMany
        .mockResolvedValueOnce({
          count: 0,
        });

      await expect(
        service.verify(generateToken()),
      ).rejects.toBeInstanceOf(
        BadRequestException,
      );

      expect(
        tx.customer.updateMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: customer.id,
            email: customer.email,
            emailVerifiedAt: null,
          },
        }),
      );
    });

    it('executes verification inside a transaction', async () => {
      await service.verify(generateToken());

      expect(
        prismaMock.$transaction,
      ).toHaveBeenCalledTimes(1);

      expect(
        tx.$queryRaw,
      ).toHaveBeenCalledTimes(1);
    });
  });

  describe('deleteExpired', () => {
    it('removes expired verification records', async () => {
      prismaMock.emailVerification.deleteMany
        .mockResolvedValueOnce({
          count: 5,
        });

      await expect(
        service.deleteExpired(),
      ).resolves.toBe(5);

      expect(
        prismaMock.emailVerification.deleteMany,
      ).toHaveBeenCalledWith({
        where: {
          expiresAt: {
            lte: expect.any(Date),
          },
        },
      });
    });
  });
});