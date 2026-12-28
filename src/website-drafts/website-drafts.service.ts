import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { Prisma } from '@prisma/client';

import {
  PrismaService,
} from '../common/prisma/prisma.service';

import {
  BUSINESS_MODERN_TEMPLATE,
} from '../generation/templates/business-modern.template';

import type {
  SaveWebsiteDraftDto,
} from './dto/save-website-draft.dto';

import type {
  ListWebsiteDraftsDto,
} from './dto/list-website-drafts.dto';

import { ConflictException } from '@nestjs/common';

const websiteDraftSelect = {
  id: true,
  offerSlug: true,
  templateId: true,
  templateVersion: true,
  websiteInput: true,
  schemaVersion: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.WebsiteDraftSelect;

@Injectable()
export class WebsiteDraftsService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  async create(
    customerId: string,
    dto: SaveWebsiteDraftDto,
  ) {
    const data = this.buildDraftData(dto);

    return this.prisma.websiteDraft.create({
      data: {
        ...data,
        customerId,
      },

      select: websiteDraftSelect,
    });
  }

  async findAll(
    customerId: string,
    query: ListWebsiteDraftsDto,
  ) {
    const { page, limit } = query;

    const where: Prisma.WebsiteDraftWhereInput = {
      customerId,
    };

    const [websites, total] = await Promise.all([
      this.prisma.websiteDraft.findMany({
        where,

        skip: (page - 1) * limit,

        take: limit,

        orderBy: [
          { updatedAt: 'desc' },
          { id: 'desc' },
        ],

        select: websiteDraftSelect,
      }),

      this.prisma.websiteDraft.count({
        where,
      }),
    ]);

    return {
      data: websites,

      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(
    customerId: string,
    id: string,
  ) {
    this.validateId(id);

    const website =
      await this.prisma.websiteDraft.findUnique({
        where: {
          id,
          customerId,
        },

        select: websiteDraftSelect,
      });

    if (!website) {
      throw new NotFoundException(
        'Website draft not found.',
      );
    }

    return website;
  }

  async update(
    customerId: string,
    id: string,
    dto: SaveWebsiteDraftDto,
  ) {
    this.validateId(id);

    const data = this.buildDraftData(dto);

    try {
      return await this.prisma.websiteDraft.update({
        where: {
          id,
          customerId,
        },

        data,

        select: websiteDraftSelect,
      });
    } catch (error: unknown) {
      this.handleMutationError(error);
    }
  }

  async remove(
    customerId: string,
    id: string,
  ): Promise<void> {
    this.validateId(id);

    try {
      await this.prisma.websiteDraft.delete({
        where: {
          id,
          customerId,
        },

        select: {
          id: true,
        },
      });
    } catch (error: unknown) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2003'
      ) {
        throw new ConflictException(
          'This website has an associated publication and cannot be deleted.',
        );
      }
      
      this.handleMutationError(error);
    }
  }

  private validateId(id: string): void {
    if (
      !id ||
      id.length > 128 ||
      !/^[A-Za-z0-9_-]+$/.test(id)
    ) {
      throw new BadRequestException(
        'Invalid website draft ID.',
      );
    }
  }

  private validateConfiguration(
    dto: SaveWebsiteDraftDto,
  ): void {
    if (dto.offerSlug !== 'get-online') {
      throw new BadRequestException(
        'This website package is not available.',
      );
    }

    if (
      dto.template.id !==
        BUSINESS_MODERN_TEMPLATE.id ||
      dto.template.version !==
        BUSINESS_MODERN_TEMPLATE.version
    ) {
      throw new BadRequestException(
        'This website template is not available.',
      );
    }

    if (
      dto.contact.fullName !== undefined ||
      dto.contact.address !== undefined ||
      dto.branding.logoName !== undefined ||
      dto.branding.font !== undefined
    ) {
      throw new BadRequestException(
        'Additional contact and branding fields are not supported.',
      );
    }
  }

  private buildDraftData(
    dto: SaveWebsiteDraftDto,
  ) {
    this.validateConfiguration(dto);

    const websiteInput = {
      business: {
        name: dto.business.name,
        description: dto.business.description,
        industry: dto.business.industry,
        location: dto.business.location,
      },

      contact: {
        email: dto.contact.email ?? '',
        phone: dto.contact.phone ?? '',
        whatsapp: dto.contact.whatsapp ?? '',
      },

      branding: {
        primaryColor: dto.branding.primaryColor,
        secondaryColor: dto.branding.secondaryColor,
      },

      services: dto.services.map((service) => ({
        name: service.name,
        description: service.description,
      })),
    } satisfies Prisma.InputJsonObject;

    return {
      offerSlug: dto.offerSlug,

      templateId: dto.template.id,

      templateVersion: dto.template.version,

      websiteInput,

      schemaVersion: 1,
    };
  }

  private handleMutationError(
    error: unknown,
  ): never {
    if (
      error instanceof
        Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2025'
    ) {
      throw new NotFoundException(
        'Website draft not found.',
      );
    }

    throw error;
  }
}