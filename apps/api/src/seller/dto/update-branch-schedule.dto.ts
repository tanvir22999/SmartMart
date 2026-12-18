import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class OpeningHourDto {
  @IsInt() @Min(0) @Max(6)
  dayOfWeek!: number;

  @IsBoolean()
  isClosed!: boolean;

  @IsOptional() @IsString() @Matches(/^([01][0-9]|2[0-3]):[0-5][0-9]$/)
  opensAt?: string;

  @IsOptional() @IsString() @Matches(/^([01][0-9]|2[0-3]):[0-5][0-9]$/)
  closesAt?: string;
}

export class BranchClosureDto {
  @IsDateString()
  startsAt!: string;

  @IsDateString()
  endsAt!: string;

  @IsOptional() @IsString() @MaxLength(200)
  reason?: string;
}

export class UpdateBranchScheduleDto {
  @IsArray() @ArrayMinSize(7) @ArrayMaxSize(7)
  @ValidateNested({ each: true }) @Type(() => OpeningHourDto)
  openingHours!: OpeningHourDto[];

  @IsOptional() @IsArray() @ArrayMaxSize(50)
  @ValidateNested({ each: true }) @Type(() => BranchClosureDto)
  closures?: BranchClosureDto[];

  @IsOptional() @IsBoolean()
  deliveryAvailable?: boolean;
}
