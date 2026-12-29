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
} from './templates/verify-email.template';

export interface SendVerificationEmailInput {
  email: string;
  token: string;
}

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
      this.buildVerificationUrl(token);

    const template = verifyEmailTemplate({
      verificationUrl,
    });

    return this.provider.send({
      to: email,
      subject: template.subject,
      html: template.html,
      text: template.text,
    });
  }

  private buildVerificationUrl(
    token: string,
  ): string {
    const appUrl = this.config
      .get<string>('APP_URL')
      ?.trim();

    if (!appUrl) {
      throw this.configurationError();
    }

    let base: URL;

    try {
      base = new URL(appUrl);
    } catch {
      throw this.configurationError();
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
      throw this.configurationError();
    }

    const url = new URL('/verify-email', base);

    url.hash = new URLSearchParams({
      token,
    }).toString();

    return url.toString();
  }

  private configurationError() {
    return new ServiceUnavailableException(
      'Email verification is temporarily unavailable.',
    );
  }
}