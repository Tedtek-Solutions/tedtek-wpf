import { Module } from '@nestjs/common';

import {
  CustomersModule,
} from '../customers/customers.module';

import {
  EmailModule,
} from '../common/email/email.module';

import {
  RequestSafetyModule,
} from '../common/request-safety/request-safety.module';

import {
  AuthController,
} from './auth.controller';

import {
  EmailVerificationController,
} from './email-verification.controller';

import {
  AuthService,
} from './auth.service';

import {
  PasswordService,
} from './services/password.service';

import {
  SessionService,
} from './services/session.service';

import {
  EmailVerificationService,
} from './services/email-verification.service';

import {
  AuthGuard,
} from './guards/auth.guard';

@Module({
  imports: [
    CustomersModule,
    EmailModule,
    RequestSafetyModule,
  ],

  controllers: [
    AuthController,
    EmailVerificationController,
  ],

  providers: [
    AuthService,
    PasswordService,
    SessionService,
    EmailVerificationService,
    AuthGuard,
  ],

  exports: [
    AuthService,
    PasswordService,
    SessionService,
    EmailVerificationService,
    AuthGuard,
  ],
})
export class AuthModule {}