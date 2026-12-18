import {
  IsIn,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

export class VerifyOtpDto {
  @IsIn(['EMAIL', 'PHONE', 'EMAIL_CHANGE', 'PHONE_CHANGE'])
  purpose!: 'EMAIL' | 'PHONE' | 'EMAIL_CHANGE' | 'PHONE_CHANGE';

  @IsString()
  @MaxLength(254)
  target!: string;

  @IsString()
  @Matches(/^\d{6}$/, {
    message: 'OTP must be exactly 6 digits.',
  })
  code!: string;
}