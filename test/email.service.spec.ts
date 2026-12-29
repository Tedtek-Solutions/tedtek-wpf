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

  describe('password recovery', () => {
    it('sends a password reset email', async () => {
      await expect(
        service.sendPasswordResetEmail({
          email,
          token,
        }),
      ).resolves.toEqual({
        messageId: 'message-1',
      });

      expect(provider.send).toHaveBeenCalledWith({
        to: email,

        subject:
          'Reset your password | Tedtek Solutions',

        html: expect.any(String),
        text: expect.any(String),
      });
    });

    it('includes the reset link in both email formats', async () => {
      await service.sendPasswordResetEmail({
        email,
        token,
      });

      const expectedUrl =
        `https://tedtek.com.ng/reset-password#token=${token}`;

      expect(provider.send).toHaveBeenCalledWith(
        expect.objectContaining({
          html: expect.stringContaining(
            expectedUrl,
          ),

          text: expect.stringContaining(
            expectedUrl,
          ),
        }),
      );
    });

    it('includes the password reset expiration notice', async () => {
      await service.sendPasswordResetEmail({
        email,
        token,
      });

      expect(provider.send).toHaveBeenCalledWith(
        expect.objectContaining({
          html: expect.stringContaining(
            '30 minutes',
          ),

          text: expect.stringContaining(
            '30 minutes',
          ),
        }),
      );
    });

    it('supports local password recovery during development', async () => {
      service = createService(
        'http://localhost:3000',
        'development',
      );

      await service.sendPasswordResetEmail({
        email,
        token,
      });

      expect(provider.send).toHaveBeenCalledWith(
        expect.objectContaining({
          text: expect.stringContaining(
            `http://localhost:3000/reset-password#token=${token}`,
          ),
        }),
      );
    });

    it('rejects insecure production reset URLs', async () => {
      service = createService(
        'http://tedtek.com.ng',
      );

      await expect(
        service.sendPasswordResetEmail({
          email,
          token,
        }),
      ).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );

      expect(
        provider.send,
      ).not.toHaveBeenCalled();
    });

    it('does not place reset tokens in query parameters', async () => {
      await service.sendPasswordResetEmail({
        email,
        token,
      });

      const message =
        provider.send.mock.calls[0][0];

      expect(message.html).not.toContain(
        '?token=',
      );

      expect(message.text).not.toContain(
        '?token=',
      );
    });

    it('propagates reset email delivery failures', async () => {
      provider.send.mockRejectedValueOnce(
        new ServiceUnavailableException(),
      );

      await expect(
        service.sendPasswordResetEmail({
          email,
          token,
        }),
      ).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );
    });

    it('sends a password changed notification', async () => {
      await expect(
        service.sendPasswordChangedEmail({
          email,
        }),
      ).resolves.toEqual({
        messageId: 'message-1',
      });

      expect(provider.send).toHaveBeenCalledWith({
        to: email,

        subject:
          'Your password has been changed | Tedtek Solutions',

        html: expect.any(String),
        text: expect.any(String),
      });
    });

    it('does not include reset tokens in security notifications', async () => {
      await service.sendPasswordChangedEmail({
        email,
      });

      const message =
        provider.send.mock.calls[0][0];

      expect(message.html).not.toContain(
        '#token=',
      );

      expect(message.text).not.toContain(
        '#token=',
      );
    });

    it('includes the account recovery link in security notifications', async () => {
      await service.sendPasswordChangedEmail({
        email,
      });

      expect(provider.send).toHaveBeenCalledWith(
        expect.objectContaining({
          html: expect.stringContaining(
            'https://tedtek.com.ng/forgot-password',
          ),

          text: expect.stringContaining(
            'https://tedtek.com.ng/forgot-password',
          ),
        }),
      );
    });
  });
});