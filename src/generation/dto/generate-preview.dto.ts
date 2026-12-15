import {
  ArrayMaxSize,
  ArrayMinSize,
  Equals,
  IsArray,
  IsDefined,
  IsObject,
  ValidateNested,
} from 'class-validator';

import { Type } from 'class-transformer';

import {
  TemplateDto,
  BusinessDto,
  ContactDto,
  BrandingDto,
  ServiceDto,
} from '../../projects/dto/create-project.dto';

export class GeneratePreviewDto {
  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => TemplateDto)
  template!: TemplateDto;

  @IsDefined()
  @Equals('get-online')
  offerSlug!: 'get-online';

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

  @IsDefined()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(6)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => ServiceDto)
  services!: ServiceDto[];
}