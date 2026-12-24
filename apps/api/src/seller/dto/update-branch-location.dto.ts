import { Type } from 'class-transformer';
import { IsNumber, Max, Min } from 'class-validator';

/** FR-SEL-004: update the map pin for one seller-owned branch. */
export class UpdateBranchLocationDto {
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 6 })
  @Min(-90)
  @Max(90)
  latitude!: number;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 6 })
  @Min(-180)
  @Max(180)
  longitude!: number;
}
