import {
  IsIn,
  IsString,
  MaxLength,
} from 'class-validator';

export class ResendOtpDto {
  @IsIn(['EMAIL', 'PHONE', 'EMAIL_CHANGE', 'PHONE_CHANGE'])
  purpose!: 'EMAIL' | 'PHONE' | 'EMAIL_CHANGE' | 'PHONE_CHANGE';

  @IsString()
  @MaxLength(254)
  target!: string;
}
