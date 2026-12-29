import { Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { performance } from 'node:perf_hooks';

export type PublicRequestPolicy =
  | 'login'
  | 'register'
  | 'preview'
  | 'requestEmailVerification'
  | 'verifyEmail'
  | 'forgotPassword'
  | 'resetPassword';

interface WindowBudget {
  max: number;
  durationMs: number;
}

interface Counter {
  count: number;
  expiresAt: number;
}

const ROUTE_BUDGETS: Record<
  PublicRequestPolicy,
  WindowBudget
> = {
  login: {
    max: 10,
    durationMs: 10_000,
  },

  register: {
    max: 5,
    durationMs: 10_000,
  },

  preview: {
    max: 20,
    durationMs: 10_000,
  },

  requestEmailVerification: {
    max: 10,
    durationMs: 60_000,
  },

  verifyEmail: {
    max: 30,
    durationMs: 60_000,
  },

  forgotPassword: {
    max: 20,
    durationMs: 60_000,
  },

  resetPassword: {
    max: 30,
    durationMs: 60_000,
  },
};

const EMAIL_BUDGETS: Partial<
  Record<PublicRequestPolicy, WindowBudget>
> = {
  login: {
    max: 8,
    durationMs: 15 * 60_000,
  },

  register: {
    max: 3,
    durationMs: 15 * 60_000,
  },

  forgotPassword: {
    max: 3,
    durationMs: 15 * 60_000,
  },
};

const VERIFICATION_ACCOUNT_BUDGET: WindowBudget = {
  max: 5,
  durationMs: 60 * 60_000,
};

const MAX_EMAIL_COUNTERS = 4_096;
const MAX_ACCOUNT_COUNTERS = 4_096;

@Injectable()
export class PublicRequestLimiter {
  private readonly routes =
    new Map<string, Counter>();

  private readonly emails =
    new Map<string, Counter>();

  private readonly verificationAccounts =
    new Map<string, Counter>();

  consume(
    policy: PublicRequestPolicy,
    email?: unknown,
    now = performance.now(),
  ): number {
    const routeRetry = this.consumeWindow(
      this.routes,
      policy,
      ROUTE_BUDGETS[policy],
      now,
    );

    if (routeRetry) {
      return routeRetry;
    }

    const budget = EMAIL_BUDGETS[policy];

    if (
      !budget ||
      typeof email !== 'string' ||
      email.length > 512
    ) {
      return 0;
    }

    const normalized = email.trim().toLowerCase();

    if (
      !normalized ||
      normalized.length > 254 ||
      !normalized.includes('@')
    ) {
      return 0;
    }

    const digest = this.hash(normalized);

    return this.consumeBoundedWindow(
      this.emails,
      `${policy}:${digest}`,
      budget,
      MAX_EMAIL_COUNTERS,
      now,
    );
  }

  consumeVerificationAccount(
    customerId: string,
    now = performance.now(),
  ): number {
    return this.consumeBoundedWindow(
      this.verificationAccounts,
      this.hash(customerId),
      VERIFICATION_ACCOUNT_BUDGET,
      MAX_ACCOUNT_COUNTERS,
      now,
    );
  }

  private consumeBoundedWindow(
    counters: Map<string, Counter>,
    key: string,
    budget: WindowBudget,
    capacity: number,
    now: number,
  ): number {
    if (
      !counters.has(key) &&
      counters.size >= capacity
    ) {
      let nextExpiry = Infinity;

      for (const [counterKey, counter] of counters) {
        if (now >= counter.expiresAt) {
          counters.delete(counterKey);
        } else {
          nextExpiry = Math.min(
            nextExpiry,
            counter.expiresAt,
          );
        }
      }

      if (counters.size >= capacity) {
        return this.retryAfter(nextExpiry, now);
      }
    }

    return this.consumeWindow(
      counters,
      key,
      budget,
      now,
    );
  }

  private consumeWindow(
    counters: Map<string, Counter>,
    key: string,
    budget: WindowBudget,
    now: number,
  ): number {
    const current = counters.get(key);

    if (!current || now >= current.expiresAt) {
      counters.set(key, {
        count: 1,
        expiresAt: now + budget.durationMs,
      });

      return 0;
    }

    if (current.count >= budget.max) {
      return this.retryAfter(
        current.expiresAt,
        now,
      );
    }

    current.count++;

    return 0;
  }

  private retryAfter(
    expiresAt: number,
    now: number,
  ): number {
    return Math.max(
      1,
      Math.ceil((expiresAt - now) / 1000),
    );
  }

  private hash(value: string): string {
    return createHash('sha256')
      .update(value, 'utf8')
      .digest('hex');
  }
}