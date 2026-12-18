import { IsEmail, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

export class RequestContactChangeDto {
  @IsOptional()
  @IsEmail()
  @MaxLength(254)
  email?: string;

  @IsOptional()
  @IsString()
  @Matches(/^(?:\\+8801[3-9]\\d{8}|01[3-9]\\d{8})$/, {
    message: 'Enter a valid Bangladesh mobile number',
  })
  phone?: string;
}
