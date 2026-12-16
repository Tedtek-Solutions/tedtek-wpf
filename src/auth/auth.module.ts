import { Module } from '@nestjs/common';

import {
  CustomersModule,
} from '../customers/customers.module';

import {
  AuthController,
} from './auth.controller';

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
  AuthGuard,
} from './guards/auth.guard';

@Module({
  imports: [
    CustomersModule,
  ],

  controllers: [
    AuthController,
  ],

  providers: [
    AuthService,
    PasswordService,
    SessionService,
    AuthGuard,
  ],

  exports: [
    AuthService,
    PasswordService,
    SessionService,
    AuthGuard,
  ],
})
export class AuthModule {}