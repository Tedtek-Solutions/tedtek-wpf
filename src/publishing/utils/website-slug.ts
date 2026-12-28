import { BadRequestException } from '@nestjs/common';

const RESERVED_SLUGS = new Set([
  'www',
  'api',
  'admin',
  'app',
  'web',
  'wpf',
  'mail',
  'webmail',
  'smtp',
  'imap',
  'autodiscover',
  'autoconfig',
  'ns1',
  'ns2',
  'auth',
  'accounts',
  'dashboard',
  'billing',
  'support',
  'status',
  'cdn',
  'assets',
  'static',
  'dev',
  'staging',
  'preview',
  'sites',
  'blog',
  'docs',
  'tedtek',

  // Reserved Tedtek products.
  'dealroom',
  'jobsignal',
  'tendersignal',
  'feetracker',
  'lms',
  'pms',
]);

export function normalizeWebsiteSlug(value: unknown): string {
  if (typeof value !== 'string') {
    throw new BadRequestException(
      'A website subdomain is required.',
    );
  }

  const input = value.trim();

  if (!/^[A-Za-z0-9-]+$/.test(input)) {
    throw new BadRequestException(
      'Subdomains may only contain letters, numbers and hyphens.',
    );
  }

  const slug = input.toLowerCase();

  if (
    slug.length < 3 ||
    slug.length > 63 ||
    slug.startsWith('-') ||
    slug.endsWith('-') ||
    slug.includes('--')
  ) {
    throw new BadRequestException(
      'Invalid website subdomain.',
    );
  }

  if (RESERVED_SLUGS.has(slug)) {
    throw new BadRequestException(
      'This subdomain is reserved.',
    );
  }

  return slug;
}