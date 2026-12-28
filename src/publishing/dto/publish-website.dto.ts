import { IsString, MaxLength } from 'class-validator';

export class PublishWebsiteDto {
  @IsString()
  @MaxLength(128)
  slug!: string;
}