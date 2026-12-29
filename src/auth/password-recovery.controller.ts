import {
  Body,
  Controller,
  Header,
  HttpCode,
  HttpStatus,
  Logger,
  Post,
} from '@nestjs/common';

import {
  PasswordResetService,
} from './services/password-reset.service';

import {
  EmailService,
} from '../common/email/email.service';

import {
  ForgotPasswordDto,
} from './dto/forgot-password.dto';

import {
  ResetPasswordDto,
} from './dto/reset-password.dto';

import {
  PublicRequestLimit,
} from '../common/request-safety/public-request-limit.guard';

@Controller('auth')
export class PasswordRecoveryController {
  private readonly logger = new Logger(
    PasswordRecoveryController.name,
  );

  constructor(
    private readonly passwordResetService:
      PasswordResetService,

    private readonly emailService:
      EmailService,
  ) {}

  @PublicRequestLimit('forgotPassword')
  @Post('forgot-password')
  @HttpCode(HttpStatus.ACCEPTED)
  @Header('Cache-Control', 'no-store')
  forgotPassword(
    @Body() dto: ForgotPasswordDto,
  ) {
    const email = dto.email;

    // Return the same response before performing
    // account-dependent work.
    setImmediate(() => {
      void this.processRecoveryRequest(email);
    });

    return {
      success: true,

      message:
        'If an account exists with this email address, you will receive a password reset link shortly.',

      data: null,
    };
  }

  @PublicRequestLimit('resetPassword')
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  async resetPassword(
    @Body() dto: ResetPasswordDto,
  ) {
    const result =
      await this.passwordResetService.reset(
        dto.token,
        dto.password,
      );

    // The password change has already committed.
    // Notification failures must not undo it.
    setImmediate(() => {
      void this.sendPasswordChangedNotification(
        result.email,
      );
    });

    return {
      success: true,

      message:
        'Your password has been reset successfully. Please sign in with your new password.',

      data: null,
    };
  }

  private async processRecoveryRequest(
    email: string,
  ): Promise<void> {
    try {
      const reset =
        await this.passwordResetService.create(
          email,
        );

      if (!reset) {
        return;
      }

      await this.emailService
        .sendPasswordResetEmail({
          email: reset.email,
          token: reset.token,
        });
    } catch {
      // Never log passwords, email addresses,
      // reset tokens or complete reset URLs.
      this.logger.error(
        'Unable to process password recovery request.',
      );
    }
  }

  private async sendPasswordChangedNotification(
    email: string,
  ): Promise<void> {
    try {
      await this.emailService
        .sendPasswordChangedEmail({
          email,
        });
    } catch {
      this.logger.error(
        'Unable to deliver password change notification.',
      );
    }
  }
}