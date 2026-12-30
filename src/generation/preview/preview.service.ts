import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';

import { TemplatesService } from '../../templates/templates.service';

import type { WebsiteSpec } from '../../templates/types/website-spec';

import { GeneratorRegistry } from '../generator-registry.service';

import { BUSINESS_MODERN_TEMPLATE } from '../templates/business-modern.template';

import type { GeneratePreviewDto } from '../dto/generate-preview.dto';

import { PreviewRenderer } from './preview.renderer';

@Injectable()
export class PreviewService {
  constructor(
    private readonly templatesService: TemplatesService,
    private readonly generatorRegistry: GeneratorRegistry,
    private readonly previewRenderer: PreviewRenderer,
  ) {}

  generate(
    dto: GeneratePreviewDto,
    mode: 'preview' | 'published' = 'preview',
    options: {
      removeTedtekBranding?: boolean;
    } = {},
  ) {
    if (dto.offerSlug !== 'get-online') {
      throw new BadRequestException(
        'This package is not available for preview.',
      );
    }

    if (
      dto.template.id !== BUSINESS_MODERN_TEMPLATE.id ||
      dto.template.version !== BUSINESS_MODERN_TEMPLATE.version
    ) {
      throw new BadRequestException(
        'This template is not available for preview.',
      );
    }

    const template = this.templatesService.resolve(
      dto.template.id,
      dto.template.version,
    );

    if (!template) {
      throw new BadRequestException(
        'Template or template version not found.',
      );
    }

    const defaultSpec =
      this.templatesService.buildDefaultWebsiteSpec(
        template,
      );

    const spec = this.buildWebsiteSpec(
      dto,
      defaultSpec,
    );

    const generator = this.generatorRegistry.resolve(
      spec.template.id,
      spec.template.version,
    );

    const pages = generator.generatePages(spec);

    const homepage = pages.find(
      (page) => page.key === 'home' && page.enabled,
    );

    if (!homepage?.content.trim()) {
      throw new InternalServerErrorException(
        'Unable to generate the website homepage.',
      );
    }

    const html = this.previewRenderer.render(
      spec,
      homepage,
      mode,
      options,
    );

    return {
      success: true,

      message: 'Website preview generated successfully.',

      data: {
        template: spec.template,
        offerSlug: dto.offerSlug,
        html,
      },
    };
  }

  private buildWebsiteSpec(
    dto: GeneratePreviewDto,
    defaults: WebsiteSpec,
  ): WebsiteSpec {
    return {
      ...defaults,

      business: {
        name: dto.business.name,
        description: dto.business.description,
        industry: dto.business.industry,
        location: dto.business.location,
      },

      contact: {
        fullName: dto.contact.fullName,
        email: dto.contact.email,
        phone: dto.contact.phone,
        whatsapp: dto.contact.whatsapp,
        address: dto.contact.address,
      },

      branding: {
        logoName:
          dto.branding.logoName ?? dto.business.name,

        primaryColor: dto.branding.primaryColor,
        secondaryColor: dto.branding.secondaryColor,
        font: dto.branding.font,
      },

      pages: [
        {
          key: 'home',
          title: 'Home',
          slug: '/',
          enabled: true,
        },
      ],

      features: {
        forms: false,
        booking: false,
        ecommerce: false,
        blog: false,
        analytics: false,
      },

      content: {
        services: dto.services.map((service) => ({
          name: service.name,
          description: service.description,
        })),
      },
    };
  }
}