import { IsOptional, IsString, IsNotEmpty, MinLength } from 'class-validator';

export class LogoutDto {
  // Browsers send the token in an HttpOnly cookie instead.
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MinLength(32)
  refreshToken?: string;
}
