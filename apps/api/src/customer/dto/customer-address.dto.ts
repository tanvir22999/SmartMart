import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { BD_MOBILE_PATTERN } from '../../common/phone.js';

const Trim = () => Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));
const NumberOrNull = () => Transform(({ value }) => (
  value === null || value === undefined || value === '' ? value : Number(value)
));

export class CreateCustomerAddressDto {
  @IsOptional() @Trim() @IsString() @MaxLength(30)
  label?: string | null;

  @Trim() @IsString() @IsNotEmpty() @MaxLength(120)
  recipient!: string;

  @Trim() @IsString() @Matches(BD_MOBILE_PATTERN)
  phone!: string;

  @Trim() @IsString() @IsNotEmpty() @MaxLength(60)
  district!: string;

  @Trim() @IsString() @IsNotEmpty() @MaxLength(80)
  area!: string;

  @Trim() @IsString() @IsNotEmpty() @MaxLength(250)
  line!: string;

  @IsOptional() @NumberOrNull() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 6 }) @Min(-90) @Max(90)
  lat?: number | null;

  @IsOptional() @NumberOrNull() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 6 }) @Min(-180) @Max(180)
  lng?: number | null;

  @IsOptional() @IsBoolean()
  isDefault?: boolean;
}

export class UpdateCustomerAddressDto {
  @IsOptional() @Trim() @IsString() @MaxLength(30)
  label?: string | null;

  @IsOptional() @Trim() @IsString() @IsNotEmpty() @MaxLength(120)
  recipient?: string;

  @IsOptional() @Trim() @IsString() @Matches(BD_MOBILE_PATTERN)
  phone?: string;

  @IsOptional() @Trim() @IsString() @IsNotEmpty() @MaxLength(60)
  district?: string;

  @IsOptional() @Trim() @IsString() @IsNotEmpty() @MaxLength(80)
  area?: string;

  @IsOptional() @Trim() @IsString() @IsNotEmpty() @MaxLength(250)
  line?: string;

  // Both coordinates are required to set a pin; null for both removes it.
  @IsOptional() @NumberOrNull() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 6 }) @Min(-90) @Max(90)
  lat?: number | null;

  @IsOptional() @NumberOrNull() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 6 }) @Min(-180) @Max(180)
  lng?: number | null;

  @IsOptional() @IsBoolean()
  isDefault?: boolean;
}
