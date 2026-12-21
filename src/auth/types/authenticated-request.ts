import type { Request } from 'express';

import type {
  AuthenticatedSession,
} from './auth-session';

export interface RequestAuthContext {
  token: string;
  session: AuthenticatedSession;
}

export interface AuthenticatedRequest
  extends Request {
  auth?: RequestAuthContext;
}