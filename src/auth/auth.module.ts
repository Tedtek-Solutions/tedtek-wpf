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

import {
  PasswordRecoveryController,
} from './password-recovery.controller';

import {
  PasswordResetService,
} from './services/password-reset.service';
@Module({
  imports: [
    CustomersModule,
    EmailModule,
    RequestSafetyModule,
  ],

  controllers: [
    AuthController,
    EmailVerificationController,
    PasswordRecoveryController,
  ],

  providers: [
    AuthService,
    PasswordService,
    SessionService,
    EmailVerificationService,
    PasswordResetService,
    AuthGuard,
  ],

  exports: [
    AuthService,
    PasswordService,
    SessionService,
    EmailVerificationService,
    PasswordResetService,
    AuthGuard,
  ],
})
export class AuthModule {}