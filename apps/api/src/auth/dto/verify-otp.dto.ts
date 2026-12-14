import {
  IsIn,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

export class VerifyOtpDto {
  @IsIn(['EMAIL', 'PHONE'])
  purpose!: 'EMAIL' | 'PHONE';

  @IsString()
  @MaxLength(254)
  target!: string;

  @IsString()
  @Matches(/^\d{6}$/, {
    message: 'OTP must be exactly 6 digits.',
  })
  code!: string;
}