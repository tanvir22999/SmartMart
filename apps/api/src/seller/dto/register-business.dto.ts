import { Transform } from 'class-transformer';
import {
  Equals,
  IsEmail,
  IsNotEmpty,
  IsNumber,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { BD_MOBILE_PATTERN } from '../../common/phone.js';

const Trim = () =>
  Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));

export class RegisterBusinessDto {
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  ownerName!: string;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(180)
  businessName!: string;

  @Trim()
  @IsEmail()
  @MaxLength(254)
  businessEmail!: string;

  @Trim()
  @Matches(BD_MOBILE_PATTERN, {
    message: 'Enter a valid Bangladesh mobile number',
  })
  businessPhone!: string;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(250)
  addressLine!: string;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  district!: string;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  area!: string;

  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude!: number;

  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude!: number;

  @IsUUID()
  categoryId!: string;

  @Equals(true, { message: 'You must accept the seller agreement' })
  acceptAgreement!: boolean;
}
