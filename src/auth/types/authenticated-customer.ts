import type { Prisma } from '@prisma/client';

export const authenticatedCustomerSelect = {
  id: true,
  firstName: true,
  lastName: true,
  email: true,
  emailVerifiedAt: true,
} satisfies Prisma.CustomerSelect;

export type AuthenticatedCustomer =
  Prisma.CustomerGetPayload<{
    select: typeof authenticatedCustomerSelect;
  }>;