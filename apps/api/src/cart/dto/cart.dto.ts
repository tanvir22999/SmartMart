import { Type } from 'class-transformer';
import { IsBoolean, IsNumber, IsOptional, IsUUID, Max, Min } from 'class-validator';

export class GetCartQueryDto {
  @IsOptional()
  @IsUUID()
  addressId?: string;
}

export class AddCartItemDto {
  @IsUUID()
  listingId!: string;

  @IsUUID()
  branchId!: string;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0.001)
  @Max(100000)
  quantity!: number;

  // Used for guest-cart merge; it is only a display acknowledgement baseline,
  // never a price input for checkout or payment.
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(9999999999.99)
  expectedUnitPrice?: number;
}

export class UpdateCartItemDto {
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0.001)
  @Max(100000)
  quantity!: number;

  @IsOptional()
  @IsBoolean()
  acknowledgeChanges?: boolean;
}
