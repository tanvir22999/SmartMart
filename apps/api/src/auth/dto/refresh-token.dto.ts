import { IsString, IsNotEmpty, MinLength, MaxLength } from 'class-validator';

export class RefreshTokenDto {
  @IsString()
  @IsNotEmpty()
  @MinLength(32)
  @MaxLength(256)
  refreshToken!: string;
}
