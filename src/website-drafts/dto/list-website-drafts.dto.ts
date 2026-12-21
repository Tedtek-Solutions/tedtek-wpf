import { Type } from 'class-transformer';
import { IsInt, Min, Max } from 'class-validator';

export class ListWebsiteDraftsDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10_000)
  page: number = 1;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit: number = 20;
}
