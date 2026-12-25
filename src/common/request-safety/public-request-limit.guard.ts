import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';
import {
  PublicRequestLimiter,
  type PublicRequestPolicy,
} from './public-request-limiter';

const POLICY_KEY = 'public-request-policy';

export const PublicRequestLimit = (policy: PublicRequestPolicy) =>
  SetMetadata(POLICY_KEY, policy);

@Injectable()
export class PublicRequestLimitGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly limiter: PublicRequestLimiter,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const policy = this.reflector.get<PublicRequestPolicy>(
      POLICY_KEY,
      context.getHandler(),
    );
    if (!policy) return true;

    const http = context.switchToHttp();
    const request = http.getRequest<Request>();
    const retryAfter = this.limiter.consume(policy, request.body?.email);
    if (!retryAfter) return true;

    const response = http.getResponse<Response>();
    response.setHeader('Retry-After', String(retryAfter));
    response.setHeader('Cache-Control', 'no-store');

    throw new HttpException(
      'Too many requests. Please try again later.',
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}
