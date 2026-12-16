import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsLatitude,
  IsLongitude,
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

  @IsOptional() @IsIn(['price', 'distance'])
  sort?: 'price' | 'distance';
}

export class CompareDto {
  @IsArray() @ArrayMinSize(2) @ArrayMaxSize(4) @IsUUID('all', { each: true })
  listingIds!: string[];

  @IsOptional() @IsLatitude()
  lat?: number;

  @IsOptional() @IsLongitude()
  lng?: number;
}
