import {
  PasswordService,
} from '../src/auth/services/password.service';

describe('PasswordService', () => {
  const service = new PasswordService();

  const password =
    'A-long-example-password-2026!';

  it('hashes a password without exposing plaintext', async () => {
    const hash = await service.hash(password);

    expect(hash).not.toBe(password);

    expect(hash).not.toContain(password);

    expect(hash).toMatch(
      /^scrypt-v1\$[a-f0-9]{32}\$[a-f0-9]{128}$/,
    );
  });

  it('generates a unique salt for each password', async () => {
    const firstHash =
      await service.hash(password);

    const secondHash =
      await service.hash(password);

    expect(firstHash).not.toBe(secondHash);
  });

  it('verifies the correct password', async () => {
    const hash = await service.hash(password);

    await expect(
      service.verify(password, hash),
    ).resolves.toBe(true);
  });

  it('rejects an incorrect password', async () => {
    const hash = await service.hash(password);

    await expect(
      service.verify(
        'incorrect-password',
        hash,
      ),
    ).resolves.toBe(false);
  });

  it('preserves whitespace in passwords', async () => {
    const original = ` ${password} `;

    const hash = await service.hash(original);

    await expect(
      service.verify(original, hash),
    ).resolves.toBe(true);

    await expect(
      service.verify(password, hash),
    ).resolves.toBe(false);
  });

  it('rejects malformed hashes', async () => {
    await expect(
      service.verify(
        password,
        'invalid-hash',
      ),
    ).resolves.toBe(false);
  });

  it('rejects unsupported hash versions', async () => {
    await expect(
      service.verify(
        password,
        'unsupported$abcd$1234',
      ),
    ).resolves.toBe(false);
  });

  it('rejects invalid salt lengths', async () => {
    await expect(
      service.verify(
        password,
        `scrypt-v1$abcd$${'a'.repeat(128)}`,
      ),
    ).resolves.toBe(false);
  });

  it('rejects empty passwords', async () => {
    await expect(
      service.hash(''),
    ).rejects.toThrow(
      'Invalid password input.',
    );
  });

  it('rejects excessively large passwords', async () => {
    await expect(
      service.hash('a'.repeat(1025)),
    ).rejects.toThrow(
      'Invalid password input.',
    );
  });
});