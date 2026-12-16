import {
  ConflictException,
} from '@nestjs/common';

import {
  Test,
  type TestingModule,
} from '@nestjs/testing';

import { Prisma } from '@prisma/client';

import {
  CustomersService,
} from '../src/customers/customers.service';

import {
  PrismaService,
} from '../src/common/prisma/prisma.service';

import {
  authenticatedCustomerSelect,
} from '../src/auth/types/authenticated-customer';

describe('CustomersService', () => {
  let service: CustomersService;
  let moduleRef: TestingModule;

  const customer = {
    id: 'customer-1',
    firstName: 'Example',
    lastName: 'Customer',
    email: 'customer@example.com',
    emailVerifiedAt: null,
  };

  const input = {
    firstName: ' Example ',
    lastName: ' Customer ',
    email: ' CUSTOMER@EXAMPLE.COM ',
    passwordHash: 'secure-password-hash',
  };

  const prismaMock = {
    customer: {
      create: jest.fn(),
      findUnique: jest.fn(),
    },
  };

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({
      providers: [
        CustomersService,

        {
          provide: PrismaService,
          useValue: prismaMock,
        },
      ],
    }).compile();

    service = moduleRef.get(CustomersService);
  });

  beforeEach(() => {
    jest.resetAllMocks();
  });

  afterAll(async () => {
    await moduleRef.close();
  });

  it('normalizes customer information', async () => {
    prismaMock.customer.create
      .mockResolvedValueOnce(customer);

    const result = await service.create(input);

    expect(result).toEqual(customer);

    expect(
      prismaMock.customer.create,
    ).toHaveBeenCalledWith({
      data: {
        firstName: 'Example',
        lastName: 'Customer',
        email: 'customer@example.com',
        passwordHash: input.passwordHash,
      },

      select: authenticatedCustomerSelect,
    });
  });

  it('handles unique constraint violations', async () => {
    prismaMock.customer.create
      .mockRejectedValueOnce(
        new Prisma.PrismaClientKnownRequestError(
          'Unique constraint failed',
          {
            code: 'P2002',
            clientVersion: '6.19.3',
          },
        ),
      );

    await expect(
      service.create(input),
    ).rejects.toThrow(ConflictException);
  });

  it('propagates unexpected database errors', async () => {
    prismaMock.customer.create
      .mockRejectedValueOnce(
        new Error('Database unavailable'),
      );

    await expect(
      service.create(input),
    ).rejects.toThrow('Database unavailable');
  });

  it('normalizes email when looking up credentials', async () => {
    prismaMock.customer.findUnique
      .mockResolvedValueOnce({
        ...customer,
        passwordHash: input.passwordHash,
      });

    await service.findCredentialsByEmail(
      input.email,
    );

    expect(
      prismaMock.customer.findUnique,
    ).toHaveBeenCalledWith({
      where: {
        email: 'customer@example.com',
      },

      select: {
        ...authenticatedCustomerSelect,
        passwordHash: true,
      },
    });
  });

  it('excludes password hashes from customer profile queries', async () => {
    prismaMock.customer.findUnique
      .mockResolvedValueOnce(customer);

    await expect(
      service.findById(customer.id),
    ).resolves.toEqual(customer);

    expect(
      prismaMock.customer.findUnique,
    ).toHaveBeenCalledWith({
      where: {
        id: customer.id,
      },

      select: authenticatedCustomerSelect,
    });
  });
});