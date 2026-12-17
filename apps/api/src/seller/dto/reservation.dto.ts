import { Type } from 'class-transformer';
import { IsNumber, IsUUID, Max, Min } from 'class-validator';

export class CreateInventoryReservationDto {
  @IsUUID()
  inventoryId!: string;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 3, allowNaN: false, allowInfinity: false })
  @Min(0.001)
  @Max(1_000_000)
  quantity!: number;

  /** Client-generated idempotency reference, reused for retries. */
  @IsUUID()
  reference!: string;
}
