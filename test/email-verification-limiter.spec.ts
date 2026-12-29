import {
  PublicRequestLimiter,
} from '../src/common/request-safety/public-request-limiter';

describe('Email verification rate limiting', () => {
  let limiter: PublicRequestLimiter;

  beforeEach(() => {
    limiter = new PublicRequestLimiter();
  });

  it('allows verification requests within the hourly account budget', () => {
    for (let i = 0; i < 5; i++) {
      expect(
        limiter.consumeVerificationAccount(
          'customer-1',
          i * 60_000,
        ),
      ).toBe(0);
    }
  });

  it('rejects the sixth request within an hour', () => {
    for (let i = 0; i < 5; i++) {
      limiter.consumeVerificationAccount(
        'customer-1',
        0,
      );
    }

    expect(
      limiter.consumeVerificationAccount(
        'customer-1',
        0,
      ),
    ).toBe(3600);
  });

  it('isolates customer verification budgets', () => {
    for (let i = 0; i < 5; i++) {
      limiter.consumeVerificationAccount(
        'customer-1',
        0,
      );
    }

    expect(
      limiter.consumeVerificationAccount(
        'customer-2',
        0,
      ),
    ).toBe(0);
  });

  it('resets the account budget after one hour', () => {
    for (let i = 0; i < 5; i++) {
      limiter.consumeVerificationAccount(
        'customer-1',
        0,
      );
    }

    expect(
      limiter.consumeVerificationAccount(
        'customer-1',
        3_600_000,
      ),
    ).toBe(0);
  });

  it('returns the remaining cooldown in seconds', () => {
    for (let i = 0; i < 5; i++) {
      limiter.consumeVerificationAccount(
        'customer-1',
        0,
      );
    }

    expect(
      limiter.consumeVerificationAccount(
        'customer-1',
        3_599_500,
      ),
    ).toBe(1);
  });

  it('limits aggregate verification email requests', () => {
    for (let i = 0; i < 10; i++) {
      expect(
        limiter.consume(
          'requestEmailVerification',
          undefined,
          0,
        ),
      ).toBe(0);
    }

    expect(
      limiter.consume(
        'requestEmailVerification',
        undefined,
        0,
      ),
    ).toBe(60);
  });

  it('limits aggregate token confirmation attempts', () => {
    for (let i = 0; i < 30; i++) {
      expect(
        limiter.consume(
          'verifyEmail',
          undefined,
          0,
        ),
      ).toBe(0);
    }

    expect(
      limiter.consume(
        'verifyEmail',
        undefined,
        0,
      ),
    ).toBe(60);
  });

  it('keeps confirmation and email request budgets independent', () => {
    for (let i = 0; i < 10; i++) {
      limiter.consume(
        'requestEmailVerification',
        undefined,
        0,
      );
    }

    expect(
      limiter.consume(
        'verifyEmail',
        undefined,
        0,
      ),
    ).toBe(0);
  });

  it('preserves the existing registration email limit', () => {
    for (let i = 0; i < 3; i++) {
      limiter.consume(
        'register',
        'customer@example.com',
        0,
      );
    }

    expect(
      limiter.consume(
        'register',
        'CUSTOMER@example.com',
        0,
      ),
    ).toBe(900);
  });

  it('does not evict active customer counters at capacity', () => {
    for (let i = 0; i < 4096; i++) {
      limiter.consumeVerificationAccount(
        `customer-${i}`,
        0,
      );
    }

    expect(
      limiter.consumeVerificationAccount(
        'new-customer',
        0,
      ),
    ).toBe(3600);

    expect(
      limiter.consumeVerificationAccount(
        'new-customer',
        3_600_000,
      ),
    ).toBe(0);
  });
});