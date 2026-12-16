import {
  Test,
  type TestingModule,
} from '@nestjs/testing';

import {
  createHash,
  randomBytes,
} from 'node:crypto';

import {
  SessionService,
} from '../src/auth/services/session.service';

import {
  PrismaService,
} from '../src/common/prisma/prisma.service';

import {
  authenticatedCustomerSelect,
} from '../src/auth/types/authenticated-customer';

describe('SessionService', () => {
  let service: SessionService;
  let moduleRef: TestingModule;

  const customer = {
    id: 'customer-1',
    firstName: 'Theo',
    lastName: 'Example',
    email: 'customer@example.com',
    emailVerifiedAt: null,
  };

  const prismaMock = {
    authSession: {
      create: jest.fn(),
      findFirst: jest.fn(),
      deleteMany: jest.fn(),
    },
  };

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({
      providers: [
        SessionService,

        {
          provide: PrismaService,
          useValue: prismaMock,
        },
      ],
    }).compile();

    service = moduleRef.get(SessionService);
  });

  beforeEach(() => {
    jest.resetAllMocks();
  });

  afterAll(async () => {
    await moduleRef.close();
  });

  it('creates a secure session token', async () => {
    const session = await service.create(
      customer.id,
    );

    expect(session.token).toMatch(
      /^[A-Za-z0-9_-]{43}$/,
    );

    expect(
      Buffer.from(
        session.token,
        'base64url',
      ),
    ).toHaveLength(32);

    expect(
      session.expiresAt.getTime(),
    ).toBeGreaterThan(Date.now());
  });

  it('stores only the session token hash', async () => {
    const session = await service.create(
      customer.id,
    );

    const expectedHash = createHash('sha256')
      .update(session.token)
      .digest('hex');

    expect(
      prismaMock.authSession.create,
    ).toHaveBeenCalledWith({
      data: {
        customerId: customer.id,
        tokenHash: expectedHash,
        expiresAt: session.expiresAt,
      },
    });

    expect(expectedHash).not.toBe(
      session.token,
    );
  });

  it('creates a unique token for every session', async () => {
    const first = await service.create(
      customer.id,
    );

    const second = await service.create(
      customer.id,
    );

    expect(first.token).not.toBe(
      second.token,
    );
  });

  it('authenticates a valid session', async () => {
    const token = randomBytes(32)
      .toString('base64url');

    const expiresAt = new Date(
      Date.now() + 60_000,
    );

    prismaMock.authSession.findFirst
      .mockResolvedValueOnce({
        id: 'session-1',
        expiresAt,
        customer,
      });

    await expect(
      service.authenticate(token),
    ).resolves.toEqual({
      sessionId: 'session-1',
      customer,
      expiresAt,
    });

    expect(
      prismaMock.authSession.findFirst,
    ).toHaveBeenCalledWith({
      where: {
        tokenHash: createHash('sha256')
          .update(token)
          .digest('hex'),

        expiresAt: {
          gt: expect.any(Date),
        },
      },

      select: {
        id: true,
        expiresAt: true,

        customer: {
          select: authenticatedCustomerSelect,
        },
      },
    });
  });

  it('rejects unknown or expired sessions', async () => {
    prismaMock.authSession.findFirst
      .mockResolvedValueOnce(null);

    const token = randomBytes(32)
      .toString('base64url');

    await expect(
      service.authenticate(token),
    ).resolves.toBeNull();
  });

  it('rejects malformed tokens without querying the database', async () => {
    await expect(
      service.authenticate('invalid-token'),
    ).resolves.toBeNull();

    expect(
      prismaMock.authSession.findFirst,
    ).not.toHaveBeenCalled();
  });

  it('revokes a session', async () => {
    const token = randomBytes(32)
      .toString('base64url');

    await service.revoke(token);

    expect(
      prismaMock.authSession.deleteMany,
    ).toHaveBeenCalledWith({
      where: {
        tokenHash: createHash('sha256')
          .update(token)
          .digest('hex'),
      },
    });
  });

  it('revokes all sessions belonging to a customer', async () => {
    prismaMock.authSession.deleteMany
      .mockResolvedValueOnce({
        count: 3,
      });

    await expect(
      service.revokeAll(customer.id),
    ).resolves.toBe(3);

    expect(
      prismaMock.authSession.deleteMany,
    ).toHaveBeenCalledWith({
      where: {
        customerId: customer.id,
      },
    });
  });

  it('removes expired sessions', async () => {
    prismaMock.authSession.deleteMany
      .mockResolvedValueOnce({
        count: 5,
      });

    await expect(
      service.deleteExpired(),
    ).resolves.toBe(5);

    expect(
      prismaMock.authSession.deleteMany,
    ).toHaveBeenCalledWith({
      where: {
        expiresAt: {
          lte: expect.any(Date),
        },
      },
    });
  });
});