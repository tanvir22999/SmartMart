import { IsIn, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

export class UpdateCustomerProfileDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @IsIn(['bn', 'en'])
  language?: 'bn' | 'en';

  // null removes the current avatar; UUID selects an already-uploaded owned file.
  @IsOptional()
  @IsUUID()
  avatarFileId?: string | null;
}
