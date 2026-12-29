import {
  Inject,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';

import {
  ConfigService,
} from '@nestjs/config';

import {
  EMAIL_PROVIDER,
} from './email-provider.interface';

import type {
  EmailDeliveryResult,
  EmailProvider,
} from './email-provider.interface';

import {
  verifyEmailTemplate,
  type EmailTemplate,
} from './templates/verify-email.template';

import {
  resetPasswordTemplate,
} from './templates/reset-password.template';

import {
  passwordChangedTemplate,
} from './templates/password-changed.template';

export interface SendVerificationEmailInput {
  email: string;
  token: string;
}

export interface SendPasswordResetEmailInput {
  email: string;
  token: string;
}

export interface SendPasswordChangedEmailInput {
  email: string;
}

type EmailActionPath =
  | '/verify-email'
  | '/reset-password';

@Injectable()
export class EmailService {
  constructor(
    @Inject(EMAIL_PROVIDER)
    private readonly provider: EmailProvider,

    private readonly config: ConfigService,
  ) {}

  async sendVerificationEmail({
    email,
    token,
  }: SendVerificationEmailInput): Promise<EmailDeliveryResult> {
    const verificationUrl =
      this.buildActionUrl(
        '/verify-email',
        token,
      );

    return this.sendTemplate(
      email,
      verifyEmailTemplate({
        verificationUrl,
      }),
    );
  }

  async sendPasswordResetEmail({
    email,
    token,
  }: SendPasswordResetEmailInput): Promise<EmailDeliveryResult> {
    const resetUrl =
      this.buildActionUrl(
        '/reset-password',
        token,
      );

    return this.sendTemplate(
      email,
      resetPasswordTemplate({
        resetUrl,
      }),
    );
  }

  async sendPasswordChangedEmail({
    email,
  }: SendPasswordChangedEmailInput): Promise<EmailDeliveryResult> {
    return this.sendTemplate(
      email,
      passwordChangedTemplate(),
    );
  }

  private sendTemplate(
    email: string,
    template: EmailTemplate,
  ): Promise<EmailDeliveryResult> {
    return this.provider.send({
      to: email,
      subject: template.subject,
      html: template.html,
      text: template.text,
    });
  }

  private buildActionUrl(
    path: EmailActionPath,
    token: string,
  ): string {
    const appUrl = this.config
      .get<string>('APP_URL')
      ?.trim();

    if (!appUrl) {
      throw this.configurationError(path);
    }

    let base: URL;

    try {
      base = new URL(appUrl);
    } catch {
      throw this.configurationError(path);
    }

    const environment =
      this.config.get<string>('NODE_ENV');

    const localDevelopment =
      environment !== 'production' &&
      base.protocol === 'http:' &&
      (
        base.hostname === 'localhost' ||
        base.hostname === '127.0.0.1'
      );

    if (
      (!localDevelopment &&
        base.protocol !== 'https:') ||
      base.username ||
      base.password ||
      base.search ||
      base.hash ||
      base.pathname !== '/'
    ) {
      throw this.configurationError(path);
    }

    const url = new URL(path, base);

    url.hash = new URLSearchParams({
      token,
    }).toString();

    return url.toString();
  }

  private configurationError(
    path: EmailActionPath,
  ) {
    return new ServiceUnavailableException(
      path === '/verify-email'
        ? 'Email verification is temporarily unavailable.'
        : 'Password recovery is temporarily unavailable.',
    );
  }
}