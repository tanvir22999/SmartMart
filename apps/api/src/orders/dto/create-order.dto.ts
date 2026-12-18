import { DeliveryMethod } from '../../generated/prisma/enums.js';
import { ArrayMaxSize, ArrayUnique, IsArray, IsEnum, IsOptional, IsString, IsUUID, Matches, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

export class OrderDeliveryChoiceDto {
  @IsUUID()
  shopId!: string;

  @IsEnum(DeliveryMethod)
  method!: DeliveryMethod;
}

export class CreateOrderDto {
  /** UUID generated once by the client and reused for every retry. */
  @IsUUID()
  idempotencyKey!: string;

  /** Required whenever at least one branch uses home/local/courier delivery. */
  @IsOptional()
  @IsUUID()
  addressId?: string;

  @IsArray()
  @ArrayMaxSize(50)
  @ArrayUnique((item: OrderDeliveryChoiceDto) => item.branchId)
  @ValidateNested({ each: true })
  @Type(() => OrderDeliveryChoiceDto)
  deliveries!: OrderDeliveryChoiceDto[];

  /** Required on the second request after the customer accepts the server quote. */
  @IsOptional()
  @IsString()
  @Matches(/^\d{1,12}(?:\.\d{1,2})?$/u)
  confirmGrandTotal?: string;

  /** Hash returned by the server preview; binds confirmation to the exact quote. */
  @IsOptional()
  @IsString()
  @Matches(/^[a-f0-9]{64}$/u)
  quoteFingerprint?: string;
}
