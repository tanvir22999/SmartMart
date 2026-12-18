import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsLatitude,
  IsLongitude,
  IsNumber,
  Max,
  Min,
  IsOptional,
  IsUUID,
} from 'class-validator';

export class OffersQueryDto {
  @IsOptional() @IsUUID()
  variantId?: string;

  @IsOptional() @Type(() => Number) @IsLatitude()
  lat?: number;

  @IsOptional() @Type(() => Number) @IsLongitude()
  lng?: number;

  @IsOptional() @IsIn(['price', 'distance', 'balanced'])
  sort?: 'price' | 'distance' | 'balanced';

  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) @Max(1000)
  distanceWeightTakaPerKm?: number;
}

export class CompareDto {
  @IsArray() @ArrayMinSize(2) @ArrayMaxSize(4) @IsUUID('all', { each: true })
  listingIds!: string[];

  @IsOptional() @IsLatitude()
  lat?: number;

  @IsOptional() @IsLongitude()
  lng?: number;
}
