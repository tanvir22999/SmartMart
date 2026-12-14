import { IsIn, IsInt, Max, Min } from 'class-validator';
import { ALLOWED_MIME_TYPES, MAX_UPLOAD_BYTES } from '../file-type.js';

export class CreateUploadDto {
  @IsIn(ALLOWED_MIME_TYPES)
  mime!: string;

  @IsInt()
  @Min(1)
  @Max(MAX_UPLOAD_BYTES)
  size!: number;
}
