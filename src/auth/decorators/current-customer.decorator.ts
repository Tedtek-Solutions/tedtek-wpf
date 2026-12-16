import {
  createParamDecorator,
  UnauthorizedException,
  type ExecutionContext,
} from '@nestjs/common';

import type {
  AuthenticatedCustomer,
} from '../types/authenticated-customer';

import type {
  AuthenticatedRequest,
  RequestAuthContext,
} from '../types/authenticated-request';

function getAuthContext(
  context: ExecutionContext,
): RequestAuthContext {
  const request = context
    .switchToHttp()
    .getRequest<AuthenticatedRequest>();

  if (!request.auth) {
    throw new UnauthorizedException(
      'Authentication required.',
    );
  }

  return request.auth;
}

export const CurrentCustomer =
  createParamDecorator(
    (
      _data: unknown,
      context: ExecutionContext,
    ): AuthenticatedCustomer => {
      return getAuthContext(context)
        .session.customer;
    },
  );

export const CurrentSessionToken =
  createParamDecorator(
    (
      _data: unknown,
      context: ExecutionContext,
    ): string => {
      return getAuthContext(context).token;
    },
  );