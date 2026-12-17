import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsLatitude,
  IsLongitude,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const toBoolean = ({ value }: { value: unknown }) =>
  value === 'true' || value === true ? true : value === 'false' || value === false ? false : value;

export const CONDITIONS = ['NEW', 'USED', 'REFURBISHED', 'OPEN_BOX'] as const;

export class SearchProductsDto {
  @IsOptional() @IsString() @MaxLength(200)
  q?: string;

  @IsOptional() @IsUUID()
  categoryId?: string;

  @IsOptional() @IsUUID()
  brandId?: string;

  @IsOptional() @Type(() => Number) @IsNumber() @Min(0)
  minPrice?: number;

  @IsOptional() @Type(() => Number) @IsNumber() @Min(0)
  maxPrice?: number;

  @IsOptional() @Type(() => Number) @IsLatitude()
  lat?: number;

  @IsOptional() @Type(() => Number) @IsLongitude()
  lng?: number;

  @IsOptional() @Type(() => Number) @IsNumber() @Min(0.1) @Max(500)
  radiusKm?: number;

  @IsOptional() @IsIn(CONDITIONS)
  condition?: (typeof CONDITIONS)[number];

  @IsOptional() @Transform(toBoolean) @IsBoolean()
  inStock?: boolean;

  @IsOptional() @IsIn(['relevance', 'price', 'distance'])
  sort?: 'relevance' | 'price' | 'distance';

  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(1000)
  page?: number;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(50)
  pageSize?: number;
}
