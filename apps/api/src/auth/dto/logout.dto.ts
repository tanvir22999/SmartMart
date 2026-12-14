import { IsString, IsNotEmpty, MinLength } from 'class-validator';

export class LogoutDto {
  @IsString()
  @IsNotEmpty()
  @MinLength(32)
  refreshToken!: string;
}
