import { IsString, MaxLength, MinLength } from 'class-validator';

export class ForgotPasswordDto {
  /** Email address or Bangladesh mobile number used to sign in. */
  @IsString()
  @MinLength(3)
  @MaxLength(254)
  identifier!: string;
}
