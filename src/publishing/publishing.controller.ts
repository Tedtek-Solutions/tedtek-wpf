import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';

import { AuthGuard } from '../auth/guards/auth.guard';

import { CurrentCustomer } from '../auth/decorators/current-customer.decorator';

import type { AuthenticatedCustomer } from '../auth/types/authenticated-customer';

import { PublishingService } from './publishing.service';

import { PublishWebsiteDto } from './dto/publish-website.dto';

@Controller('website-drafts/:id')
@UseGuards(AuthGuard)
export class PublishingController {
  constructor(
    private readonly publishingService: PublishingService,
  ) {}

  @Get('publication')
  @Header('Cache-Control', 'no-store')
  async findPublication(
    @CurrentCustomer() customer: AuthenticatedCustomer,
    @Param('id') id: string,
  ) {
    const publication =
      await this.publishingService.findPublication(
        customer.id,
        id,
      );

    return {
      success: true,
      data: publication,
    };
  }

  @Post('publish')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  async publish(
    @CurrentCustomer() customer: AuthenticatedCustomer,
    @Param('id') id: string,
    @Body() dto: PublishWebsiteDto,
  ) {
    const publication =
      await this.publishingService.publish(
        customer.id,
        id,
        dto.slug,
      );

    return {
      success: true,
      message: 'Website published successfully.',
      data: publication,
    };
  }

  @Post('unpublish')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  async unpublish(
    @CurrentCustomer() customer: AuthenticatedCustomer,
    @Param('id') id: string,
  ) {
    const publication =
      await this.publishingService.unpublish(
        customer.id,
        id,
      );

    return {
      success: true,
      message: 'Website unpublished successfully.',
      data: publication,
    };
  }
}