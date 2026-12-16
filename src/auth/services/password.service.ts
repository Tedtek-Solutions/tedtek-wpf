import { Injectable } from '@nestjs/common';

import {
  randomBytes,
  scrypt,
  timingSafeEqual,
} from 'node:crypto';

const HASH_VERSION = 'scrypt-v1';

const SALT_LENGTH = 16;
const KEY_LENGTH = 64;

const MAX_PASSWORD_BYTES = 1024;

const SCRYPT_OPTIONS = {
  N: 32768,
  r: 8,
  p: 3,
  maxmem: 64 * 1024 * 1024,
};

@Injectable()
export class PasswordService {
  async hash(password: string): Promise<string> {
    if (!this.isValidPasswordInput(password)) {
      throw new Error('Invalid password input.');
    }

    const salt = randomBytes(SALT_LENGTH);

    const derivedKey = await this.deriveKey(
      password,
      salt,
    );

    return [
      HASH_VERSION,
      salt.toString('hex'),
      derivedKey.toString('hex'),
    ].join('$');
  }

  async verify(
    password: string,
    storedHash: string,
  ): Promise<boolean> {
    if (!this.isValidPasswordInput(password)) {
      return false;
    }

    const parts = storedHash.split('$');

    if (parts.length !== 3) {
      return false;
    }

    const [version, saltHex, hashHex] = parts;

    if (version !== HASH_VERSION) {
      return false;
    }

    if (
      !/^[a-f0-9]{32}$/i.test(saltHex) ||
      !/^[a-f0-9]{128}$/i.test(hashHex)
    ) {
      return false;
    }

    const salt = Buffer.from(saltHex, 'hex');

    const storedKey = Buffer.from(
      hashHex,
      'hex',
    );

    const derivedKey = await this.deriveKey(
      password,
      salt,
    );

    return timingSafeEqual(
      storedKey,
      derivedKey,
    );
  }

  private isValidPasswordInput(
    password: string,
  ): boolean {
    const length = Buffer.byteLength(
      password,
      'utf8',
    );

    return (
      length > 0 &&
      length <= MAX_PASSWORD_BYTES
    );
  }

  private deriveKey(
    password: string,
    salt: Buffer,
  ): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      scrypt(
        password,
        salt,
        KEY_LENGTH,
        SCRYPT_OPTIONS,
        (error, derivedKey) => {
          if (error) {
            reject(error);
            return;
          }

          resolve(derivedKey);
        },
      );
    });
  }
}