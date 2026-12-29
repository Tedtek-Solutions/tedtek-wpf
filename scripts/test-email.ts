import 'reflect-metadata';

import {
  Module,
} from '@nestjs/common';

import {
  NestFactory,
} from '@nestjs/core';

import {
  ConfigModule,
} from '@nestjs/config';

import {
  randomBytes,
} from 'node:crypto';

import {
  EmailModule,
} from '../src/common/email/email.module';

import {
  EmailService,
} from '../src/common/email/email.service';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),

    EmailModule,
  ],
})
class EmailTestModule {}

async function bootstrap() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'This script is for development only.',
    );
  }

  const recipient = process.argv[2]?.trim();

  if (
    !recipient ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)
  ) {
    throw new Error(
      'Provide a valid recipient email address.',
    );
  }

  const app =
    await NestFactory.createApplicationContext(
      EmailTestModule,
      {
        logger: false,
        abortOnError: false,
      },
    );

  try {
    const emailService = app.get(EmailService);

    const result =
      await emailService.sendVerificationEmail({
        email: recipient,

        token: randomBytes(32)
          .toString('base64url'),
      });

    console.log(
      'Email accepted by Brevo.',
    );

    console.log(
      'Message ID:',
      result.messageId,
    );
  } finally {
    await app.close();
  }
}

bootstrap().catch((error: unknown) => {
  console.error('Email test failed:', {
    name:
      error instanceof Error
        ? error.name
        : 'Unknown error',

    message:
      error instanceof Error
        ? error.message
        : 'Unknown failure',
  });

  process.exitCode = 1;
});