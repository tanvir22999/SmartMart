import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';

export const DOCUMENT_TYPES = [
  'TRADE_LICENCE',
  'OWNER_NID',
  'SHOP_PHOTO',
  'TIN_BIN',
  'OTHER',
] as const;

export const REQUIRED_DOCUMENTS = [
  'TRADE_LICENCE',
  'OWNER_NID',
  'SHOP_PHOTO',
] as const;

const Trim = () =>
  Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));

export class VerificationDocumentDto {
  @IsUUID()
  fileId!: string;

  @IsIn(DOCUMENT_TYPES)
  type!: (typeof DOCUMENT_TYPES)[number];
}

export class SubmitVerificationDto {
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  tradeLicenceNo!: string;

  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(30)
  tinBin?: string;

  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(60)
  registrationNo?: string;

  @IsArray()
  @ArrayMinSize(REQUIRED_DOCUMENTS.length)
  @ArrayMaxSize(8)
  @ValidateNested({ each: true })
  @Type(() => VerificationDocumentDto)
  documents!: VerificationDocumentDto[];
}
