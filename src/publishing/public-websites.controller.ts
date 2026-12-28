import {
  Controller,
  Get,
  Header,
  Param,
} from '@nestjs/common';

import { PublishingService } from './publishing.service';

@Controller('public-websites')
export class PublicWebsitesController {
  constructor(
    private readonly publishingService: PublishingService,
  ) {}

  @Get(':slug')
  @Header('Cache-Control', 'no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  @Header('X-Robots-Tag', 'noindex')
  async findOne(
    @Param('slug') slug: string,
  ) {
    const website =
      await this.publishingService.findPublicWebsite(slug);

    return {
      success: true,
      data: website,
    };
  }
}