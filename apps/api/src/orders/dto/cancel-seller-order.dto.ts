import { IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class CancelSellerOrderDto {
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  @Matches(/\S/u)
  reason!: string;
}
