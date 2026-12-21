import type {
  AuthenticatedCustomer,
} from './authenticated-customer';

export interface CreatedAuthSession {
  token: string;
  expiresAt: Date;
}

export interface AuthenticatedSession {
  sessionId: string;
  customer: AuthenticatedCustomer;
  expiresAt: Date;
}
