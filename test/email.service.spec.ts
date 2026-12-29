import {
  ServiceUnavailableException,
} from '@nestjs/common';

import {
  ConfigService,
} from '@nestjs/config';

import {
  EmailService,
} from '../src/common/email/email.service';

describe('EmailService', () => {
  let service: EmailService;

  const provider = {
    send: jest.fn(),
  };

  const email = 'customer@example.com';

  const token = Buffer.alloc(32, 1)
    .toString('base64url');

  function createService(
    appUrl: string,
    environment = 'production',
  ) {
    return new EmailService(
      provider,

      new ConfigService({
        APP_URL: appUrl,
        NODE_ENV: environment,
      }),
    );
  }

  beforeEach(() => {
    jest.resetAllMocks();

    provider.send.mockResolvedValue({
      messageId: 'message-1',
    });

    service = createService(
      'https://tedtek.com.ng',
    );
  });

  it('sends a verification email', async () => {
    await expect(
      service.sendVerificationEmail({
        email,
        token,
      }),
    ).resolves.toEqual({
      messageId: 'message-1',
    });

    expect(provider.send).toHaveBeenCalledWith({
      to: email,

      subject:
        'Verify your email address | Tedtek Solutions',

      html: expect.any(String),
      text: expect.any(String),
    });
  });

  it('includes the verification link in both email formats', async () => {
    await service.sendVerificationEmail({
      email,
      token,
    });

    const expectedUrl =
      `https://tedtek.com.ng/verify-email#token=${token}`;

    expect(provider.send).toHaveBeenCalledWith(
      expect.objectContaining({
        html: expect.stringContaining(expectedUrl),
        text: expect.stringContaining(expectedUrl),
      }),
    );
  });

  it('includes the expiration notice', async () => {
    await service.sendVerificationEmail({
      email,
      token,
    });

    expect(provider.send).toHaveBeenCalledWith(
      expect.objectContaining({
        html: expect.stringContaining('30 minutes'),
        text: expect.stringContaining('30 minutes'),
      }),
    );
  });

  it('supports localhost during development', async () => {
    service = createService(
      'http://localhost:3000',
      'development',
    );

    await service.sendVerificationEmail({
      email,
      token,
    });

    expect(provider.send).toHaveBeenCalledWith(
      expect.objectContaining({
        text: expect.stringContaining(
          `http://localhost:3000/verify-email#token=${token}`,
        ),
      }),
    );
  });

  it.each([
    '',
    'invalid-url',
    'http://tedtek.com.ng',
    'http://localhost:3000',
    'https://user:password@tedtek.com.ng',
    'https://tedtek.com.ng/unexpected',
    'https://tedtek.com.ng?redirect=example',
  ])(
    'rejects invalid production URL %s',
    async (appUrl) => {
      service = createService(appUrl);

      await expect(
        service.sendVerificationEmail({
          email,
          token,
        }),
      ).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );

      expect(provider.send).not.toHaveBeenCalled();
    },
  );

  it('propagates delivery failures', async () => {
    provider.send.mockRejectedValueOnce(
      new ServiceUnavailableException(),
    );

    await expect(
      service.sendVerificationEmail({
        email,
        token,
      }),
    ).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});