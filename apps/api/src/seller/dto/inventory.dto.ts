import { Transform, Type } from 'class-transformer';
import {
  IsDate,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const Trim = () => Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));

export class AdjustStockDto {
  @IsUUID()
  listingId!: string;

  @IsUUID()
  branchId!: string;

  @IsIn(['PURCHASE', 'COUNT_CORRECTION', 'RETURN'])
  movement!: 'PURCHASE' | 'COUNT_CORRECTION' | 'RETURN';

  /** Positive adds stock; a count correction may be positive or negative. */
  @IsNumber({ maxDecimalPlaces: 3, allowNaN: false, allowInfinity: false })
  @Min(-1_000_000)
  @Max(1_000_000)
  quantityDelta!: number;

  @Trim() @IsString() @MaxLength(200)
  reason!: string;

  /** Stable client-generated UUID makes retries idempotent. */
  @IsUUID()
  operationId!: string;
}

export class WriteOffStockDto {
  @IsUUID()
  listingId!: string;

  @IsUUID()
  branchId!: string;

  @IsNumber({ maxDecimalPlaces: 3, allowNaN: false, allowInfinity: false })
  @Min(0.001)
  @Max(1_000_000)
  quantity!: number;

  @Trim() @IsString() @MaxLength(200)
  reason!: string;

  @IsUUID()
  operationId!: string;
}

export class InventoryQueryDto {
  @IsOptional() @IsUUID()
  branchId?: string;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1)
  page?: number;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100)
  pageSize?: number;
}

export class UpdateLowStockThresholdDto {
  @Type(() => Number) @IsInt() @Min(0) @Max(1_000_000)
  threshold!: number;
}

export class StockMovementQueryDto {
  @IsOptional() @IsIn(['OPENING', 'ADJUSTMENT', 'WRITE_OFF', 'SALE', 'SALE_OFFLINE', 'RETURN', 'RESERVE', 'RELEASE'])
  type?: 'OPENING' | 'ADJUSTMENT' | 'WRITE_OFF' | 'SALE' | 'SALE_OFFLINE' | 'RETURN' | 'RESERVE' | 'RELEASE';

  @IsOptional() @Type(() => Date) @IsDate()
  from?: Date;

  @IsOptional() @Type(() => Date) @IsDate()
  to?: Date;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1)
  page?: number;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100)
  pageSize?: number;
}
