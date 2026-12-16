import {
  ConflictException,
  Injectable,
} from '@nestjs/common';

import { Prisma } from '@prisma/client';

import {
  PrismaService,
} from '../common/prisma/prisma.service';

import {
  authenticatedCustomerSelect,
  type AuthenticatedCustomer,
} from '../auth/types/authenticated-customer';

interface CreateCustomerInput {
  firstName: string;
  lastName: string;
  email: string;
  passwordHash: string;
}

const customerCredentialsSelect = {
  ...authenticatedCustomerSelect,
  passwordHash: true,
} satisfies Prisma.CustomerSelect;

export type CustomerCredentials =
  Prisma.CustomerGetPayload<{
    select: typeof customerCredentialsSelect;
  }>;

@Injectable()
export class CustomersService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  async create(
    input: CreateCustomerInput,
  ): Promise<AuthenticatedCustomer> {
    try {
      return await this.prisma.customer.create({
        data: {
          firstName: input.firstName.trim(),
          lastName: input.lastName.trim(),
          email: this.normalizeEmail(input.email),
          passwordHash: input.passwordHash,
        },

        select: authenticatedCustomerSelect,
      });
    } catch (error: unknown) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'An account with this email already exists.',
        );
      }

      throw error;
    }
  }

  async findCredentialsByEmail(
    email: string,
  ): Promise<CustomerCredentials | null> {
    return this.prisma.customer.findUnique({
      where: {
        email: this.normalizeEmail(email),
      },

      select: customerCredentialsSelect,
    });
  }

  async findById(
    id: string,
  ): Promise<AuthenticatedCustomer | null> {
    return this.prisma.customer.findUnique({
      where: {
        id,
      },

      select: authenticatedCustomerSelect,
    });
  }

  private normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }
}