import { BadRequestException } from '@nestjs/common';

import {
  normalizeWebsiteSlug,
} from '../src/publishing/utils/website-slug';

describe('Website slug validation', () => {
  it.each([
    ['abc-business', 'abc-business'],
    ['ABC-Business', 'abc-business'],
    ['  my-business  ', 'my-business'],
    ['business123', 'business123'],
    ['abc', 'abc'],
    ['a'.repeat(63), 'a'.repeat(63)],
  ])('normalizes %s to %s', (input, expected) => {
    expect(normalizeWebsiteSlug(input)).toBe(expected);
  });

  it.each([
    '',
    'ab',
    'a'.repeat(64),
    '-business',
    'business-',
    'my--business',
    'my_business',
    'my business',
    'business.com',
    'https://business.com',
    'www',
    'API',
    'admin',
    'dealroom',
    'jobsignal',
    'feetracker',
    'éxample',
    null,
    undefined,
    123,
  ])('rejects invalid or reserved slug %s', (input) => {
    expect(() => normalizeWebsiteSlug(input)).toThrow(
      BadRequestException,
    );
  });
});