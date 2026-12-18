import { DeliveryMethod } from '../../generated/prisma/enums.js';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsDefined,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

const MONEY_PATTERN = /^\d{1,10}(?:\.\d{1,2})?$/u;

export class DeliveryZoneInputDto {
  @IsEnum(DeliveryMethod)
  method!: DeliveryMethod;

  @IsString() @MaxLength(60) @Matches(/\S/u)
  district!: string;

  @IsString() @MaxLength(80) @Matches(/\S/u)
  area!: string;

  @IsString() @Matches(MONEY_PATTERN)
  deliveryFee!: string;

  @IsOptional() @IsString() @Matches(MONEY_PATTERN)
  freeDeliveryThreshold?: string | null;

  @IsOptional() @IsInt() @Min(1) @Max(10080)
  estimatedMinMinutes?: number | null;

  @IsOptional() @IsInt() @Min(1) @Max(10080)
  estimatedMaxMinutes?: number | null;

  @IsOptional() @IsBoolean()
  isActive?: boolean;
}

export class InventoryDeliveryExceptionInputDto {
  @IsUUID()
  inventoryId!: string;

  @IsArray() @ArrayMaxSize(4) @ArrayUnique()
  @IsEnum(DeliveryMethod, { each: true })
  blockedMethods!: DeliveryMethod[];
}

export class UpdateBranchDeliverySettingsDto {
  @IsDefined() @IsArray() @ArrayMaxSize(4) @ArrayUnique()
  @IsEnum(DeliveryMethod, { each: true })
  methods!: DeliveryMethod[];

  @IsOptional() @IsBoolean()
  cashOnDeliveryEnabled?: boolean;

  @IsOptional() @IsString() @Matches(MONEY_PATTERN)
  defaultFreeDeliveryThreshold?: string | null;

  @IsOptional() @IsInt() @Min(1) @Max(10080)
  estimatedMinMinutes?: number | null;

  @IsOptional() @IsInt() @Min(1) @Max(10080)
  estimatedMaxMinutes?: number | null;

  @IsDefined() @IsArray() @ArrayMaxSize(200)
  @ValidateNested({ each: true }) @Type(() => DeliveryZoneInputDto)
  zones!: DeliveryZoneInputDto[];

  @IsDefined() @IsArray() @ArrayMaxSize(500)
  @ValidateNested({ each: true }) @Type(() => InventoryDeliveryExceptionInputDto)
  productExceptions!: InventoryDeliveryExceptionInputDto[];
}
