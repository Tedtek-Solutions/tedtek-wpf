import {
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';

import {
  SessionService,
} from '../services/session.service';

import type {
  AuthenticatedRequest,
} from '../types/authenticated-request';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly sessionService: SessionService,
  ) {}

  async canActivate(
    context: ExecutionContext,
  ): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<AuthenticatedRequest>();

    const token = this.extractToken(
      request.headers.authorization,
    );

    if (!token) {
      throw new UnauthorizedException(
        'Authentication required.',
      );
    }

    const session =
      await this.sessionService.authenticate(token);

    if (!session) {
      throw new UnauthorizedException(
        'Invalid or expired session.',
      );
    }

    request.auth = {
      token,
      session,
    };

    return true;
  }

  private extractToken(
    authorization: string | undefined,
  ): string | null {
    if (!authorization) {
      return null;
    }

    const match = authorization.match(
      /^Bearer ([A-Za-z0-9_-]{43})$/i,
    );

    return match?.[1] ?? null;
  }
}