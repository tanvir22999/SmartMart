import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize, ArrayUnique, IsArray, IsBoolean, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, IsUUID, Matches, MaxLength, Min, ValidateNested,
} from 'class-validator';

const Trim = () => Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export class CreateBrandDto {
  @Trim() @IsString() @IsNotEmpty() @MaxLength(80) name!: string;
  @Trim() @IsOptional() @IsString() @MaxLength(80) nameBn?: string;
}

export class CreateCategoryDto {
  @Trim() @IsString() @IsNotEmpty() @MaxLength(80) nameEn!: string;
  @Trim() @IsString() @IsNotEmpty() @MaxLength(80) nameBn!: string;
  @Trim() @Matches(SLUG, { message: 'slug must be lowercase words joined by dashes' }) @MaxLength(80) slug!: string;
  @IsOptional() @IsUUID() parentId?: string;
  @IsOptional() @IsBoolean() isPerishable?: boolean;
  @IsOptional() @IsBoolean() isRestricted?: boolean;
  @IsOptional() @IsInt() @Min(0) sortOrder?: number;
}

export class UpdateCategoryDto {
  @Trim() @IsOptional() @IsString() @IsNotEmpty() @MaxLength(80) nameEn?: string;
  @Trim() @IsOptional() @IsString() @IsNotEmpty() @MaxLength(80) nameBn?: string;
  @IsOptional() @IsBoolean() isPerishable?: boolean;
  @IsOptional() @IsBoolean() isRestricted?: boolean;
  @IsOptional() @IsBoolean() isActive?: boolean;
  @IsOptional() @IsInt() @Min(0) sortOrder?: number;
}

export class AttributeDefinitionDto {
  @Trim() @Matches(/^[a-z][a-z0-9_]{0,39}$/, { message: 'key must be lowercase letters, digits and underscores' }) key!: string;
  @Trim() @IsString() @IsNotEmpty() @MaxLength(80) labelEn!: string;
  @Trim() @IsString() @IsNotEmpty() @MaxLength(80) labelBn!: string;
  @IsIn(['TEXT', 'NUMBER', 'BOOLEAN']) dataType!: 'TEXT' | 'NUMBER' | 'BOOLEAN';
  @Trim() @IsOptional() @IsString() @MaxLength(12) unit?: string;
  @IsOptional() @IsBoolean() isRequired?: boolean;
  @IsOptional() @IsBoolean() isVariant?: boolean;
}

export class SetAttributesDto {
  @IsArray() @ArrayMaxSize(40) @ArrayUnique((attribute: AttributeDefinitionDto) => attribute.key) @ValidateNested({ each: true }) @Type(() => AttributeDefinitionDto)
  attributes!: AttributeDefinitionDto[];
}

export class ProductQueueDto {
  @IsOptional() @IsIn(['PENDING', 'ACTIVE', 'REJECTED']) status?: 'PENDING' | 'ACTIVE' | 'REJECTED';
}

export class ProductDecisionDto {
  @IsIn(['APPROVE', 'REJECT']) decision!: 'APPROVE' | 'REJECT';
  @Trim() @IsOptional() @IsString() @MaxLength(500) reason?: string;
}
