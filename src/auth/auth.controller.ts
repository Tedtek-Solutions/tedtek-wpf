import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';

import {
  AuthService,
} from './auth.service';

import {
  RegisterDto,
} from './dto/register.dto';

import {
  LoginDto,
} from './dto/login.dto';

import {
  AuthGuard,
} from './guards/auth.guard';

import {
  CurrentCustomer,
  CurrentSessionToken,
} from './decorators/current-customer.decorator';

import type {
  AuthenticatedCustomer,
} from './types/authenticated-customer';

import { PublicRequestLimit } from '../common/request-safety/public-request-limit.guard';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
  ) {}

  @PublicRequestLimit('register')
  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  @Header('Cache-Control', 'no-store')
  async register(
    @Body() dto: RegisterDto,
  ) {
    const result =
      await this.authService.register(dto);

    return {
      success: true,
      message: 'Account created successfully.',

      data: {
        customer: result.customer,
        session: result.session,
      },
    };
  }

  @PublicRequestLimit('login')
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  async login(
    @Body() dto: LoginDto,
  ) {
    const result =
      await this.authService.login(dto);

    return {
      success: true,
      message: 'Logged in successfully.',

      data: {
        customer: result.customer,
        session: result.session,
      },
    };
  }

  @Get('me')
  @UseGuards(AuthGuard)
  @Header('Cache-Control', 'no-store')
  getCurrentCustomer(
    @CurrentCustomer()
    customer: AuthenticatedCustomer,
  ) {
    return {
      success: true,
      message:
        'Customer information retrieved successfully.',

      data: {
        customer,
      },
    };
  }

  @Post('logout')
  @UseGuards(AuthGuard)
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  async logout(
    @CurrentSessionToken()
    token: string,
  ) {
    await this.authService.logout(token);

    return {
      success: true,
      message: 'Logged out successfully.',
      data: null,
    };
  }
}