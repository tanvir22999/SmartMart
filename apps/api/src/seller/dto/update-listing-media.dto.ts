import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

const Trim = () => Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));

export class UpdateListingMediaDto {
  @Trim() @IsString() @IsNotEmpty() @MinLength(3) @MaxLength(200)
  altText!: string;
}
