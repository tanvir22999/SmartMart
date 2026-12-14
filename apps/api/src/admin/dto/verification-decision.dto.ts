import { Transform } from 'class-transformer';
import { IsIn, IsNotEmpty, IsString, MaxLength, ValidateIf } from 'class-validator';

export class VerificationDecisionDto {
  @IsIn(['APPROVE', 'REJECT', 'MORE_INFO'])
  decision!: 'APPROVE' | 'REJECT' | 'MORE_INFO';

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @ValidateIf((dto: VerificationDecisionDto) => dto.decision !== 'APPROVE')
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason?: string;
}
