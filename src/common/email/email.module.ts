import {
  Module,
} from '@nestjs/common';

import {
  ConfigModule,
  ConfigService,
} from '@nestjs/config';

import {
  EMAIL_PROVIDER,
} from './email-provider.interface';

import type {
  EmailProvider,
} from './email-provider.interface';

import {
  EmailService,
} from './email.service';

import {
  BrevoEmailProvider,
} from './providers/brevo-email.provider';

@Module({
  imports: [
    ConfigModule,
  ],

  providers: [
    EmailService,
    BrevoEmailProvider,

    {
      provide: EMAIL_PROVIDER,

      inject: [
        ConfigService,
        BrevoEmailProvider,
      ],

      useFactory: (
        config: ConfigService,
        brevo: BrevoEmailProvider,
      ): EmailProvider => {
        const provider = config
          .get<string>('EMAIL_PROVIDER')
          ?.trim()
          .toLowerCase() || 'brevo';

        switch (provider) {
          case 'brevo':
            return brevo;

          default:
            throw new Error(
              'Unsupported email provider.',
            );
        }
      },
    },
  ],

  exports: [
    EmailService,
  ],
})
export class EmailModule {}