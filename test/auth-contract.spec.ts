import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';

import {
  RegisterDto,
} from '../src/auth/dto/register.dto';

import {
  LoginDto,
} from '../src/auth/dto/login.dto';

const registration = {
  firstName: 'Example',
  lastName: 'Customer',
  email: 'customer@example.com',
  password: 'An-example-password-2026!',
};

describe('Authentication DTOs', () => {
  it('accepts valid registration information', () => {
    const dto = plainToInstance(
      RegisterDto,
      registration,
    );

    expect(validateSync(dto)).toHaveLength(0);
  });

  it('normalizes account emails', () => {
    const dto = plainToInstance(
      RegisterDto,
      {
        ...registration,
        email: ' CUSTOMER@EXAMPLE.COM ',
      },
    );

    expect(dto.email).toBe(
      'customer@example.com',
    );

    expect(validateSync(dto)).toHaveLength(0);
  });

  it('rejects invalid email addresses', () => {
    const dto = plainToInstance(
      RegisterDto,
      {
        ...registration,
        email: 'invalid-email',
      },
    );

    expect(
      validateSync(dto).some(
        (error) => error.property === 'email',
      ),
    ).toBe(true);
  });

  it('rejects short registration passwords', () => {
    const dto = plainToInstance(
      RegisterDto,
      {
        ...registration,
        password: 'short',
      },
    );

    expect(
      validateSync(dto).some(
        (error) => error.property === 'password',
      ),
    ).toBe(true);
  });

  it('rejects blank customer names', () => {
    const dto = plainToInstance(
      RegisterDto,
      {
        ...registration,
        firstName: '   ',
      },
    );

    expect(
      validateSync(dto).some(
        (error) => error.property === 'firstName',
      ),
    ).toBe(true);
  });

  it('preserves password whitespace', () => {
    const password =
      ` ${registration.password} `;

    const dto = plainToInstance(
      RegisterDto,
      {
        ...registration,
        password,
      },
    );

    expect(dto.password).toBe(password);
  });

  it('accepts valid login information', () => {
    const dto = plainToInstance(
      LoginDto,
      {
        email: registration.email,
        password: registration.password,
      },
    );

    expect(validateSync(dto)).toHaveLength(0);
  });

  it('rejects empty login passwords', () => {
    const dto = plainToInstance(
      LoginDto,
      {
        email: registration.email,
        password: '',
      },
    );

    expect(
      validateSync(dto).some(
        (error) => error.property === 'password',
      ),
    ).toBe(true);
  });

  it('rejects unexpected registration properties', () => {
    const dto = plainToInstance(
      RegisterDto,
      {
        ...registration,
        role: 'ADMIN',
      },
    );

    const errors = validateSync(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });

    expect(
      errors.some(
        (error) => error.property === 'role',
      ),
    ).toBe(true);
  });
});