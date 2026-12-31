import {
  PrismaClient,
  WebsiteTier,
  EntitlementStatus,
  EntitlementSource,
} from '@prisma/client';

import { config } from 'dotenv';

config();

const [websiteDraftId, action] =
  process.argv.slice(2);

const databaseUrl = process.env.DATABASE_URL;

const supportedActions = [
  'FREE',
  'GET_ONLINE',
  'BUSINESS_PRO',
  'BUSINESS_GROWTH',
  'EXPIRE',
  'SUSPEND',
  'REVOKE',
  'STATUS',
] as const;

function validateEnvironment(): void {
  if (
    process.env.NODE_ENV &&
    process.env.NODE_ENV !== 'development'
  ) {
    throw new Error(
      'This script is restricted to development.',
    );
  }

  if (!databaseUrl) {
    throw new Error(
      'DATABASE_URL is missing.',
    );
  }

  const url = new URL(databaseUrl);

  if (
    !['postgres:', 'postgresql:'].includes(
      url.protocol,
    ) ||
    !['localhost', '127.0.0.1'].includes(
      url.hostname,
    ) ||
    url.pathname !== '/wpf_db' ||
    url.searchParams.has('host')
  ) {
    throw new Error(
      'Only the local wpf_db database is permitted.',
    );
  }
}

function validateArguments(): void {
  if (
    !websiteDraftId ||
    !/^[A-Za-z0-9_-]{1,128}$/.test(
      websiteDraftId,
    )
  ) {
    throw new Error(
      'Provide a valid website draft ID.',
    );
  }

  if (
    !action ||
    !supportedActions.some(
      (item) => item === action,
    )
  ) {
    throw new Error(
      `Supported actions: ${supportedActions.join(', ')}`,
    );
  }
}

async function main() {
  validateEnvironment();
  validateArguments();

  const prisma = new PrismaClient({
    datasources: {
      db: {
        url: databaseUrl!,
      },
    },
  });

  try {
    const result = await prisma.$transaction(
      async (tx) => {
        await tx.$queryRaw`
          SELECT "id"
          FROM "WebsiteDraft"
          WHERE "id" = ${websiteDraftId}
          FOR UPDATE
        `;

        const draft =
          await tx.websiteDraft.findUnique({
            where: {
              id: websiteDraftId,
            },

            select: {
              id: true,

              entitlement: {
                select: {
                  id: true,
                  tier: true,
                  source: true,
                  status: true,
                  startsAt: true,
                  expiresAt: true,
                  revokedAt: true,
                },
              },
            },
          });

        if (!draft) {
          throw new Error(
            'Website draft not found.',
          );
        }

        const existing = draft.entitlement;

        const testId =
          `dev-test-${websiteDraftId}`;

        if (action === 'STATUS') {
          return existing;
        }

        if (
          existing &&
          (
            existing.id !== testId ||
            existing.source !==
              EntitlementSource.MANUAL
          )
        ) {
          throw new Error(
            'Refusing to modify an existing non-test entitlement.',
          );
        }

        if (action === 'FREE') {
          if (existing) {
            await tx.websiteEntitlement.delete({
              where: {
                id: testId,
                websiteDraftId,
              },
            });
          }

          return null;
        }

        if (
          action === 'EXPIRE' ||
          action === 'SUSPEND' ||
          action === 'REVOKE'
        ) {
          if (!existing) {
            throw new Error(
              'Create a test entitlement first.',
            );
          }

          const status =
            action === 'EXPIRE'
              ? EntitlementStatus.EXPIRED
              : action === 'SUSPEND'
                ? EntitlementStatus.SUSPENDED
                : EntitlementStatus.REVOKED;

          return tx.websiteEntitlement.update({
            where: {
              id: testId,
              websiteDraftId,
            },

            data: {
              status,

              expiresAt:
                action === 'EXPIRE'
                  ? new Date(Date.now() - 1000)
                  : existing.expiresAt,

              revokedAt:
                action === 'REVOKE'
                  ? new Date()
                  : null,
            },
          });
        }

        const tier = action as WebsiteTier;

        const data = {
          tier,

          status: EntitlementStatus.ACTIVE,

          source: EntitlementSource.MANUAL,

          startsAt: new Date(),

          expiresAt: new Date(
            Date.now() +
              30 * 24 * 60 * 60 * 1000,
          ),

          revokedAt: null,
        };

        return tx.websiteEntitlement.upsert({
          where: {
            id: testId,
          },

          create: {
            id: testId,
            websiteDraftId,
            ...data,
          },

          update: data,
        });
      },
    );

    console.log({
      websiteDraftId,
      action,
      entitlement: result,
    });
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(
    error instanceof Error
      ? error.message
      : 'Unable to update test entitlement.',
  );

  process.exitCode = 1;
});