import {
  Body,
  Controller,
  Header,
  HttpCode,
  HttpException,
  HttpStatus,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';

import type {
  Response,
} from 'express';

import {
  AuthGuard,
} from './guards/auth.guard';

import {
  CurrentCustomer,
} from './decorators/current-customer.decorator';

import type {
  AuthenticatedCustomer,
} from './types/authenticated-customer';

import {
  EmailVerificationService,
} from './services/email-verification.service';

import {
  VerifyEmailDto,
} from './dto/verify-email.dto';

import {
  EmailService,
} from '../common/email/email.service';

import {
  PublicRequestLimit,
} from '../common/request-safety/public-request-limit.guard';

import {
  PublicRequestLimiter,
} from '../common/request-safety/public-request-limiter';

@Controller('auth')
export class EmailVerificationController {
  constructor(
    private readonly verificationService:
      EmailVerificationService,

    private readonly emailService:
      EmailService,

    private readonly limiter:
      PublicRequestLimiter,
  ) {}

  @Post('request-email-verification')
  @UseGuards(AuthGuard)
  @PublicRequestLimit('requestEmailVerification')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  async requestVerification(
    @CurrentCustomer()
    customer: AuthenticatedCustomer,

    @Res({ passthrough: true })
    response: Response,
  ) {
    if (customer.emailVerifiedAt) {
      return {
        success: true,
        message: 'Your email is already verified.',

        data: {
          alreadyVerified: true,
        },
      };
    }

    const retryAfter =
      this.limiter.consumeVerificationAccount(
        customer.id,
      );

    if (retryAfter) {
      response.setHeader(
        'Retry-After',
        String(retryAfter),
      );

      response.setHeader(
        'Cache-Control',
        'no-store',
      );

      throw new HttpException(
        'Too many verification requests. Please try again later.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const verification =
      await this.verificationService.create(
        customer.id,
      );

    if (!verification) {
      return {
        success: true,
        message: 'Your email is already verified.',

        data: {
          alreadyVerified: true,
        },
      };
    }

    await this.emailService.sendVerificationEmail({
      email: verification.email,
      token: verification.token,
    });

    return {
      success: true,

      message:
        'Verification email sent. Please check your inbox.',

      data: {
        alreadyVerified: false,
      },
    };
  }

  @Post('verify-email')
  @PublicRequestLimit('verifyEmail')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  async verifyEmail(
    @Body() dto: VerifyEmailDto,
  ) {
    await this.verificationService.verify(
      dto.token,
    );

    return {
      success: true,
      message: 'Your email has been verified successfully.',
      data: null,
    };
  }
}