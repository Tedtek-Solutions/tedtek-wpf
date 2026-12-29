import {
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class ResetPasswordDto {
  @IsString()
  @Matches(/^[A-Za-z0-9_-]{43}$/, {
    message: 'Invalid password reset token.',
  })
  token!: string;

  @IsString()
  @MinLength(15, {
    message:
      'Password must contain at least 15 characters.',
  })
  @MaxLength(128)
  password!: string;
}