import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDate,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { CONDITIONS } from '../../catalogue/dto/search-products.dto.js';

const Trim = () => Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));
const money = { maxDecimalPlaces: 2, allowNaN: false, allowInfinity: false } as const;

export class NewProductDto {
  @Trim() @IsString() @IsNotEmpty() @MaxLength(200)
  nameEn!: string;

  @Trim() @IsOptional() @IsString() @MaxLength(200)
  nameBn?: string;

  @IsUUID()
  categoryId!: string;

  @IsOptional() @IsUUID()
  brandId?: string;

  @Trim() @IsOptional() @IsString() @MaxLength(100)
  model?: string;

  @Trim() @IsOptional() @IsString() @MaxLength(2000)
  description?: string;

  @Trim() @IsOptional() @Matches(/^\d{8,14}$/, { message: 'gtin must be 8 to 14 digits' })
  gtin?: string;

  /** Product-level attributes shared by all variants. */
  @IsOptional() @IsObject()
  attributes?: Record<string, string | number | boolean>;

  /** Attributes that make this version different (for example storage). */
  @IsOptional() @IsObject()
  variantAttributes?: Record<string, string | number | boolean>;
}

export class StockEntryDto {
  @IsUUID()
  branchId!: string;

  @IsNumber({ maxDecimalPlaces: 3 }) @Min(0) @Max(1_000_000)
  quantity!: number;
}

export class CreateListingDto {
  @IsOptional() @IsUUID()
  variantId?: string;

  @IsOptional() @ValidateNested() @Type(() => NewProductDto)
  newProduct?: NewProductDto;

  @Trim() @IsOptional() @Matches(/^[A-Za-z0-9._-]{1,40}$/, { message: 'sku may use letters, digits, dot, dash and underscore (max 40)' })
  sku?: string;

  @Trim() @IsOptional() @IsString() @MaxLength(200)
  title?: string;

  @Trim() @IsOptional() @IsString() @MaxLength(2000)
  description?: string;

  @IsIn(CONDITIONS)
  condition!: (typeof CONDITIONS)[number];

  @IsNumber(money) @Min(0.01) @Max(100_000_000)
  regularPrice!: number;

  @IsOptional() @IsNumber(money) @Min(0.01)
  salePrice?: number;

  @IsOptional() @Type(() => Date) @IsDate()
  saleStarts?: Date;

  @IsOptional() @Type(() => Date) @IsDate()
  saleEnds?: Date;

  /** Private. Never shown to customers. */
  @IsOptional() @IsNumber(money) @Min(0)
  purchaseCost?: number;

  @Trim() @IsOptional() @IsString() @MaxLength(200)
  warranty?: string;

  @IsOptional() @IsInt() @Min(0) @Max(365)
  returnDays?: number;

  @Trim() @IsOptional() @IsString() @MaxLength(500)
  returnPolicy?: string;

  @IsOptional() @IsBoolean()
  isNegotiable?: boolean;

  /** Customers may preorder when available stock is insufficient. */
  @IsOptional() @IsBoolean()
  isPreorder?: boolean;

  @IsOptional() @IsArray() @ArrayMaxSize(20) @ValidateNested({ each: true }) @Type(() => StockEntryDto)
  stock?: StockEntryDto[];

  /** Default true. A listing that cannot be published is saved as a draft. */
  @IsOptional() @IsBoolean()
  publish?: boolean;
}

export class UpdateListingDto {
  @Trim() @IsOptional() @IsString() @IsNotEmpty() @MaxLength(200)
  title?: string;

  @Trim() @IsOptional() @IsString() @MaxLength(2000)
  description?: string;

  @IsOptional() @IsNumber(money) @Min(0.01) @Max(100_000_000)
  regularPrice?: number;

  /** Send null to end a discount. */
  @IsOptional() @IsNumber(money) @Min(0.01)
  salePrice?: number | null;

  @IsOptional() @Type(() => Date) @IsDate()
  saleStarts?: Date | null;

  @IsOptional() @Type(() => Date) @IsDate()
  saleEnds?: Date | null;

  @IsOptional() @IsNumber(money) @Min(0)
  purchaseCost?: number | null;

  @Trim() @IsOptional() @IsString() @MaxLength(200)
  warranty?: string | null;

  @IsOptional() @IsInt() @Min(0) @Max(365)
  returnDays?: number | null;

  @Trim() @IsOptional() @IsString() @MaxLength(500)
  returnPolicy?: string | null;

  @IsOptional() @IsBoolean()
  isNegotiable?: boolean;
}

export class ListingStatusDto {
  @IsBoolean()
  active!: boolean;
}

export class ListingQueryDto {
  @IsOptional() @IsIn(['DRAFT', 'ACTIVE', 'INACTIVE', 'ARCHIVED'])
  status?: 'DRAFT' | 'ACTIVE' | 'INACTIVE' | 'ARCHIVED';

  @Trim() @IsOptional() @IsString() @MaxLength(100)
  q?: string;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1)
  page?: number;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100)
  pageSize?: number;
}

export class CatalogMatchDto {
  @Trim() @IsOptional() @IsString() @MaxLength(200)
  name?: string;

  @IsOptional() @IsUUID()
  categoryId?: string;

  @IsOptional() @IsUUID()
  brandId?: string;

  @Trim() @IsOptional() @Matches(/^\d{8,14}$/)
  gtin?: string;
}
