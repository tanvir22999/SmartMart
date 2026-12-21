import { IsEmail, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { BD_MOBILE_PATTERN } from '../../common/phone.js';

export class RequestContactChangeDto {
  @IsOptional()
  @IsEmail()
  @MaxLength(254)
  email?: string;

  @IsOptional()
  @IsString()
  @Matches(BD_MOBILE_PATTERN, {
    message: 'Enter a valid Bangladesh mobile number',
  })
  phone?: string;
}
