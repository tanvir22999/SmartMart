import { DeliveryMethod } from '../../generated/prisma/enums.js';
import { ArrayMaxSize, ArrayUnique, IsArray, IsEnum, IsOptional, IsUUID, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

export class OrderDeliveryChoiceDto {
  @IsUUID()
  branchId!: string;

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
}
