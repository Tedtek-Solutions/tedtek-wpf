import {
  ServiceUnavailableException,
} from '@nestjs/common';

import {
  ConfigService,
} from '@nestjs/config';

import {
  BrevoEmailProvider,
} from '../src/common/email/providers/brevo-email.provider';

describe('BrevoEmailProvider', () => {
  let provider: BrevoEmailProvider;

  const fetchMock = jest.fn();

  const originalFetch = global.fetch;

  const configuration = {
    BREVO_API_KEY: 'test-api-key',
    EMAIL_FROM_NAME: 'Tedtek Solutions',
    EMAIL_FROM_ADDRESS: 'noreply@tedtek.com.ng',
  };

  const message = {
    to: 'customer@example.com',
    subject: 'Verify your email',
    html: '<p>Verify your email</p>',
    text: 'Verify your email',
  };

  beforeEach(() => {
    jest.resetAllMocks();

    global.fetch = fetchMock;

    provider = new BrevoEmailProvider(
      new ConfigService(configuration),
    );

    fetchMock.mockResolvedValue(
      Response.json(
        {
          messageId: 'message-1',
        },
        {
          status: 201,
        },
      ),
    );
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('submits a transactional email', async () => {
    await expect(
      provider.send(message),
    ).resolves.toEqual({
      messageId: 'message-1',
    });

    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.brevo.com/v3/smtp/email',

      expect.objectContaining({
        method: 'POST',

        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          'api-key': 'test-api-key',
        },

        redirect: 'error',
        signal: expect.any(AbortSignal),
      }),
    );
  });

  it('sends the expected email payload', async () => {
    await provider.send(message);

    const options = fetchMock.mock.calls[0][1];

    expect(JSON.parse(options.body)).toEqual({
      sender: {
        name: 'Tedtek Solutions',
        email: 'noreply@tedtek.com.ng',
      },

      to: [
        {
          email: message.to,
        },
      ],

      subject: message.subject,
      htmlContent: message.html,
      textContent: message.text,
    });
  });

  it.each([
    'BREVO_API_KEY',
    'EMAIL_FROM_NAME',
    'EMAIL_FROM_ADDRESS',
  ])(
    'rejects missing configuration for %s',
    async (key) => {
      provider = new BrevoEmailProvider(
        new ConfigService({
          ...configuration,
          [key]: '',
        }),
      );

      await expect(
        provider.send(message),
      ).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );

      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it.each([400, 401, 403, 429, 500, 503])(
    'handles Brevo HTTP error %i',
    async (status) => {
      fetchMock.mockResolvedValueOnce(
        Response.json(
          {
            message: 'Internal provider information',
          },
          {
            status,
          },
        ),
      );

      await expect(
        provider.send(message),
      ).rejects.toThrow(
        'Email delivery is temporarily unavailable.',
      );
    },
  );

  it('rejects a response without a message ID', async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json({
        success: true,
      }),
    );

    await expect(
      provider.send(message),
    ).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('rejects malformed JSON responses', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response('invalid JSON', {
        status: 201,
      }),
    );

    await expect(
      provider.send(message),
    ).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('handles network failures safely', async () => {
    fetchMock.mockRejectedValueOnce(
      new Error('Sensitive network information'),
    );

    await expect(
      provider.send(message),
    ).rejects.toThrow(
      'Email delivery is temporarily unavailable.',
    );
  });

  it('handles request timeouts', async () => {
    fetchMock.mockRejectedValueOnce(
      new DOMException(
        'Request timed out',
        'TimeoutError',
      ),
    );

    await expect(
      provider.send(message),
    ).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});