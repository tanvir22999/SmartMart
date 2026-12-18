import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';

const Trim = () => Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));

export class AddListingImageDto {
  @IsUUID()
  fileId!: string;

  @Trim() @IsString() @IsNotEmpty() @MinLength(3) @MaxLength(200)
  altText!: string;

  @IsOptional()
  isCover?: boolean;
}

export class ReorderListingImagesDto {
  @IsArray() @ArrayMaxSize(8) @ArrayMinSize(1) @IsUUID(undefined, { each: true })
  mediaIds!: string[];

  @IsOptional() @IsUUID()
  coverMediaId?: string;
}

export class AddListingVideoLinkDto {
  @Trim() @IsString() @IsNotEmpty() @MaxLength(1000)
  videoUrl!: string;

  @Trim() @IsString() @IsNotEmpty() @MinLength(3) @MaxLength(200)
  altText!: string;
}
