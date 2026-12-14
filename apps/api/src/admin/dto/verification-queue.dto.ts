import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';

export class VerificationQueueDto {
  @IsOptional()
  @IsIn(['PENDING', 'APPROVED', 'REJECTED', 'MORE_INFO'])
  status?: 'PENDING' | 'APPROVED' | 'REJECTED' | 'MORE_INFO';

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number;
}
