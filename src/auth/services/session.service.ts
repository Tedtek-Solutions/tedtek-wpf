import { Injectable } from '@nestjs/common';

import {
  createHash,
  randomBytes,
} from 'node:crypto';

import {
  PrismaService,
} from '../../common/prisma/prisma.service';

import {
  authenticatedCustomerSelect,
} from '../types/authenticated-customer';

import type {
  AuthenticatedSession,
  CreatedAuthSession,
} from '../types/auth-session';

const TOKEN_BYTES = 32;

const SESSION_DURATION_MS =
  7 * 24 * 60 * 60 * 1000;

const TOKEN_PATTERN =
  /^[A-Za-z0-9_-]{43}$/;

@Injectable()
export class SessionService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  async create(
    customerId: string,
  ): Promise<CreatedAuthSession> {
    const token = randomBytes(
      TOKEN_BYTES,
    ).toString('base64url');

    const tokenHash = this.hashToken(token);

    const expiresAt = new Date(
      Date.now() + SESSION_DURATION_MS,
    );

    await this.prisma.authSession.create({
      data: {
        customerId,
        tokenHash,
        expiresAt,
      },
    });

    return {
      token,
      expiresAt,
    };
  }

  async authenticate(
    token: string,
  ): Promise<AuthenticatedSession | null> {
    if (!this.isValidToken(token)) {
      return null;
    }

    const tokenHash = this.hashToken(token);

    const session =
      await this.prisma.authSession.findFirst({
        where: {
          tokenHash,

          expiresAt: {
            gt: new Date(),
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

    if (!session) {
      return null;
    }

    return {
      sessionId: session.id,
      customer: session.customer,
      expiresAt: session.expiresAt,
    };
  }

  async revoke(token: string): Promise<void> {
    if (!this.isValidToken(token)) {
      return;
    }

    await this.prisma.authSession.deleteMany({
      where: {
        tokenHash: this.hashToken(token),
      },
    });
  }

  async revokeAll(
    customerId: string,
  ): Promise<number> {
    const result =
      await this.prisma.authSession.deleteMany({
        where: {
          customerId,
        },
      });

    return result.count;
  }

  async deleteExpired(): Promise<number> {
    const result =
      await this.prisma.authSession.deleteMany({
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
    if (!TOKEN_PATTERN.test(token)) {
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
}