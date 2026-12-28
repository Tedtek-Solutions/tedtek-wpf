import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
} from '@nestjs/common';

import { GenerationService } from './generation.service';
import { PreviewService } from './preview/preview.service';

import { GeneratePreviewDto } from './dto/generate-preview.dto';

import { PublicRequestLimit } from '../common/request-safety/public-request-limit.guard';

@Controller('generation')
export class GenerationController {
  constructor(
    private readonly generationService: GenerationService,
    private readonly previewService: PreviewService,
  ) {}

  @Get('health')
  health() {
    return this.generationService.health();
  }

  @PublicRequestLimit('preview')
  @Post('preview')
  @HttpCode(HttpStatus.OK)
  generatePreview(@Body() dto: GeneratePreviewDto) {
    return this.previewService.generate(dto);
  }
}