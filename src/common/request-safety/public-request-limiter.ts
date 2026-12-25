import { Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { performance } from 'node:perf_hooks';

export type PublicRequestPolicy = 'login' | 'register' | 'preview';

interface WindowBudget {
  max: number;
  durationMs: number;
}

interface Counter {
  count: number;
  expiresAt: number;
}

const ROUTE_BUDGETS: Record<PublicRequestPolicy, WindowBudget> = {
  login: { max: 10, durationMs: 10_000 },
  register: { max: 5, durationMs: 10_000 },
  preview: { max: 20, durationMs: 10_000 },
};

const EMAIL_BUDGETS: Partial<Record<PublicRequestPolicy, WindowBudget>> = {
  login: { max: 8, durationMs: 15 * 60_000 },
  register: { max: 3, durationMs: 15 * 60_000 },
};

const MAX_EMAIL_COUNTERS = 4_096;

@Injectable()
export class PublicRequestLimiter {
  private readonly routes = new Map<string, Counter>();
  private readonly emails = new Map<string, Counter>();

  // Returns a positive Retry-After value (seconds) if a budget is exhausted.
  // These are intentionally aggregate, single-process pilot limits. Never trust
  // an arbitrary X-Forwarded-For header from the public API or frontend proxy.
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
    if (routeRetry) return routeRetry;

    const budget = EMAIL_BUDGETS[policy];
    if (!budget || typeof email !== 'string' || email.length > 512) return 0;

    const normalized = email.trim().toLowerCase();
    if (!normalized || normalized.length > 254 || !normalized.includes('@')) {
      return 0;
    }

    // Do not retain raw email addresses or depend on whether an account exists.
    const digest = createHash('sha256').update(normalized).digest('hex');
    const key = `${policy}:${digest}`;

    if (!this.emails.has(key) && this.emails.size >= MAX_EMAIL_COUNTERS) {
      let nextExpiry = Infinity;
      for (const [counterKey, counter] of this.emails) {
        if (now >= counter.expiresAt) {
          this.emails.delete(counterKey);
        } else {
          nextExpiry = Math.min(nextExpiry, counter.expiresAt);
        }
      }
      // Never evict an active counter, which would allow a quota bypass.
      if (this.emails.size >= MAX_EMAIL_COUNTERS) {
        return this.retryAfter(nextExpiry, now);
      }
    }

    return this.consumeWindow(this.emails, key, budget, now);
  }

  private consumeWindow(
    counters: Map<string, Counter>,
    key: string,
    budget: WindowBudget,
    now: number,
  ): number {
    const current = counters.get(key);
    if (!current || now >= current.expiresAt) {
      counters.set(key, { count: 1, expiresAt: now + budget.durationMs });
      return 0;
    }

    if (current.count >= budget.max) {
      return this.retryAfter(current.expiresAt, now);
    }

    current.count++;
    return 0;
  }

  private retryAfter(expiresAt: number, now: number): number {
    return Math.max(1, Math.ceil((expiresAt - now) / 1000));
  }
}
