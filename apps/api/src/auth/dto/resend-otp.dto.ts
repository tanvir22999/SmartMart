import {
  IsEmail,
  IsIn,
  IsString,
  MaxLength,
} from 'class-validator';

export class ResendOtpDto {
  @IsIn(['EMAIL', 'PHONE'])
  purpose!: 'EMAIL' | 'PHONE';

  @IsString()
  @MaxLength(254)
  target!: string;
}
