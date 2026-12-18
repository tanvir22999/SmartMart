import { IsDateString, IsOptional } from 'class-validator';

export class AdminDashboardQueryDto {
  @IsOptional() @IsDateString()
  from?: string;

  @IsOptional() @IsDateString()
  to?: string;
}
