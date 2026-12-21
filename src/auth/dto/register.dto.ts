import { Transform } from 'class-transformer';

import {
  IsEmail,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

function trimString({
  value,
}: {
  value: unknown;
}): unknown {
  return typeof value === 'string'
    ? value.trim()
    : value;
}

function normalizeEmail({
  value,
}: {
  value: unknown;
}): unknown {
  return typeof value === 'string'
    ? value.trim().toLowerCase()
    : value;
}

export class RegisterDto {
  @Transform(trimString)
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  firstName!: string;

  @Transform(trimString)
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  lastName!: string;

  @Transform(normalizeEmail)
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @IsString()
  @MinLength(15, {
    message:
      'Password must contain at least 15 characters.',
  })
  @MaxLength(128)
  password!: string;
}