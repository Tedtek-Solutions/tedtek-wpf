import {
  BadRequestException,
  Injectable,
} from '@nestjs/common';

import {
  createHash,
  randomBytes,
} from 'node:crypto';

import {
  PrismaService,
} from '../../common/prisma/prisma.service';

import {
  PasswordService,
} from './password.service';

const TOKEN_BYTES = 32;

const TOKEN_DURATION_MS =
  30 * 60 * 1000;

const RESEND_COOLDOWN_MS =
  60 * 1000;

const TOKEN_PATTERN =
  /^[A-Za-z0-9_-]{43}$/;

export interface CreatedPasswordReset {
  email: string;
  token: string;
  expiresAt: Date;
}

@Injectable()
export class PasswordResetService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordService: PasswordService,
  ) {}

  async create(
    email: string,
  ): Promise<CreatedPasswordReset | null> {
    const normalizedEmail =
      email.trim().toLowerCase();

    return this.prisma.$transaction(
      async (tx) => {
        // Serialize reset requests for this customer.
        await tx.$queryRaw`
          SELECT "id"
          FROM "Customer"
          WHERE "email" = ${normalizedEmail}
          FOR UPDATE
        `;

        const customer =
          await tx.customer.findUnique({
            where: {
              email: normalizedEmail,
            },

            select: {
              id: true,
              email: true,

              passwordReset: {
                select: {
                  updatedAt: true,
                },
              },
            },
          });

        if (!customer) {
          return null;
        }

        const now = Date.now();

        const existing =
          customer.passwordReset;

        if (
          existing &&
          now - existing.updatedAt.getTime() <
            RESEND_COOLDOWN_MS
        ) {
          return null;
        }

        const token = randomBytes(
          TOKEN_BYTES,
        ).toString('base64url');

        const tokenHash =
          this.hashToken(token);

        const expiresAt = new Date(
          now + TOKEN_DURATION_MS,
        );

        const data = {
          email: customer.email,
          tokenHash,
          expiresAt,
        };

        await tx.passwordReset.upsert({
          where: {
            customerId: customer.id,
          },

          create: {
            customerId: customer.id,
            ...data,
          },

          update: data,
        });

        return {
          email: customer.email,
          token,
          expiresAt,
        };
      },
    );
  }

  async reset(
    token: string,
    password: string,
  ): Promise<{ email: string }> {
    if (!this.isValidToken(token)) {
      throw this.invalidTokenError();
    }

    const tokenHash =
      this.hashToken(token);

    const reset =
      await this.prisma.passwordReset.findUnique({
        where: {
          tokenHash,
        },

        select: {
          id: true,
          customerId: true,
          email: true,
          expiresAt: true,
        },
      });

    if (
      !reset ||
      reset.expiresAt.getTime() <= Date.now()
    ) {
      throw this.invalidTokenError();
    }

    // Hash outside the transaction to avoid
    // holding database locks during scrypt.
    const passwordHash =
      await this.passwordService.hash(password);

    await this.prisma.$transaction(
      async (tx) => {
        await tx.$queryRaw`
          SELECT "id"
          FROM "Customer"
          WHERE "id" = ${reset.customerId}
          FOR UPDATE
        `;

        // Atomically consume the current token.
        const consumed =
          await tx.passwordReset.deleteMany({
            where: {
              id: reset.id,
              customerId: reset.customerId,
              tokenHash,
              email: reset.email,

              expiresAt: {
                gt: new Date(),
              },
            },
          });

        if (consumed.count !== 1) {
          throw this.invalidTokenError();
        }

        // Ensure the email address has not changed.
        const updated =
          await tx.customer.updateMany({
            where: {
              id: reset.customerId,
              email: reset.email,
            },

            data: {
              passwordHash,
            },
          });

        if (updated.count !== 1) {
          throw this.invalidTokenError();
        }

        // Sign out existing sessions on all devices.
        await tx.authSession.deleteMany({
          where: {
            customerId: reset.customerId,
          },
        });
      },
    );

    return {
      email: reset.email,
    };
  }

  async deleteExpired(): Promise<number> {
    const result =
      await this.prisma.passwordReset.deleteMany({
        where: {
          expiresAt: {
            lte: new Date(),
          },
        },
      });

    return result.count;
  }

  private isValidToken(
    token: string,
  ): boolean {
    if (
      typeof token !== 'string' ||
      !TOKEN_PATTERN.test(token)
    ) {
      return false;
    }

    const decoded = Buffer.from(
      token,
      'base64url',
    );

    return (
      decoded.length === TOKEN_BYTES &&
      decoded.toString('base64url') === token
    );
  }

  private hashToken(token: string): string {
    return createHash('sha256')
      .update(token, 'utf8')
      .digest('hex');
  }

  private invalidTokenError() {
    return new BadRequestException(
      'This password reset link is invalid or has expired.',
    );
  }
}