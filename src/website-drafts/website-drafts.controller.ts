import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';

import {
  AuthGuard,
} from '../auth/guards/auth.guard';

import {
  CurrentCustomer,
} from '../auth/decorators/current-customer.decorator';

import type {
  AuthenticatedCustomer,
} from '../auth/types/authenticated-customer';

import {
  WebsiteDraftsService,
} from './website-drafts.service';

import {
  SaveWebsiteDraftDto,
} from './dto/save-website-draft.dto';

import {
  ListWebsiteDraftsDto,
} from './dto/list-website-drafts.dto';

@Controller('website-drafts')
@UseGuards(AuthGuard)
export class WebsiteDraftsController {
  constructor(
    private readonly websiteDraftsService:
      WebsiteDraftsService,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Header('Cache-Control', 'no-store')
  async create(
    @CurrentCustomer()
    customer: AuthenticatedCustomer,

    @Body()
    dto: SaveWebsiteDraftDto,
  ) {
    const website =
      await this.websiteDraftsService.create(
        customer.id,
        dto,
      );

    return {
      success: true,
      message: 'Website draft created successfully.',
      data: website,
    };
  }

  @Get()
  @Header('Cache-Control', 'no-store')
  async findAll(
    @CurrentCustomer()
    customer: AuthenticatedCustomer,

    @Query()
    query: ListWebsiteDraftsDto,
  ) {
    const result =
      await this.websiteDraftsService.findAll(
        customer.id,
        query,
      );

    return {
      success: true,
      message: 'Website drafts retrieved successfully.',
      data: result.data,
      meta: result.meta,
    };
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  async findOne(
    @CurrentCustomer()
    customer: AuthenticatedCustomer,

    @Param('id')
    id: string,
  ) {
    const website =
      await this.websiteDraftsService.findOne(
        customer.id,
        id,
      );

    return {
      success: true,
      message: 'Website draft retrieved successfully.',
      data: website,
    };
  }

  @Put(':id')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  async update(
    @CurrentCustomer()
    customer: AuthenticatedCustomer,

    @Param('id')
    id: string,

    @Body()
    dto: SaveWebsiteDraftDto,
  ) {
    const website =
      await this.websiteDraftsService.update(
        customer.id,
        id,
        dto,
      );

    return {
      success: true,
      message: 'Website draft updated successfully.',
      data: website,
    };
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  async remove(
    @CurrentCustomer()
    customer: AuthenticatedCustomer,

    @Param('id')
    id: string,
  ) {
    await this.websiteDraftsService.remove(
      customer.id,
      id,
    );

    return {
      success: true,
      message: 'Website draft deleted successfully.',
      data: null,
    };
  }
}