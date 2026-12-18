import { IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class SetupAdminMfaDto {
  @IsString()
  @MinLength(12)
  @MaxLength(128)
  password!: string;
}

export class EnableAdminMfaDto {
  @IsString()
  @Matches(/^\d{6}$/u, { message: 'Enter the six-digit authenticator code.' })
  code!: string;
}

export class VerifyAdminMfaDto {
  @IsString()
  @Matches(/^(?:\d{6}|[A-Fa-f0-9]{12})$/u, {
    message: 'Enter a six-digit authenticator code or a 12-character recovery code.',
  })
  code!: string;
}
