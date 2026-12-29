import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import {
  createHash,
  randomBytes,
} from 'node:crypto';

import {
  PrismaService,
} from '../../common/prisma/prisma.service';

const TOKEN_BYTES = 32;

const TOKEN_DURATION_MS =
  30 * 60 * 1000;

const RESEND_COOLDOWN_MS =
  60 * 1000;

const TOKEN_PATTERN =
  /^[A-Za-z0-9_-]{43}$/;

export interface CreatedEmailVerification {
  email: string;
  token: string;
  expiresAt: Date;
}

@Injectable()
export class EmailVerificationService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  async create(
    customerId: string,
  ): Promise<CreatedEmailVerification | null> {
    return this.prisma.$transaction(
      async (tx) => {
        // Serialize verification requests per customer.
        await tx.$queryRaw`
          SELECT "id"
          FROM "Customer"
          WHERE "id" = ${customerId}
          FOR UPDATE
        `;

        const customer =
          await tx.customer.findUnique({
            where: {
              id: customerId,
            },

            select: {
              id: true,
              email: true,
              emailVerifiedAt: true,

              emailVerification: {
                select: {
                  updatedAt: true,
                },
              },
            },
          });

        if (!customer) {
          throw new NotFoundException(
            'Customer not found.',
          );
        }

        if (customer.emailVerifiedAt) {
          return null;
        }

        const now = Date.now();

        const existing =
          customer.emailVerification;

        if (
          existing &&
          now - existing.updatedAt.getTime() <
            RESEND_COOLDOWN_MS
        ) {
          throw new HttpException(
            'Please wait before requesting another verification email.',
            HttpStatus.TOO_MANY_REQUESTS,
          );
        }

        const token = randomBytes(
          TOKEN_BYTES,
        ).toString('base64url');

        const tokenHash =
          this.hashToken(token);

        const expiresAt = new Date(
          now + TOKEN_DURATION_MS,
        );

        await tx.emailVerification.upsert({
          where: {
            customerId,
          },

          create: {
            customerId,
            email: customer.email,
            tokenHash,
            expiresAt,
          },

          update: {
            email: customer.email,
            tokenHash,
            expiresAt,
          },
        });

        return {
          email: customer.email,
          token,
          expiresAt,
        };
      },
    );
  }

  async verify(token: string): Promise<void> {
    if (!this.isValidToken(token)) {
      throw this.invalidTokenError();
    }

    const tokenHash = this.hashToken(token);

    await this.prisma.$transaction(
      async (tx) => {
        const verification =
          await tx.emailVerification.findUnique({
            where: {
              tokenHash,
            },

            select: {
              customerId: true,
              email: true,
              expiresAt: true,
            },
          });

        if (
          !verification ||
          verification.expiresAt.getTime() <=
            Date.now()
        ) {
          throw this.invalidTokenError();
        }

        // Use the same lock order as token creation.
        await tx.$queryRaw`
          SELECT "id"
          FROM "Customer"
          WHERE "id" = ${verification.customerId}
          FOR UPDATE
        `;

        const now = new Date();

        const consumed =
          await tx.emailVerification.deleteMany({
            where: {
              customerId:
                verification.customerId,
              tokenHash,
              expiresAt: {
                gt: now,
              },
            },
          });

        if (consumed.count !== 1) {
          throw this.invalidTokenError();
        }

        const updated =
          await tx.customer.updateMany({
            where: {
              id: verification.customerId,
              email: verification.email,
              emailVerifiedAt: null,
            },

            data: {
              emailVerifiedAt: now,
            },
          });

        if (updated.count !== 1) {
          throw this.invalidTokenError();
        }
      },
    );
  }

  async deleteExpired(): Promise<number> {
    const result =
      await this.prisma.emailVerification.deleteMany({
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

  private invalidTokenError(): BadRequestException {
    return new BadRequestException(
      'This verification link is invalid or has expired.',
    );
  }
}