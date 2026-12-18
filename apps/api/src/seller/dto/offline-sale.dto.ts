import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsInt,
  IsNumber,
  IsOptional,
  IsUUID,
  IsString,
  Length,
  Max,
  Min,
  Min,
  ValidateNested,
} from 'class-validator';

export class OfflineSaleLineDto {
  @IsUUID()
  inventoryId!: string;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 3, allowNaN: false, allowInfinity: false })
  @Min(0.001)
  @Max(1_000_000)
  quantity!: number;

  /** Optional override; omitted uses the current branch/listing price. */
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2, allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(999999999)
  unitPrice?: number;
}

export class CreateOfflineSaleDto {
  @IsUUID()
  branchId!: string;

  /** Stable client-generated key. Reuse it for network retries. */
  @IsUUID()
  reference!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => OfflineSaleLineDto)
  items!: OfflineSaleLineDto[];
}


export class VoidOfflineSaleDto {
  @IsString()
  @Length(1, 500)
  reason!: string;
}


export class ListOfflineSalesQueryDto {
  @IsOptional()
  @IsDateString()
  from?: string;

  @IsOptional()
  @IsDateString()
  to?: string;

  @IsOptional()
  @IsString()
  @Length(1, 120)
  product?: string;

  @IsOptional()
  @IsUUID()
  branchId?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100000)
  page = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize = 20;
}
