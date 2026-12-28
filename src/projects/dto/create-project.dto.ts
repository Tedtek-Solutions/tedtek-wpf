import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDefined,
  IsEmail,
  IsIn,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

import {
  Transform,
  Type,
  type TransformFnParams,
} from 'class-transformer';

function trimString({
  value,
}: TransformFnParams): unknown {
  return typeof value === 'string'
    ? value.trim()
    : value;
}

function optionalString(
  params: TransformFnParams,
): unknown {
  const value = trimString(params);

  return value === '' || value === null
    ? undefined
    : value;
}

export class TemplateDto {
  @IsString()
  @MaxLength(120)
  id!: string;

  @IsString()
  @MaxLength(32)
  version!: string;
}

export class BusinessDto {
  @Transform(trimString)
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @Transform(trimString)
  @IsString()
  @MinLength(30)
  @MaxLength(1500)
  description!: string;

  @Transform(trimString)
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  industry!: string;

  @Transform(trimString)
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  location!: string;
}

export class ContactDto {
  @Transform(optionalString)
  @IsOptional()
  @IsString()
  @MaxLength(120)
  fullName?: string;

  @Transform(optionalString)
  @ValidateIf(
    (contact: ContactDto) =>
      contact.email !== undefined ||
      (!contact.phone && !contact.whatsapp),
  )
  @IsEmail(
    {},
    {
      message:
        'Provide a valid email or another contact method.',
    },
  )
  @MaxLength(254)
  email?: string;

  @Transform(optionalString)
  @IsOptional()
  @IsString()
  @Matches(/^\+[1-9]\d{7,14}$/)
  phone?: string;

  @Transform(optionalString)
  @IsOptional()
  @IsString()
  @Matches(/^\+[1-9]\d{7,14}$/)
  whatsapp?: string;

  @Transform(optionalString)
  @IsOptional()
  @IsString()
  @MaxLength(250)
  address?: string;
}

export class BrandingDto {
  @Transform(optionalString)
  @IsOptional()
  @IsString()
  @MaxLength(120)
  logoName?: string;

  @IsString()
  @Matches(/^#[0-9a-fA-F]{6}$/)
  primaryColor!: string;

  @IsString()
  @Matches(/^#[0-9a-fA-F]{6}$/)
  secondaryColor!: string;

  @Transform(optionalString)
  @IsOptional()
  @IsString()
  @MaxLength(100)
  font?: string;
}

class PageDto {
  @IsString()
  key!: string;

  @IsString()
  title!: string;

  @IsString()
  slug!: string;

  @IsOptional()
  @IsBoolean()
  enabled?: boolean;
}

class FeaturesDto {
  @IsOptional()
  @IsBoolean()
  forms?: boolean;

  @IsOptional()
  @IsBoolean()
  booking?: boolean;

  @IsOptional()
  @IsBoolean()
  ecommerce?: boolean;

  @IsOptional()
  @IsBoolean()
  blog?: boolean;

  @IsOptional()
  @IsBoolean()
  analytics?: boolean;
}

export class ServiceDto {
  @Transform(trimString)
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name!: string;

  @Transform(trimString)
  @IsString()
  @MinLength(10)
  @MaxLength(500)
  description!: string;
}

class ContentDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(6)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => ServiceDto)
  services!: ServiceDto[];

  @Transform(optionalString)
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}


class PropertyDto {
  @IsString()
  title!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  price?: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsString()
  city?: string;

  @IsOptional()
  @IsString()
  bedrooms?: string;

  @IsOptional()
  @IsString()
  bathrooms?: string;

  @IsOptional()
  @IsString()
  status?: string;
}

class TestimonialDto {
  @IsString()
  name!: string;

  @IsString()
  content!: string;

  @IsOptional()
  @IsString()
  role?: string;

  @IsOptional()
  @IsString()
  rating?: string;
}

export class TeamMemberDto {
  @IsOptional()
  @IsString()
  id?: string;

  @IsString()
  name!: string;

  @IsString()
  role!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  image?: string;

  @IsOptional()
  @IsString()
  twitter?: string;

  @IsOptional()
  @IsString()
  facebook?: string;

  @IsOptional()
  @IsString()
  linkedin?: string;

  @IsOptional()
  @IsString()
  instagram?: string;
}

export class CreateProjectDto {
  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => TemplateDto)
  template!: TemplateDto;

  @IsOptional()
  @IsIn(['FREE', 'STARTER', 'BUSINESS'])
  plan?: 'FREE' | 'STARTER' | 'BUSINESS';

  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => BusinessDto)
  business!: BusinessDto;

  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => ContactDto)
  contact!: ContactDto;

  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => BrandingDto)
  branding!: BrandingDto;

  @IsArray()
  @ArrayMinSize(1)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => PageDto)
  pages!: PageDto[];

  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => FeaturesDto)
  features!: FeaturesDto;

  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => ContentDto)
  content!: ContentDto;

  @IsOptional()
  @IsArray()
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => PropertyDto)
  properties?: PropertyDto[];

  @IsOptional()
  @IsArray()
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => TestimonialDto)
  testimonials?: TestimonialDto[];

  @IsOptional()
  @IsArray()
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => TeamMemberDto)
  team?: TeamMemberDto[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  addonIds?: string[];

  @IsOptional()
  @IsObject()
  domain?: {
    custom: boolean;
    name?: string;
  };
}