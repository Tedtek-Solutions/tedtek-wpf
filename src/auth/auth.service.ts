import {
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

import {
  CustomersService,
} from '../customers/customers.service';

import {
  PasswordService,
} from './services/password.service';

import {
  SessionService,
} from './services/session.service';

import type {
  RegisterDto,
} from './dto/register.dto';

import type {
  LoginDto,
} from './dto/login.dto';

import type {
  AuthenticatedCustomer,
} from './types/authenticated-customer';

import type {
  CreatedAuthSession,
} from './types/auth-session';

export interface AuthResult {
  customer: AuthenticatedCustomer;
  session: CreatedAuthSession;
}

const DUMMY_PASSWORD_HASH = [
  'scrypt-v1',
  '0'.repeat(32),
  '0'.repeat(128),
].join('$');

@Injectable()
export class AuthService {
  constructor(
    private readonly customersService: CustomersService,

    private readonly passwordService: PasswordService,

    private readonly sessionService: SessionService,
  ) {}

  async register(
    dto: RegisterDto,
  ): Promise<AuthResult> {
    const passwordHash =
      await this.passwordService.hash(
        dto.password,
      );

    const customer =
      await this.customersService.create({
        firstName: dto.firstName,
        lastName: dto.lastName,
        email: dto.email,
        passwordHash,
      });

    const session =
      await this.sessionService.create(
        customer.id,
      );

    return {
      customer,
      session,
    };
  }

  async login(
    dto: LoginDto,
  ): Promise<AuthResult> {
    const credentials =
      await this.customersService
        .findCredentialsByEmail(dto.email);

    const passwordHash =
      credentials?.passwordHash ??
      DUMMY_PASSWORD_HASH;

    const passwordMatches =
      await this.passwordService.verify(
        dto.password,
        passwordHash,
      );

    if (!credentials || !passwordMatches) {
      throw new UnauthorizedException(
        'Invalid email or password.',
      );
    }

    const customer: AuthenticatedCustomer = {
      id: credentials.id,
      firstName: credentials.firstName,
      lastName: credentials.lastName,
      email: credentials.email,
      emailVerifiedAt:
        credentials.emailVerifiedAt,
    };

    const session =
      await this.sessionService.create(
        customer.id,
      );

    return {
      customer,
      session,
    };
  }

  async logout(token: string): Promise<void> {
    await this.sessionService.revoke(token);
  }
}