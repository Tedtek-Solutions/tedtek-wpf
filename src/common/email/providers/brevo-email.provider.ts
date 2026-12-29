import {
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';

import {
  ConfigService,
} from '@nestjs/config';

import type {
  EmailDeliveryResult,
  EmailMessage,
  EmailProvider,
} from '../email-provider.interface';

const BREVO_API_URL =
  'https://api.brevo.com/v3/smtp/email';

const REQUEST_TIMEOUT_MS = 10_000;

@Injectable()
export class BrevoEmailProvider
  implements EmailProvider
{
  constructor(
    private readonly config: ConfigService,
  ) {}

  async send(
    message: EmailMessage,
  ): Promise<EmailDeliveryResult> {
    const apiKey = this.config
      .get<string>('BREVO_API_KEY')
      ?.trim();

    const senderEmail = this.config
      .get<string>('EMAIL_FROM_ADDRESS')
      ?.trim();

    const senderName = this.config
      .get<string>('EMAIL_FROM_NAME')
      ?.trim();

    if (!apiKey || !senderEmail || !senderName) {
      throw this.deliveryError();
    }

    try {
      const response = await fetch(
        BREVO_API_URL,
        {
          method: 'POST',

          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            'api-key': apiKey,
          },

          body: JSON.stringify({
            sender: {
              name: senderName,
              email: senderEmail,
            },

            to: [
              {
                email: message.to,
              },
            ],

            subject: message.subject,
            htmlContent: message.html,
            textContent: message.text,
          }),

          redirect: 'error',

          signal: AbortSignal.timeout(
            REQUEST_TIMEOUT_MS,
          ),
        },
      );

      if (!response.ok) {
        throw this.deliveryError();
      }

      const result: unknown =
        await response.json();

      if (
        !result ||
        typeof result !== 'object' ||
        !('messageId' in result) ||
        typeof result.messageId !== 'string' ||
        !result.messageId.trim()
      ) {
        throw this.deliveryError();
      }

      return {
        messageId: result.messageId,
      };
    } catch {
      throw this.deliveryError();
    }
  }

  private deliveryError() {
    return new ServiceUnavailableException(
      'Email delivery is temporarily unavailable. Please try again later.',
    );
  }
}