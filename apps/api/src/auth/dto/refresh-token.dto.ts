import { IsOptional, IsString, IsNotEmpty, MinLength, MaxLength } from 'class-validator';

export class RefreshTokenDto {
  // Browsers send the token in an HttpOnly cookie instead.
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MinLength(32)
  @MaxLength(256)
  refreshToken?: string;
}
